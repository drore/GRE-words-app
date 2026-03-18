import React, { useState, useRef, useEffect } from 'react';
import './ChatWithAI.css';

const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';

/**
 * Chat interface that sends user messages to the backend /api/chat proxy,
 * which forwards them to OpenAI. The API key never leaves the server.
 *
 * @param {{ darkMode?: boolean }} props
 */
export default function ChatWithAI({ darkMode = true }) {
  const [messages, setMessages] = useState([
    { role: 'system', content: 'You are a helpful assistant for GRE vocabulary learners.' }
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const messagesEndRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSend = async (e) => {
    e.preventDefault();
    if (!input.trim()) return;

    setError(null);
    setLoading(true);
    const newMessages = [...messages, { role: 'user', content: input }];
    setMessages(newMessages);
    setInput('');

    try {
      const response = await fetch(`${API_BASE_URL}/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: newMessages })
      });

      if (!response.ok) {
        const err = await response.json();
        throw new Error(err.error || 'Failed to fetch AI response');
      }

      const data = await response.json();
      setMessages([...newMessages, { role: 'assistant', content: data.reply }]);
    } catch (err) {
      setError('Error: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={`chat-ai-container ${darkMode ? 'dark' : ''}`}>
      <div className={`chat-ai-header ${darkMode ? 'dark' : ''}`}>
        <h2>💬 Chat with AI</h2>
      </div>
      
      <div className={`chat-messages ${darkMode ? 'dark' : ''}`}>
        {messages.filter(m => m.role !== 'system').map((msg, idx) => (
          <div key={idx} className={`chat-message ${msg.role}`}>
            <div>
              <span className={`message-label ${msg.role}`}>
                {msg.role === 'user' ? 'You' : 'AI Assistant'}
              </span>
              <div className={`message-content ${msg.role} ${darkMode ? 'dark' : ''}`}>
                {msg.content}
              </div>
            </div>
          </div>
        ))}
        {loading && <div className="chat-loading">AI is thinking...</div>}
        <div ref={messagesEndRef} />
      </div>
      
      {error && <div className="chat-error">{error}</div>}
      
      <form onSubmit={handleSend} className="chat-form">
        <input
          type="text"
          value={input}
          onChange={e => setInput(e.target.value)}
          placeholder="Ask anything about GRE words..."
          className={`chat-input ${darkMode ? 'dark' : ''}`}
          disabled={loading}
        />
        <button 
          type="submit" 
          disabled={loading || !input.trim()} 
          className="chat-submit"
        >
          Send
        </button>
      </form>
      
      <div className={`chat-note ${darkMode ? 'dark' : ''}`}>
        <b>Note:</b> Set <code>OPENAI_API_KEY</code> in the backend <code>config.env</code> to enable AI chat.
      </div>
    </div>
  );
} 