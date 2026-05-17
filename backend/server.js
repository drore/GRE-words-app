const express = require('express');
const mysql = require('mysql2/promise');
const cors = require('cors');
const multer = require('multer');
const chokidar = require('chokidar');
const fs = require('fs');
const path = require('path');
const rateLimit = require('express-rate-limit');
const { parse: parseCsvSync } = require('csv-parse/sync');
// Resolve config.env from this file's directory rather than the current
// working directory, so `node backend/server.js` from the repo root still
// finds the env file (previously it silently loaded nothing in that case).
require('dotenv').config({ path: path.join(__dirname, 'config.env') });

const app = express();
const PORT = process.env.PORT || 5000;

// CORS: in production, only origins listed in ALLOWED_ORIGINS (comma-separated)
// may call the API. In development we stay permissive so `npm start` on :3000
// can talk to the backend on :5000 without extra setup.
const allowedOrigins = (process.env.ALLOWED_ORIGINS || '')
  .split(',')
  .map(s => s.trim())
  .filter(Boolean);

if (process.env.NODE_ENV === 'production' && allowedOrigins.length === 0) {
  console.warn(
    'WARNING: NODE_ENV=production but ALLOWED_ORIGINS is empty — all cross-origin requests will be rejected.'
  );
}

// Middleware
app.use(cors({
  origin: process.env.NODE_ENV === 'production' ? allowedOrigins : true,
}));
app.use(express.json());

// Apply rate limiting to all API routes (100 requests per 15 minutes per IP)
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests, please try again later.' },
});
app.use('/api/', apiLimiter);

// MySQL Connection Pool — connects to the target database once it exists
const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'gre_words',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

// Acquires a pooled connection, passes it to `fn`, and guarantees release
// (including on thrown errors). Use this in every route that touches the DB —
// releasing only on the success path leaks connections until the pool is empty.
async function withConnection(fn) {
  const connection = await pool.getConnection();
  try {
    return await fn(connection);
  } finally {
    connection.release();
  }
}

// Ensure the uploads directory exists for CSV file uploads
const UPLOADS_DIR = path.join(__dirname, 'uploads');
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

// File upload configuration — only CSV files are accepted
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, UPLOADS_DIR);
  },
  filename: function (req, file, cb) {
    cb(null, Date.now() + '-' + file.originalname);
  }
});

/** Rejects uploads that are not CSV files. */
function csvFileFilter(req, file, cb) {
  if (
    file.mimetype === 'text/csv' ||
    file.originalname.toLowerCase().endsWith('.csv')
  ) {
    cb(null, true);
  } else {
    cb(new Error('Only CSV files are allowed'), false);
  }
}

// 5 MB is comfortably larger than the seed CSV (~20 KB) and any realistic
// vocabulary list a user would import by hand. The cap is the first line of
// defence against a disk-fill attack on backend/uploads/.
const CSV_UPLOAD_MAX_BYTES = 5 * 1024 * 1024;

const upload = multer({
  storage,
  fileFilter: csvFileFilter,
  limits: { fileSize: CSV_UPLOAD_MAX_BYTES, files: 1 },
});

// Wraps multer's `.single('csv')` so size-limit, file-count, and file-type
// errors come back as clean JSON responses instead of crashing through to
// the default express error handler.
function handleCsvUpload(req, res, next) {
  upload.single('csv')(req, res, (err) => {
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(413).json({
          error: `CSV file too large (max ${CSV_UPLOAD_MAX_BYTES / (1024 * 1024)} MB)`,
        });
      }
      return res.status(400).json({ error: err.message });
    }
    if (err) {
      // Non-MulterError — most likely the csvFileFilter rejecting a non-CSV.
      return res.status(400).json({ error: err.message });
    }
    next();
  });
}

/**
 * Creates the database (if absent) and sets up required tables.
 * A temporary, database-less connection is used to issue the
 * CREATE DATABASE statement so that the main pool — which targets
 * the named database — never has to connect before the database exists.
 */
