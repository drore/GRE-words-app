import React, { useState, useRef, useEffect } from 'react';
import './ChatWithAI.css';

const OPENAI_API_URL = 'https://api.openai.com/v1/chat/completions';

/**
 * Chat interface that sends user messages to the OpenAI API and displays
 * the assistant's replies inline.
 *
 * Requires the `REACT_APP_OPENAI_API_KEY` environment variable to be set.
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

    const apiKey = process.env.REACT_APP_OPENAI_API_KEY;
    if (!apiKey) {
      setError('OpenAI API key is not set. Add REACT_APP_OPENAI_API_KEY to your .env file.');
      return;
    }

    setError(null);
    setLoading(true);
    const newMessages = [...messages, { role: 'user', content: input }];
    setMessages(newMessages);
    setInput('');
    
    try {
      const response = await fetch(OPENAI_API_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`
        },
        body: JSON.stringify({
          model: 'gpt-3.5-turbo',
          messages: newMessages,
          max_tokens: 512,
          temperature: 0.7
        })
      });
      
      if (!response.ok) throw new Error('Failed to fetch AI response');
      
      const data = await response.json();
      const aiMessage = data.choices?.[0]?.message?.content || 'No response.';
      setMessages([...newMessages, { role: 'assistant', content: aiMessage }]);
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
        <b>Note:</b> Set <code>REACT_APP_OPENAI_API_KEY</code> in your <code>.env</code> file.
        Your key is sent only to OpenAI.
      </div>
    </div>
  );
} 