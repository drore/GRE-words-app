# GRE Words Application

A comprehensive GRE vocabulary learning application with MySQL backend, file change detection, and manual word management features.

## Features

### Frontend (React)
- **Dark/Light Theme Toggle** - Switch between themes with persistent preference
- **Search & Filter** - Search words by name or meaning, filter by categories
- **Word Management** - Add, edit, and delete words manually
- **Favorites System** - Mark words as favorites with heart icons
- **Quiz Mode** - Interactive quiz with 10 random words
- **Export Functionality** - Export filtered words to CSV
- **File Change Detection** - Real-time notifications when CSV files are updated
- **Responsive Design** - Works on desktop and mobile devices

### Backend (Node.js + Express + MySQL)
- **RESTful API** - Complete CRUD operations for words
- **MySQL Database** - Persistent storage with proper schema
- **File Watching** - Automatic CSV import when files change
- **Search API** - Full-text search across words and meanings
- **Category Management** - Dynamic category system
- **File Upload** - Manual CSV import functionality
- **Error Handling** - Comprehensive error handling and validation

## Prerequisites

- Node.js (v14 or higher)
- MySQL (v8.0 or higher)
- npm or yarn

## Setup Instructions

### 1. Database Setup

First, ensure MySQL is running on your system. Then create the database:

```sql
CREATE DATABASE gre_words;
```

Or the application will create it automatically on first run.

### 2. Backend Setup

```bash
# Navigate to backend directory
cd gre-words-app/backend

# Install dependencies
npm install

# Configure environment variables
# Edit config.env file with your MySQL credentials:
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=your_password
DB_NAME=gre_words
PORT=5000

# Start the backend server
npm run dev
```

The backend will:
- Create the database and tables automatically
- Start watching for CSV file changes
- Initialize the API server on port 5000

### 3. Frontend Setup

```bash
# Navigate to frontend directory
cd gre-words-app

# Install dependencies
npm install

# Start the React development server
npm start
```

The frontend will run on `http://localhost:3000`

### 4. CSV File Setup

Place your GRE words CSV file in the `public` directory as `gre_words.csv` with the following format:

```csv
Word,Meaning,Sentence,Category,Difficulty
Abate,To reduce in intensity or amount,The storm began to abate as the wind died down,General,Medium
```

## API Endpoints

### Words Management
- `GET /api/words` - Get all words
- `GET /api/words/search?q=query` - Search words
- `GET /api/words/category/:category` - Get words by category
- `POST /api/words` - Add new word
- `PUT /api/words/:id` - Update word
- `DELETE /api/words/:id` - Delete word

### Categories
- `GET /api/categories` - Get all categories

### File Management
- `GET /api/file-changes` - Get recent file changes
- `POST /api/import-csv` - Manual CSV import

## File Change Detection

The application automatically monitors the CSV file for changes:

1. **Real-time Monitoring** - Uses `chokidar` to watch for file changes
2. **Automatic Import** - When CSV changes, words are automatically imported
3. **Change Tracking** - File changes are logged in the database
4. **Frontend Notifications** - Users see recent file changes in the UI

## Manual Word Addition

Users can add words manually through the web interface:

1. Click "Add Word" button
2. Fill in the form with:
   - Word (required)
   - Meaning (required)
   - Example sentence (optional)
   - Category (defaults to "General")
   - Difficulty level (Easy/Medium/Hard)
3. Submit to save to database

## Development

### Backend Development
```bash
cd backend
npm run dev  # Uses nodemon for auto-restart
```

### Frontend Development
```bash
npm start  # Runs on http://localhost:3000
```

### Database Schema

```sql
-- Words table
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

-- File changes tracking
CREATE TABLE file_changes (
  id INT AUTO_INCREMENT PRIMARY KEY,
  filename VARCHAR(255) NOT NULL,
  last_modified TIMESTAMP,
  file_size BIGINT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

## Features in Detail

### Quiz Mode
- Random selection of 10 words
- Simple "I Know This" / "I Don't Know" interface
- Score tracking
- Excludes favorited words from quiz pool

### Export Functionality
- Exports current filtered words to CSV
- Includes all word data (word, meaning, sentence, category, difficulty)
- Proper CSV formatting with quoted fields

### Search & Filter
- Real-time search as you type
- Search across word names and meanings
- Category-based filtering
- Combined search and filter functionality

### Responsive Design
- Mobile-friendly interface
- Adaptive grid layout
- Touch-friendly buttons and controls
- Optimized for both desktop and mobile use

## Troubleshooting

### Common Issues

1. **Backend Connection Error**
   - Check MySQL is running
   - Verify database credentials in `config.env`
   - Ensure port 5000 is available

2. **Frontend Can't Connect to Backend**
   - Verify backend is running on port 5000
   - Check CORS settings
   - Ensure API_BASE_URL is correct in App.js

3. **CSV Import Issues**
   - Check CSV format matches expected structure
   - Ensure proper quoting of fields with commas
   - Verify file encoding is UTF-8

4. **File Change Detection Not Working**
   - Check file permissions
   - Verify CSV file path is correct
   - Restart backend server

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## License

This project is open source and available under the MIT License.