async function initializeDatabase() {
  const dbName = process.env.DB_NAME || 'gre_words';

  // Use a temporary single connection (no database selected) to create the DB.
  const tempConnection = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
  });

  try {
    await tempConnection.execute(`CREATE DATABASE IF NOT EXISTS \`${dbName}\``);
  } catch (error) {
    // Managed MySQL providers often deny CREATE DATABASE for app users.
    // If the DB already exists, we can safely continue.
    const accessDeniedCodes = new Set([
      'ER_DBACCESS_DENIED_ERROR',
      'ER_ACCESS_DENIED_ERROR',
      'ER_SPECIFIC_ACCESS_DENIED_ERROR',
    ]);
    if (accessDeniedCodes.has(error.code)) {
      console.warn(
        `Skipping database creation due to limited DB permissions (${error.code}). Assuming database "${dbName}" already exists.`
      );
    } else {
      throw error;
    }
  } finally {
    await tempConnection.end();
  }

  // Now the main pool (which targets the named database) can be used safely.
  const connection = await pool.getConnection();
  try {
    // Create words table
    await connection.execute(`
      CREATE TABLE IF NOT EXISTS words (
        id INT AUTO_INCREMENT PRIMARY KEY,
        word VARCHAR(255) NOT NULL UNIQUE,
        meaning TEXT NOT NULL,
        sentence TEXT,
        category VARCHAR(100) DEFAULT 'General',
        difficulty ENUM('Easy', 'Medium', 'Hard') DEFAULT 'Medium',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      )
    `);

    console.log('Database initialized successfully');
  } finally {
    connection.release();
  }
}

/**
 * Parses CSV text into an array of word objects.
 * Handles RFC 4180 cases including embedded commas, escaped quotes (""),
 * and quoted fields containing newlines. Header row is required and is
 * matched case-insensitively (so `Word,Meaning,...` and `word,meaning,...`
 * both work — important for round-tripping the frontend's export).
 * Removes duplicate words within the same file (case-insensitive); the
 * count of in-file duplicates is returned alongside the parsed words so
 * the caller can include them in user-facing skip totals.
 *
 * @param {string} csvContent - Raw CSV text.
 * @returns {{ words: Array, duplicateCount: number }}
 */
function parseCSV(csvContent) {
  let records;
  try {
    records = parseCsvSync(csvContent, {
      columns: (header) => {
        const normalized = header.map(h => h.trim().toLowerCase());
        const missing = ['word', 'meaning'].filter(req => !normalized.includes(req));
        if (missing.length > 0) {
          throw new Error(
            `CSV header must include "word" and "meaning" columns (missing: ${missing.join(', ')})`
          );
        }
        return normalized;
      },
      skip_empty_lines: true,
      trim: true,
      relax_quotes: true,
    });
  } catch (error) {
    console.error('CSV parse error:', error.message);
    throw new Error('Invalid CSV format: ' + error.message);
  }

  const words = [];
  const seenWords = new Set();
  let duplicateCount = 0;

  records.forEach((row, i) => {
    // Row 1 in the file is the header; data rows start at index 0 here, so
    // user-visible row numbers are i + 2.
    const fileRow = i + 2;
    const word = (row.word || '').trim();
    const meaning = (row.meaning || '').trim();

    if (!word || !meaning) {
      console.log(`Skipping row ${fileRow}: Missing word or meaning`);
      return;
    }

    const wordLower = word.toLowerCase();
    if (seenWords.has(wordLower)) {
      console.log(`Skipping row ${fileRow}: Duplicate word "${word}"`);
      duplicateCount++;
      return;
    }

    seenWords.add(wordLower);
    words.push({
      word,
      meaning,
      sentence: (row.sentence || '').trim(),
      category: (row.category || 'General').trim() || 'General',
      difficulty: (row.difficulty || 'Medium').trim() || 'Medium',
    });
  });

  console.log(`Parsed ${words.length} words from CSV (${duplicateCount} duplicates skipped)`);
  return { words, duplicateCount };
}

