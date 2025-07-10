import React, { useState } from 'react';

const OPENAI_API_KEY = process.env.REACT_APP_OPENAI_API_KEY;
const OPENAI_API_URL = 'https://api.openai.com/v1/chat/completions';

export default function ChatWithAI({ darkMode = true }) {
  const [messages, setMessages] = useState([
    { role: 'system', content: 'You are a helpful assistant for GRE vocabulary learners.' }
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const handleSend = async (e) => {
    e.preventDefault();
    if (!input.trim()) return;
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
          'Authorization': `Bearer ${OPENAI_API_KEY}`
        },
        body: JSON.stringify({
          model: 'gpt-3.5-turbo',
          messages: newMessages.filter(m => m.role !== 'system'),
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

  // Theme styles
  const isDark = darkMode;
  const chatBoxStyle = {
    maxWidth: 500,
    margin: '2rem auto',
    background: isDark ? '#23272f' : '#fff',
    borderRadius: 12,
    boxShadow: '0 2px 12px #0001',
    padding: 24,
    color: isDark ? '#f3f3f3' : '#111',
    border: isDark ? '1px solid #333' : '1px solid #eee',
    transition: 'background 0.3s, color 0.3s',
  };
  const chatMessagesStyle = {
    minHeight: 200,
    maxHeight: 300,
    overflowY: 'auto',
    marginBottom: 16,
    background: isDark ? '#181c23' : '#f9f9f9',
    borderRadius: 8,
    padding: 12,
    color: isDark ? '#f3f3f3' : '#111',
    border: isDark ? '1px solid #222' : '1px solid #eee',
    transition: 'background 0.3s, color 0.3s',
  };
  const inputStyle = {
    flex: 1,
    padding: 8,
    borderRadius: 6,
    border: isDark ? '1px solid #444' : '1px solid #ccc',
    color: isDark ? '#f3f3f3' : '#111',
    background: isDark ? '#23272f' : '#fff',
    transition: 'background 0.3s, color 0.3s',
  };
  const buttonStyle = {
    padding: '8px 16px',
    borderRadius: 6,
    background: '#4facfe',
    color: '#fff',
    border: 'none',
    fontWeight: 600,
    transition: 'background 0.3s',
  };

  return (
    <div className="chat-ai-container" style={chatBoxStyle}>
      <h2 style={{ textAlign: 'center', marginBottom: 16, color: isDark ? '#f3f3f3' : '#222' }}>💬 Chat with AI</h2>
      <div className="chat-messages" style={chatMessagesStyle}>
        {messages.filter(m => m.role !== 'system').map((msg, idx) => (
          <div key={idx} style={{ marginBottom: 12, textAlign: msg.role === 'user' ? 'right' : 'left', color: isDark ? '#f3f3f3' : '#111' }}>
            <span style={{ fontWeight: 'bold', color: msg.role === 'user' ? '#4facfe' : '#764ba2' }}>
              {msg.role === 'user' ? 'You' : 'AI'}:
            </span>
            <span style={{ marginLeft: 8 }}>{msg.content}</span>
          </div>
        ))}
        {loading && <div style={{ color: '#aaa' }}>AI is typing...</div>}
      </div>
      {error && <div style={{ color: 'red', marginBottom: 8 }}>{error}</div>}
      <form onSubmit={handleSend} style={{ display: 'flex', gap: 8 }}>
        <input
          type="text"
          value={input}
          onChange={e => setInput(e.target.value)}
          placeholder="Ask anything about GRE words..."
          style={inputStyle}
          disabled={loading}
        />
        <button type="submit" disabled={loading || !input.trim()} style={buttonStyle}>
          Send
        </button>
      </form>
      {/* <div style={{ fontSize: 12, color: isDark ? '#aaa' : '#888', marginTop: 8 }}>
        <b>Note:</b> You must set your OpenAI API key in <code>.env</code> as <code>REACT_APP_OPENAI_API_KEY</code>.<br />
        Your key is never sent to any server except OpenAI.
      </div> */}
    </div>
  );
} 