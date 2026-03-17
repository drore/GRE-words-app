const express = require('express');
const mysql = require('mysql2/promise');
const cors = require('cors');
const multer = require('multer');
const chokidar = require('chokidar');
const fs = require('fs');
const path = require('path');
const rateLimit = require('express-rate-limit');
require('dotenv').config({ path: './config.env' });

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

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
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'gre_words',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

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

const upload = multer({ storage, fileFilter: csvFileFilter });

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
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
  });

  try {
    await tempConnection.execute(`CREATE DATABASE IF NOT EXISTS \`${dbName}\``);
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

    // Create file_changes table for tracking CSV updates
    await connection.execute(`
      CREATE TABLE IF NOT EXISTS file_changes (
        id INT AUTO_INCREMENT PRIMARY KEY,
        filename VARCHAR(255) NOT NULL,
        last_modified TIMESTAMP,
        file_size BIGINT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    console.log('Database initialized successfully');
  } finally {
    connection.release();
  }
}

/**
 * Parses CSV text into an array of word objects.
 * Handles quoted fields that may contain commas.
 * @param {string} csvContent - Raw CSV text.
 * @returns {{ word: string, meaning: string, sentence: string, category: string, difficulty: string }[]}
 */
function parseCSV(csvContent) {
  const lines = csvContent.split('\n');
  const headers = lines[0].split(',').map(h => h.trim());
  const words = [];
  
  for (let i = 1; i < lines.length; i++) {
    if (lines[i].trim() === '') continue;
    
    const values = [];
    let current = '';
    let inQuotes = false;
    
    for (let j = 0; j < lines[i].length; j++) {
      const char = lines[i][j];
      
      if (char === '"') {
        inQuotes = !inQuotes;
      } else if (char === ',' && !inQuotes) {
        values.push(current.trim());
        current = '';
      } else {
        current += char;
      }
    }
    values.push(current.trim());
    
    if (values.length >= 3) {
      words.push({
        word: values[0].replace(/"/g, ''),
        meaning: values[1].replace(/"/g, ''),
        sentence: values[2].replace(/"/g, ''),
        category: values[3] ? values[3].replace(/"/g, '') : 'General',
        difficulty: values[4] ? values[4].replace(/"/g, '') : 'Medium'
      });
    }
  }
  
  console.log(`Parsed ${words.length} words from CSV`);
  return words;
}

/**
 * Reads a CSV file from disk and upserts its words into the database.
 * Existing words are updated; new words are inserted.
 * @param {string} csvPath - Absolute path to the CSV file.
 */
async function importWordsFromCSV(csvPath) {
  try {
    const csvContent = fs.readFileSync(csvPath, 'utf-8');
    const words = parseCSV(csvContent);
    const connection = await pool.getConnection();

    try {
      for (const word of words) {
        try {
          await connection.execute(
            'INSERT INTO words (word, meaning, sentence, category, difficulty) VALUES (?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE meaning = VALUES(meaning), sentence = VALUES(sentence), category = VALUES(category), difficulty = VALUES(difficulty)',
            [word.word, word.meaning, word.sentence, word.category, word.difficulty]
          );
        } catch (error) {
          console.error(`Error inserting word ${word.word}:`, error);
        }
      }
    } finally {
      connection.release();
    }

    console.log(`Imported ${words.length} words from CSV`);
  } catch (error) {
    console.error('Error importing CSV:', error);
  }
}

/**
 * Watches the public CSV file for changes and automatically re-imports words.
 */
function setupFileWatcher() {
  const csvPath = path.join(__dirname, '../public/gre_words.csv');
  
  const watcher = chokidar.watch(csvPath, {
    persistent: true,
    ignoreInitial: false
  });
  
  watcher.on('change', async (filePath) => {
    console.log(`CSV file changed: ${filePath}`);
    try {
      const stats = fs.statSync(filePath);
      const connection = await pool.getConnection();
      
      // Record file change
      await connection.execute(
        'INSERT INTO file_changes (filename, last_modified, file_size) VALUES (?, ?, ?)',
        [path.basename(filePath), stats.mtime, stats.size]
      );
      
      connection.release();
      
      // Import updated words
      await importWordsFromCSV(filePath);
    } catch (error) {
      console.error('Error handling file change:', error);
    }
  });
  
  watcher.on('error', error => {
    console.error('File watcher error:', error);
  });
}

// API Routes

// Get all words
app.get('/api/words', async (req, res) => {
  try {
    const connection = await pool.getConnection();
    const [rows] = await connection.execute('SELECT * FROM words ORDER BY word');
    connection.release();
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

    const connection = await pool.getConnection();
    const [rows] = await connection.execute(
      'SELECT * FROM words WHERE word LIKE ? OR meaning LIKE ? ORDER BY word',
      [`%${q}%`, `%${q}%`]
    );
    connection.release();
    res.json(rows);
  } catch (error) {
    console.error('Error searching words:', error);
    res.status(500).json({ error: 'Failed to search words' });
  }
});

// Get words by category
app.get('/api/words/category/:category', async (req, res) => {
  try {
    const connection = await pool.getConnection();
    const [rows] = await connection.execute(
      'SELECT * FROM words WHERE category = ? ORDER BY word',
      [req.params.category]
    );
    connection.release();
    res.json(rows);
  } catch (error) {
    console.error('Error fetching words by category:', error);
    res.status(500).json({ error: 'Failed to fetch words' });
  }
});

// Get categories
app.get('/api/categories', async (req, res) => {
  try {
    const connection = await pool.getConnection();
    const [rows] = await connection.execute('SELECT DISTINCT category FROM words ORDER BY category');
    connection.release();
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

    const connection = await pool.getConnection();
    const [result] = await connection.execute(
      'INSERT INTO words (word, meaning, sentence, category, difficulty) VALUES (?, ?, ?, ?, ?)',
      [word, meaning, sentence || '', category || 'General', difficulty || 'Medium']
    );
    connection.release();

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
    const connection = await pool.getConnection();

    const [result] = await connection.execute(
      'UPDATE words SET word = ?, meaning = ?, sentence = ?, category = ?, difficulty = ? WHERE id = ?',
      [word, meaning, sentence || '', category || 'General', difficulty || 'Medium', req.params.id]
    );

    connection.release();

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
    const connection = await pool.getConnection();
    const [result] = await connection.execute(
      'DELETE FROM words WHERE id = ?',
      [req.params.id]
    );
    connection.release();

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Word not found' });
    }

    res.json({ message: 'Word deleted successfully' });
  } catch (error) {
    console.error('Error deleting word:', error);
    res.status(500).json({ error: 'Failed to delete word' });
  }
});

// Get file changes
app.get('/api/file-changes', async (req, res) => {
  try {
    const connection = await pool.getConnection();
    const [rows] = await connection.execute(
      'SELECT * FROM file_changes ORDER BY created_at DESC LIMIT 10'
    );
    connection.release();
    res.json(rows);
  } catch (error) {
    console.error('Error fetching file changes:', error);
    res.status(500).json({ error: 'Failed to fetch file changes' });
  }
});

// Manual CSV import endpoint
app.post('/api/import-csv', upload.single('csv'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No CSV file uploaded' });
    }

    await importWordsFromCSV(req.file.path);

    // Clean up uploaded file
    fs.unlinkSync(req.file.path);

    res.json({ message: 'CSV imported successfully' });
  } catch (error) {
    console.error('Error importing CSV:', error);
    res.status(500).json({ error: 'Failed to import CSV' });
  }
});

// Initialize and start server
async function startServer() {
  await initializeDatabase();
  setupFileWatcher();
  
  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
    console.log(`API available at http://localhost:${PORT}/api`);
  });
}

startServer().catch(console.error); 