// Stays well under MySQL's default max_allowed_packet (16 MB on older
// servers, 64 MB on 8.0). At ~250 bytes per row a 500-row chunk is ~125 KB
// of SQL — safe everywhere and still close to single-statement throughput.
const CSV_IMPORT_BATCH_SIZE = 500;

/**
 * Reads a CSV file from disk and inserts new words into the database in
 * chunked multi-row INSERT IGNORE statements — duplicates against the
 * `word` UNIQUE index are silently skipped, and the affectedRows count
 * tells us how many actually landed.
 * @param {string} csvPath - Absolute path to the CSV file.
 * @returns {Promise<{inserted: number, skipped: number}>} Import statistics
 */
async function importWordsFromCSV(csvPath) {
  const csvContent = await fs.promises.readFile(csvPath, 'utf-8');
  const { words, duplicateCount: inFileDuplicates } = parseCSV(csvContent);

  if (words.length === 0) {
    console.log(`Import complete: 0 inserted, ${inFileDuplicates} skipped (in-file duplicates).`);
    return { inserted: 0, skipped: inFileDuplicates };
  }

  return withConnection(async (connection) => {
    // Wrap the chunked inserts in a transaction so a failure partway through
    // a multi-batch upload leaves the database in its pre-import state.
    await connection.beginTransaction();
    try {
      let inserted = 0;
      for (let i = 0; i < words.length; i += CSV_IMPORT_BATCH_SIZE) {
        const chunk = words.slice(i, i + CSV_IMPORT_BATCH_SIZE);
        const values = chunk.map(w => [w.word, w.meaning, w.sentence, w.category, w.difficulty]);
        // `query` (not `execute`) is required for the variadic VALUES ? form —
        // the prepared-statement path doesn't expand the array placeholder.
        const [result] = await connection.query(
          'INSERT IGNORE INTO words (word, meaning, sentence, category, difficulty) VALUES ?',
          [values]
        );
        inserted += result.affectedRows;
      }
      await connection.commit();
      const dbDuplicates = words.length - inserted;
      const skipped = inFileDuplicates + dbDuplicates;
      console.log(
        `Import complete: ${inserted} inserted, ${skipped} skipped ` +
        `(${inFileDuplicates} in-file dups + ${dbDuplicates} DB dups).`
      );
      return { inserted, skipped };
    } catch (err) {
      await connection.rollback();
      throw err;
    }
  });
}

/**
 * Watches the public CSV file for changes and automatically re-imports words.
 * Returns the chokidar instance so the shutdown handler can close it.
 */
function setupFileWatcher() {
  const csvPath = path.join(__dirname, '../public/101_words_GRE.csv');

  const watcher = chokidar.watch(csvPath, {
    persistent: true,
    ignoreInitial: false
  });

  // Handle both initial load and changes
  const handleFileEvent = async (filePath) => {
    console.log(`CSV file detected: ${filePath}`);
    try {
      // Import words from CSV
      await importWordsFromCSV(filePath);
    } catch (error) {
      console.error('Error handling file event:', error);
    }
  };

  watcher.on('add', handleFileEvent);
  watcher.on('change', handleFileEvent);

  watcher.on('error', error => {
    console.error('File watcher error:', error);
  });

  return watcher;
}

// API Routes

// Get all words
app.get('/api/words', async (req, res) => {
  try {
    const rows = await withConnection(async (connection) => {
      const [r] = await connection.execute('SELECT * FROM words ORDER BY word');
      return r;
    });
    res.json(rows);
  } catch (error) {
    console.error('Error fetching words:', error);
    res.status(500).json({ error: 'Failed to fetch words' });
  }
});

