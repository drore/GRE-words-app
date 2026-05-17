import React, { useState, useEffect, useCallback, useRef } from 'react';
import './App.css';
import ChatWithAI from './components/ChatWithAI';

const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';

function App() {
  const [words, setWords] = useState([]);
  const [filteredWords, setFilteredWords] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [categories, setCategories] = useState([]);
  const [darkMode, setDarkMode] = useState(true);
  const [favorites, setFavorites] = useState([]);
  const [showFavorites, setShowFavorites] = useState(false);
  const [quizWords, setQuizWords] = useState([]);
  const [currentQuizWord, setCurrentQuizWord] = useState(null);
  const [quizScore, setQuizScore] = useState(0);
  const [quizStarted, setQuizStarted] = useState(false);
  const [showAddForm, setShowAddForm] = useState(false);
  const [newWord, setNewWord] = useState({
    word: '',
    meaning: '',
    sentence: '',
    category: 'General',
    difficulty: 'Medium'
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [importing, setImporting] = useState(false);
  const [showImportHelp, setShowImportHelp] = useState(false);
  const [currentView, setCurrentView] = useState('words'); // 'words' or 'chat'

  // Tracks the in-flight search request so a fast typist's earlier (slower)
  // response can't overwrite results for the current query.
  const searchAbortRef = useRef(null);

  // Fetch words from API
  const fetchWords = useCallback(async () => {
    try {
      setLoading(true);
      const response = await fetch(`${API_BASE_URL}/words`);
      if (!response.ok) throw new Error('Failed to fetch words');
      const data = await response.json();
      setWords(data);
      setFilteredWords(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  // Fetch categories from API
  const fetchCategories = useCallback(async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/categories`);
      if (!response.ok) throw new Error('Failed to fetch categories');
      const data = await response.json();
      setCategories(data);
    } catch (err) {
      console.error('Error fetching categories:', err);
    }
  }, []);

  // Add new word
  const addWord = async (wordData) => {
    try {
      const response = await fetch(`${API_BASE_URL}/words`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(wordData),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to add word');
      }

      const newWordData = await response.json();
      setWords(prev => [...prev, newWordData]);
      setFilteredWords(prev => [...prev, newWordData]);
      setShowAddForm(false);
      setNewWord({
        word: '',
        meaning: '',
        sentence: '',
        category: 'General',
        difficulty: 'Medium'
      });
      // Refresh categories: a new word may introduce a brand-new category that
      // should appear in the dropdown immediately.
      fetchCategories();
    } catch (err) {
      alert(err.message);
    }
  };

  // Delete word
  const deleteWord = async (id) => {
    if (!window.confirm('Are you sure you want to delete this word?')) return;

    try {
      const response = await fetch(`${API_BASE_URL}/words/${id}`, {
        method: 'DELETE',
      });

      if (!response.ok) throw new Error('Failed to delete word');

      setWords(prev => prev.filter(word => word.id !== id));
      setFilteredWords(prev => prev.filter(word => word.id !== id));
      // Refresh categories: if we just removed the last word in its category,
      // the dropdown should drop that option without a page reload.
      fetchCategories();
    } catch (err) {
      alert(err.message);
    }
  };

  // Search words via the backend search API
  const searchWords = useCallback(async (query) => {
    if (!query.trim()) {
      fetchWords();
      return;
    }

    // Abort any in-flight search so its (potentially late) response can't
    // overwrite results for the current query.
    searchAbortRef.current?.abort();
    const controller = new AbortController();
    searchAbortRef.current = controller;

    try {
      const response = await fetch(
        `${API_BASE_URL}/words/search?q=${encodeURIComponent(query)}`,
        { signal: controller.signal }
      );
      if (!response.ok) throw new Error('Failed to search words');
      const data = await response.json();
      setFilteredWords(data);
    } catch (err) {
      if (err.name !== 'AbortError') {
        console.error('Error searching words:', err);
      }
    }
  }, [fetchWords]);

  // Filter words by the selected category
  const filterByCategory = useCallback(async (category) => {
    setSelectedCategory(category);
    if (category === 'All') {
      setFilteredWords(words);
    } else {
      try {
        const response = await fetch(`${API_BASE_URL}/words/category/${encodeURIComponent(category)}`);
        if (!response.ok) throw new Error('Failed to fetch category words');
        const data = await response.json();
        setFilteredWords(data);
      } catch (err) {
        console.error('Error fetching category words:', err);
      }
    }
  }, [words]);

  useEffect(() => {
    fetchWords();
    fetchCategories();
  }, [fetchWords, fetchCategories]);

  useEffect(() => {
    if (searchTerm) {
      searchWords(searchTerm);
    } else {
      filterByCategory(selectedCategory);
    }
  }, [searchTerm, selectedCategory, searchWords, filterByCategory]);

  const toggleFavorite = (word) => {
    setFavorites(prev => 
      prev.includes(word.word) 
        ? prev.filter(w => w !== word.word)
        : [...prev, word.word]
    );
  };

  const toggleShowFavorites = () => {
    setShowFavorites(prev => !prev);
    if (!showFavorites) {
      // Show only favorites
      const favoriteWords = words.filter(word => favorites.includes(word.word));
      setFilteredWords(favoriteWords);
    } else {
      // Show all words (reset to current category)
      filterByCategory(selectedCategory);
    }
  };

  const startQuiz = () => {
    const availableWords = words.filter(word => !favorites.includes(word.word));
    // Fisher-Yates shuffle for an unbiased random ordering
    const shuffled = [...availableWords];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    const selected = shuffled.slice(0, 10);
    setQuizWords(selected);
    setCurrentQuizWord(selected[0]);
    setQuizScore(0);
    setQuizStarted(true);
  };

  const nextQuizWord = () => {
    const currentIndex = quizWords.findIndex(word => word.id === currentQuizWord.id);
    if (currentIndex < quizWords.length - 1) {
      setCurrentQuizWord(quizWords[currentIndex + 1]);
    } else {
      setQuizStarted(false);
      setCurrentQuizWord(null);
    }
  };

  const handleQuizAnswer = (isCorrect) => {
    if (isCorrect) {
      setQuizScore(prev => prev + 1);
    }
    nextQuizWord();
  };

  const exportWords = () => {
    // RFC 4180: wrap each field in double quotes and escape embedded quotes as "".
    // Without this, a meaning like `called "the silent killer"` produces malformed
    // CSV that fails to round-trip through the import endpoint.
    const csvField = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const csvContent = [
      'Word,Meaning,Sentence,Category,Difficulty',
      ...filteredWords.map(word =>
        [word.word, word.meaning, word.sentence, word.category, word.difficulty]
          .map(csvField).join(',')
      )
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'gre_words_export.csv';
    a.click();
    window.URL.revokeObjectURL(url);
  };

  const handleAddWord = (e) => {
    e.preventDefault();
    if (!newWord.word || !newWord.meaning) {
      alert('Word and meaning are required');
      return;
    }
    addWord(newWord);
  };

  const handleImportCSV = async (event) => {
    const file = event.target.files[0];
    if (!file) return;

    if (!file.name.toLowerCase().endsWith('.csv')) {
      alert('Please select a CSV file');
      return;
    }

    setImporting(true);
    const formData = new FormData();
    formData.append('csv', file);

    try {
      const response = await fetch(`${API_BASE_URL}/import-csv`, {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to import CSV');
      }

      const result = await response.json();
      alert(result.message || 'CSV imported successfully!');
      fetchWords();
      fetchCategories();
    } catch (err) {
      alert('Error importing CSV: ' + err.message);
    } finally {
      setImporting(false);
      event.target.value = ''; // Reset file input
    }
  };

  if (loading) {
    return (
      <div className={`app ${darkMode ? 'dark' : 'light'}`}>
        <div className="loading">Loading words...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className={`app ${darkMode ? 'dark' : 'light'}`}>
        <div className="error">
          <h2>Error: {error}</h2>
          <p>Please make sure the backend server is running on port 5000</p>
          <button onClick={fetchWords}>Retry</button>
        </div>
      </div>
    );
  }

  return (
    <div className={`app ${darkMode ? 'dark' : 'light'}`}>
      <header className="header">
        <div className="header-left">
          <h1>GRE Words</h1>
          <span className="header-subtitle">Master Your Vocabulary</span>
        </div>
        <div className="header-right">
          <nav className="header-nav">
            <button 
              className={`nav-btn ${currentView === 'words' ? 'active' : ''}`}
              onClick={() => setCurrentView('words')}
            >
              📚 Words
            </button>
            <button 
              className={`nav-btn ${currentView === 'chat' ? 'active' : ''}`}
              onClick={() => setCurrentView('chat')}
            >
              💬 AI Chat
            </button>
          </nav>
          <button 
            className="theme-toggle"
            onClick={() => setDarkMode(!darkMode)}
          >
            {darkMode ? '☀️' : '🌙'}
          </button>
        </div>
      </header>

      {/* Chat Page */}
      {currentView === 'chat' && (
        <div className="page-container chat-page">
          <ChatWithAI darkMode={darkMode} />
        </div>
      )}

      {/* Words Page */}
      {currentView === 'words' && (
        <div className="page-container words-page">
          <div className="controls">
        <div className="search-section">
          <input
            type="text"
            placeholder="Search words..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="search-input"
          />
          
          <select 
            value={selectedCategory} 
            onChange={(e) => filterByCategory(e.target.value)}
            className="category-select"
          >
            <option value="All">All Categories</option>
            {categories.map(category => (
              <option key={category} value={category}>{category}</option>
            ))}
          </select>
        </div>

        <div className="action-buttons">
          <button onClick={() => setShowAddForm(!showAddForm)} className="add-btn">
            {showAddForm ? 'Cancel' : 'Add Word'}
          </button>
          <label className="import-btn" title="Import words from CSV file">
            {importing ? 'Importing...' : 'Import CSV'}
            <input
              type="file"
              accept=".csv"
              onChange={handleImportCSV}
              style={{ display: 'none' }}
              disabled={importing}
            />
          </label>
          <button onClick={() => setShowImportHelp(!showImportHelp)} className="help-btn">
            {showImportHelp ? 'Hide Help' : 'CSV Format'}
          </button>
          <button 
            onClick={toggleShowFavorites} 
            className={`favorites-view-btn ${showFavorites ? 'active' : ''}`}
          >
            {showFavorites ? 'Show All' : `Favorites (${favorites.length})`}
          </button>
          <button onClick={startQuiz} className="quiz-btn">
            Start Quiz
          </button>
          <button onClick={exportWords} className="export-btn">
            Export CSV
          </button>
          <button onClick={fetchWords} className="refresh-btn">
            Refresh
          </button>
        </div>
      </div>

      {/* CSV Import Help Section */}
      {showImportHelp && (
        <div className="import-help">
          <h3>CSV Import Format</h3>
          <p>Your CSV file must include the following columns in this order:</p>
          <div className="format-example">
            <code>word,meaning,sentence,category,difficulty</code>
          </div>
          <ul className="format-rules">
            <li><strong>word</strong> (required): The vocabulary word</li>
            <li><strong>meaning</strong> (required): Definition of the word</li>
            <li><strong>sentence</strong> (optional): Example sentence using the word</li>
            <li><strong>category</strong> (optional): Word category (default: "General")</li>
            <li><strong>difficulty</strong> (optional): Easy, Medium, or Hard (default: "Medium")</li>
          </ul>
          <p className="format-note">
            <strong>Important:</strong> Both word and meaning are required. Rows without these will be skipped.
          </p>
          <div className="format-example-full">
            <h4>Example CSV Content:</h4>
            <pre>{`word,meaning,sentence,category,difficulty
Ubiquitous,"present everywhere","Smartphones are ubiquitous in modern society.",Technology,Easy
Ephemeral,"lasting briefly","The flowers' beauty was ephemeral.",Nature,Medium`}</pre>
          </div>
          <a 
            href="/csv_template.csv" 
            download 
            className="download-template-btn"
          >
            Download Template CSV
          </a>
        </div>
      )}

      {/* Add Word Form */}
      {showAddForm && (
        <div className="add-form">
          <h3>Add New Word</h3>
          <form onSubmit={handleAddWord}>
            <div className="form-row">
              <input
                type="text"
                placeholder="Word"
                value={newWord.word}
                onChange={(e) => setNewWord(prev => ({ ...prev, word: e.target.value }))}
                required
              />
              <select
                value={newWord.difficulty}
                onChange={(e) => setNewWord(prev => ({ ...prev, difficulty: e.target.value }))}
              >
                <option value="Easy">Easy</option>
                <option value="Medium">Medium</option>
                <option value="Hard">Hard</option>
              </select>
            </div>
            <textarea
              placeholder="Meaning"
              value={newWord.meaning}
              onChange={(e) => setNewWord(prev => ({ ...prev, meaning: e.target.value }))}
              required
            />
            <textarea
              placeholder="Example sentence (optional)"
              value={newWord.sentence}
              onChange={(e) => setNewWord(prev => ({ ...prev, sentence: e.target.value }))}
            />
            <div className="form-row">
              <input
                type="text"
                placeholder="Category"
                value={newWord.category}
                onChange={(e) => setNewWord(prev => ({ ...prev, category: e.target.value }))}
              />
              <button type="submit">Add Word</button>
            </div>
          </form>
        </div>
      )}

      {/* Quiz Section */}
      {quizStarted && currentQuizWord && (
        <div className="quiz-section">
          <h3>Quiz Mode</h3>
          <div className="quiz-info">
            <span>Score: {quizScore}/{quizWords.length}</span>
            <span>Word {quizWords.findIndex(w => w.id === currentQuizWord.id) + 1}/{quizWords.length}</span>
          </div>
          <div className="quiz-card">
            <h2>{currentQuizWord.word}</h2>
            <p className="quiz-meaning">{currentQuizWord.meaning}</p>
            {currentQuizWord.sentence && (
              <p className="quiz-sentence">{currentQuizWord.sentence}</p>
            )}
            <div className="quiz-buttons">
              <button onClick={() => handleQuizAnswer(true)} className="correct-btn">
                I Know This
              </button>
              <button onClick={() => handleQuizAnswer(false)} className="incorrect-btn">
                I Don't Know
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Words Grid */}
      {!quizStarted && (
        <>
          {showFavorites && (
            <div className="favorites-header">
              <h2>My Favorite Words ({favorites.length})</h2>
              <p>Words you've marked as favorites appear here</p>
            </div>
          )}
          <div className="words-grid">
            {filteredWords.map((word) => (
              <div key={word.id} className={`word-card ${favorites.includes(word.word) ? 'favorite' : ''}`}>
                <div className="word-header">
                  <h3>{word.word}</h3>
                  <div className="word-actions">
                    <button 
                      onClick={() => toggleFavorite(word)}
                      className={`favorite-btn ${favorites.includes(word.word) ? 'active' : ''}`}
                    >
                      {favorites.includes(word.word) ? '❤️' : '🤍'}
                    </button>
                    <button 
                      onClick={() => deleteWord(word.id)}
                      className="delete-btn"
                    >
                      🗑️
                    </button>
                  </div>
                </div>
                <p className="meaning">{word.meaning}</p>
                {word.sentence && (
                  <p className="sentence">{word.sentence}</p>
                )}
                <div className="word-meta">
                  <span className={`difficulty ${word.difficulty.toLowerCase()}`}>
                    {word.difficulty}
                  </span>
                  <span className="category">{word.category}</span>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {!quizStarted && filteredWords.length === 0 && (
        <div className="no-words">
          <p>{showFavorites ? 'No favorite words yet. Click the heart icon on words to add them to favorites!' : 'No words found. Try adjusting your search or category filter.'}</p>
        </div>
      )}
        </div>
      )}
    </div>
  );
}

export default App;
