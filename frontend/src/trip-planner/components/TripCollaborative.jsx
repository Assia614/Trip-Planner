import { useState, useEffect, useRef } from 'react';
import './TripCollaborative.css';

export default function TripCollaborative() {
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const messagesContainerRef = useRef(null);

  // Mock initial fetch
  useEffect(() => {
    // In real app: fetch('/api/messages') ...
    const initialMessages = [
      { id: 1, user: 'TravelPro', text: 'Has anyone visited Chefchaouen recently? Is 2 days enough?', time: '10:30 AM' },
      { id: 2, user: 'NomadYoussef', text: 'Yes! 2 days is perfect to see the blue streets and hike to Akchour.', time: '10:45 AM' },
      { id: 3, user: 'SarahWanders', text: 'I highly recommend taking a shared grand taxi from Tangier, very authentic!', time: '11:15 AM' }
    ];
    setMessages(initialMessages);
  }, []);

  useEffect(() => {
    if (messagesContainerRef.current) {
      messagesContainerRef.current.scrollTop = messagesContainerRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSendMessage = (e) => {
    e.preventDefault();
    if (!newMessage.trim()) return;

    setLoading(true);

    // Mock API POST
    /*
    const res = await fetch('/api/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${localStorage.getItem('tp_token')}`
      },
      body: JSON.stringify({ text: newMessage })
    });
    */

    setTimeout(() => {
      const msg = {
        id: Date.now(),
        user: 'You',
        text: newMessage,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };
      setMessages(prev => [...prev, msg]);
      setNewMessage('');
      setLoading(false);
    }, 500);
  };

  return (
    <section className="tp-collab" id="collab">
      <div className="tp-collab__inner">
        <div className="tp-collab__header">
          <span className="tp-collab__eyebrow">Traveler Lounge</span>
          <h2 className="tp-collab__title">
            Collaborative <span className="tp-collab__highlight">Messaging Room</span>
          </h2>
          <p className="tp-collab__subtitle">
            Connect with other travelers, share tips, and discuss your Moroccan itineraries in real-time.
          </p>
        </div>

        <div className="tp-collab__chat-container">
          <div className="tp-collab__messages" ref={messagesContainerRef}>
            {messages.map(msg => (
              <div key={msg.id} className={`tp-collab__message ${msg.user === 'You' ? 'tp-collab__message--own' : ''}`}>
                <div className="tp-collab__message-avatar">
                  {msg.user.charAt(0).toUpperCase()}
                </div>
                <div className="tp-collab__message-content">
                  <div className="tp-collab__message-meta">
                    <span className="tp-collab__message-user">{msg.user}</span>
                    <span className="tp-collab__message-time">{msg.time}</span>
                  </div>
                  <div className="tp-collab__message-bubble">
                    {msg.text}
                  </div>
                </div>
              </div>
            ))}
          </div>
          
          <form className="tp-collab__input-area" onSubmit={handleSendMessage}>
            <input 
              type="text" 
              placeholder="Type your message here..." 
              value={newMessage}
              onChange={(e) => setNewMessage(e.target.value)}
              disabled={loading}
            />
            <button type="submit" disabled={!newMessage.trim() || loading}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="22" y1="2" x2="11" y2="13"></line>
                <polygon points="22 2 15 22 11 13 2 9 22 2"></polygon>
              </svg>
            </button>
          </form>
        </div>
      </div>
    </section>
  );
}