// Search words — must be defined before /api/words/category/:category so that
// the literal path segment "search" is not swallowed by the :category parameter.
app.get('/api/words/search', async (req, res) => {
  try {
    const { q } = req.query;
    if (!q) {
      return res.status(400).json({ error: 'Search query is required' });
    }

    const rows = await withConnection(async (connection) => {
      const [r] = await connection.execute(
        'SELECT * FROM words WHERE word LIKE ? OR meaning LIKE ? ORDER BY word',
        [`%${q}%`, `%${q}%`]
      );
      return r;
    });
    res.json(rows);
  } catch (error) {
    console.error('Error searching words:', error);
    res.status(500).json({ error: 'Failed to search words' });
  }
});

// Get words by category
app.get('/api/words/category/:category', async (req, res) => {
  try {
    const rows = await withConnection(async (connection) => {
      const [r] = await connection.execute(
        'SELECT * FROM words WHERE category = ? ORDER BY word',
        [req.params.category]
      );
      return r;
    });
    res.json(rows);
  } catch (error) {
    console.error('Error fetching words by category:', error);
    res.status(500).json({ error: 'Failed to fetch words' });
  }
});

// Get categories
app.get('/api/categories', async (req, res) => {
  try {
    const rows = await withConnection(async (connection) => {
      const [r] = await connection.execute('SELECT DISTINCT category FROM words ORDER BY category');
      return r;
    });
    res.json(rows.map(row => row.category));
  } catch (error) {
    console.error('Error fetching categories:', error);
    res.status(500).json({ error: 'Failed to fetch categories' });
  }
});

// Add new word
app.post('/api/words', async (req, res) => {
  try {
    const { word, meaning, sentence, category, difficulty } = req.body;

    if (!word || !meaning) {
      return res.status(400).json({ error: 'Word and meaning are required' });
    }

    const result = await withConnection(async (connection) => {
      const [r] = await connection.execute(
        'INSERT INTO words (word, meaning, sentence, category, difficulty) VALUES (?, ?, ?, ?, ?)',
        [word, meaning, sentence || '', category || 'General', difficulty || 'Medium']
      );
      return r;
    });

    res.status(201).json({
      id: result.insertId,
      word,
      meaning,
      sentence,
      category: category || 'General',
      difficulty: difficulty || 'Medium'
    });
  } catch (error) {
    console.error('Error adding word:', error);
    if (error.code === 'ER_DUP_ENTRY') {
      res.status(409).json({ error: 'Word already exists' });
    } else {
      res.status(500).json({ error: 'Failed to add word' });
    }
  }
});

// Update word
app.put('/api/words/:id', async (req, res) => {
  try {
    const { word, meaning, sentence, category, difficulty } = req.body;

    if (!word || !meaning) {
      return res.status(400).json({ error: 'Word and meaning are required' });
    }

    const result = await withConnection(async (connection) => {
      const [r] = await connection.execute(
        'UPDATE words SET word = ?, meaning = ?, sentence = ?, category = ?, difficulty = ? WHERE id = ?',
        [word, meaning, sentence || '', category || 'General', difficulty || 'Medium', req.params.id]
      );
      return r;
    });

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Word not found' });
    }

    res.json({ message: 'Word updated successfully' });
  } catch (error) {
    console.error('Error updating word:', error);
    res.status(500).json({ error: 'Failed to update word' });
  }
});

// Delete word
app.delete('/api/words/:id', async (req, res) => {
  try {
    const result = await withConnection(async (connection) => {
      const [r] = await connection.execute(
        'DELETE FROM words WHERE id = ?',
        [req.params.id]
      );
      return r;
    });

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Word not found' });
    }

    res.json({ message: 'Word deleted successfully' });
  } catch (error) {
    console.error('Error deleting word:', error);
    res.status(500).json({ error: 'Failed to delete word' });
  }
});

