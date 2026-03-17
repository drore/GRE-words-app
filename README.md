# GRE Words Application

A comprehensive GRE vocabulary learning application with a MySQL backend, AI-powered chat, file change detection, and manual word management features.

## Features

### Frontend (React)
- **Dark/Light Theme Toggle** – Switch between themes at any time
- **Search & Filter** – Search words by name or meaning; filter by category
- **Word Management** – Add and delete words through the web interface
- **CSV Import** – Import words from CSV files with validation
- **Favorites System** – Mark words as favorites with heart icons
- **Quiz Mode** – Interactive quiz with up to 10 randomly selected words
- **Export Functionality** – Export the current filtered word list to CSV
- **AI Chat** – Ask vocabulary questions via the built-in OpenAI chat panel
- **File Change Detection** – Notifications when the source CSV is updated
- **Import Help** – Built-in documentation for CSV format requirements
- **Responsive Design** – Works on desktop and mobile devices

### Backend (Node.js + Express + MySQL)
- **RESTful API** – Full CRUD operations for words
- **MySQL Database** – Persistent storage with proper schema
- **File Watching** – Automatic CSV import when `101_words_GRE.csv` changes
- **Search API** – Full-text search across words and meanings
- **Category Management** – Dynamic category system
- **File Upload** – Manual CSV import via `POST /api/import-csv` (CSV only)
- **Data Validation** – Ensures word and meaning are present before import
- **Error Handling** – Validation and structured error responses

## Prerequisites

- Node.js v14 or higher
- MySQL v8.0 or higher
- npm or yarn
- An [OpenAI API key](https://platform.openai.com/api-keys) (optional, for AI chat)

## Quick Setup

### On Linux/macOS
```bash
# From the project root
bash setup.sh
```

### On Windows
```powershell
# From the project root (PowerShell)
.\setup.ps1
```

Or using Command Prompt:
```cmd
setup.bat
```

The setup script checks for Node.js and MySQL, installs all dependencies, creates the `backend/uploads/` directory, and generates a `backend/config.env` template.

## Manual Setup

### 1. Database

MySQL is configured automatically on first run. You can also create the database beforehand:

```sql
CREATE DATABASE gre_words;
```

### 2. Backend

```bash
cd backend

# Install dependencies
npm install

# Create and edit the environment file
# (setup.sh generates this template automatically)
cat > config.env <<'EOF'
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=your_password
DB_NAME=gre_words
PORT=5000
EOF

# Start the server
npm run dev
```

The backend will:
- Create the database and tables automatically on first start
- Begin watching `public/101_words_GRE.csv` for changes
- Import initial words from the CSV file
- Serve the API on `http://localhost:5000/api`

### 3. Frontend

```bash
# From the project root
npm install

# Optional: set your OpenAI API key for the AI chat panel
echo "REACT_APP_OPENAI_API_KEY=sk-..." > .env

npm start
```

The frontend runs on `http://localhost:3000` and connects to the backend at `http://localhost:5000/api`.

### 4. CSV File

The application comes with a sample CSV file at `public/101_words_GRE.csv` with 101 GRE words. This file is automatically imported when the backend starts.

#### CSV Format

Your CSV file must follow this format:

```csv
word,meaning,sentence,category,difficulty
Ubiquitous,"present everywhere","Smartphones are ubiquitous.",Technology,Easy
Ephemeral,"lasting briefly","The beauty was ephemeral.",Nature,Medium
```

**Requirements:**
- **word** (required): The vocabulary word
- **meaning** (required): Definition of the word
- **sentence** (optional): Example sentence
- **category** (optional): Word category (default: "General")
- **difficulty** (optional): Easy, Medium, or Hard (default: "Medium")

**Important:** Rows without both word and meaning will be skipped during import.

You can download a template CSV from the application by clicking "CSV Format" → "Download Template CSV".

#### Importing Words

There are three ways to import words:

1. **Automatic Import**: Place your CSV at `public/101_words_GRE.csv` and restart the backend
2. **File Watching**: Modify `public/101_words_GRE.csv` while the backend is running
3. **Manual Import**: Use the "Import CSV" button in the web interface to upload any CSV file

## API Endpoints

### Words
| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/api/words` | Return all words (alphabetical) |
| `GET` | `/api/words/search?q=<query>` | Search words and meanings |
| `GET` | `/api/words/category/:category` | Filter words by category |
| `POST` | `/api/words` | Add a new word |
| `PUT` | `/api/words/:id` | Update an existing word |
| `DELETE` | `/api/words/:id` | Delete a word |

### Categories & Files
| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/api/categories` | Return all distinct categories |
| `GET` | `/api/file-changes` | Return the 10 most recent CSV change records |
| `POST` | `/api/import-csv` | Upload and import a CSV file (multipart `csv` field) |

## AI Chat

The built-in chat panel uses the OpenAI Chat Completions API (model `gpt-3.5-turbo`). To enable it:

1. Obtain an API key from [platform.openai.com](https://platform.openai.com/api-keys).
2. Create a `.env` file in the project root:
   ```
   REACT_APP_OPENAI_API_KEY=sk-...
   ```
3. Restart the frontend (`npm start`).

> **Note:** The API key is included in the browser bundle. Do **not** commit your `.env` file or share the key publicly. Keep usage within OpenAI's terms of service.

## Python Utility

`101_words.py` is a standalone script that pretty-prints every word from `101_words_GRE.csv`:

```bash
python 101_words.py
```

Expected CSV format: `Word,Meaning,Example sentence` (header row required).

## Database Schema

```sql
CREATE TABLE words (
  id INT AUTO_INCREMENT PRIMARY KEY,
  word VARCHAR(255) NOT NULL UNIQUE,
  meaning TEXT NOT NULL,
  sentence TEXT,
  category VARCHAR(100) DEFAULT 'General',
  difficulty ENUM('Easy', 'Medium', 'Hard') DEFAULT 'Medium',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE file_changes (
  id INT AUTO_INCREMENT PRIMARY KEY,
  filename VARCHAR(255) NOT NULL,
  last_modified TIMESTAMP,
  file_size BIGINT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

## Troubleshooting

| Symptom | Likely cause | Fix |
|---------|-------------|-----|
| Backend connection error | MySQL not running or wrong credentials | Check MySQL status; verify `backend/config.env` |
| Frontend can't reach backend | Backend not running or wrong port | Ensure backend runs on port 5000; check `API_BASE_URL` in `src/App.js` |
| CSV import fails | Wrong format or encoding | Confirm UTF-8 encoding and required columns (word, meaning) |
| No initial words loaded | Wrong CSV filename or path | Verify `public/101_words_GRE.csv` exists |
| File change detection silent | Wrong file path or permissions | Verify `public/101_words_GRE.csv` exists and is readable |
| AI chat shows key error | Missing `.env` key | Add `REACT_APP_OPENAI_API_KEY` to `.env` and restart the dev server |
| Import skips rows | Missing word or meaning | Check that each row has both word and meaning fields populated |

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## License

This project is open source and available under the [MIT License](LICENSE).