// Chat with AI — proxies messages to OpenAI, keeping the API key server-side
const CHAT_SYSTEM_PROMPT = 'You are a helpful assistant for GRE vocabulary learners.';
// Cap the conversation context sent upstream so token cost stays bounded per
// turn and long sessions don't eventually overflow the model's context window.
const CHAT_MAX_HISTORY_MESSAGES = 20;

app.post('/api/chat', async (req, res) => {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return res.status(503).json({ error: 'OpenAI API key not configured on server.' });
  }

  const { messages } = req.body;
  if (!Array.isArray(messages) || messages.length === 0) {
    return res.status(400).json({ error: 'messages array is required.' });
  }

  // Strip any client-supplied system messages so a tampered client can't
  // replace our guardrail prompt. Keep only the most recent N user/assistant
  // turns and prepend our canonical system prompt server-side.
  const history = messages
    .filter(m => m && m.role !== 'system')
    .slice(-CHAT_MAX_HISTORY_MESSAGES);
  const outbound = [{ role: 'system', content: CHAT_SYSTEM_PROMPT }, ...history];

  try {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify({ model: 'gpt-3.5-turbo', messages: outbound, max_tokens: 512, temperature: 0.7 })
    });

    if (!response.ok) {
      // OpenAI error bodies can include account/quota/internal details that
      // shouldn't leak to clients. Log them server-side (with the upstream
      // request id for support debugging) and return a generic message keyed
      // off the status code.
      const requestId = response.headers.get('x-request-id') || 'unknown';
      const body = await response.text();
      console.error(`OpenAI error ${response.status} (request_id=${requestId}):`, body);

      let userMessage;
      if (response.status === 429) {
        userMessage = 'AI service is rate-limited, please try again shortly.';
      } else if (response.status >= 500) {
        userMessage = 'AI service is temporarily unavailable.';
      } else {
        userMessage = 'AI request failed.';
      }
      return res.status(response.status).json({ error: userMessage });
    }

    const data = await response.json();
    res.json({ reply: data.choices?.[0]?.message?.content || 'No response.' });
  } catch (error) {
    console.error('Error calling OpenAI:', error);
    res.status(500).json({ error: 'Failed to get AI response.' });
  }
});

// Manual CSV import endpoint
app.post('/api/import-csv', handleCsvUpload, async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'No CSV file uploaded' });
  }

  try {
    const result = await importWordsFromCSV(req.file.path);
    res.json({
      message: `CSV imported successfully! ${result.inserted} words added, ${result.skipped} duplicates skipped.`,
      inserted: result.inserted,
      skipped: result.skipped
    });
  } catch (error) {
    console.error('Error importing CSV:', error);
    res.status(500).json({ error: 'Failed to import CSV: ' + error.message });
  } finally {
    // Clean up the uploaded file on both success and failure so a failed
    // import doesn't leak the upload to backend/uploads/. The .catch
    // guards the race where another caller already removed it.
    await fs.promises.unlink(req.file.path).catch(() => {});
  }
});

// Initialize and start server
async function startServer() {
  await initializeDatabase();
  const watcher = setupFileWatcher();

  const server = app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
    console.log(`API available at http://localhost:${PORT}/api`);
  });

  // Graceful shutdown: stop accepting new connections, drain in-flight
  // requests, then close the watcher and DB pool. Without this, container
  // restarts SIGKILL the process after the orchestrator's grace period,
  // leaving the pool half-open and queries cut off mid-execution.
  let shuttingDown = false;
  async function shutdown(signal) {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`Received ${signal}, shutting down...`);

    // Stop accepting new HTTP connections; existing ones get to finish.
    server.close((err) => {
      if (err) console.error('Error closing HTTP server:', err);
      else console.log('HTTP server closed');
    });

    try {
      await Promise.all([
        watcher.close(),
        pool.end(),
      ]);
      console.log('Watcher and DB pool closed cleanly');
      process.exit(0);
    } catch (err) {
      console.error('Error during shutdown:', err);
      process.exit(1);
    }
  }

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

startServer().catch(console.error);