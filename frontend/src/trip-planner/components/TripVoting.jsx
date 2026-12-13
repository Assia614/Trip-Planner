import { useState } from 'react';
import './TripVoting.css';

export default function TripVoting() {
  const [destinations, setDestinations] = useState([
    {
      id: 1,
      title: "Marrakech Experience",
      emoji: "🌆",
      description: "Jamaa El Fna, souks, riads",
      votes: 0,
      color: "#c9973a" 
    },
    {
      id: 2,
      title: "Agadir Beach Trip",
      emoji: "🏝️",
      description: "Beaches, surf, relaxation",
      votes: 0,
      color: "#e8b96a"
    },
    {
      id: 3,
      title: "Tanger Getaway",
      emoji: "⛴️",
      description: "Mediterranean vibes, Hercules Caves",
      votes: 0,
      color: "#2a9090"
    },
    {
      id: 4,
      title: "Casablanca Urban Vibe",
      emoji: "🏢",
      description: "Hassan II Mosque, modern city, corniche",
      votes: 0,
      color: "#1b6b6b"
    },
    {
      id: 5,
      title: "Rabat Capital Tour",
      emoji: "🏛️",
      description: "Hassan Tower, Chellah, Oudayas",
      votes: 0,
      color: "#0e1829"
    },
    {
      id: 6,
      title: "Fes Historic Medina",
      emoji: "🕌",
      description: "Ancient medina, tanneries, culture",
      votes: 0,
      color: "#b85c38"
    }
  ]);

  const handleVote = (id) => {
    setDestinations(destinations.map(dest => 
      dest.id === id ? { ...dest, votes: dest.votes + 1 } : dest
    ));
  };

  const totalVotes = destinations.reduce((sum, dest) => sum + dest.votes, 0);
  const mostPopular = [...destinations].sort((a, b) => b.votes - a.votes)[0];

  return (
    <div className="tv-container">
      <h2 className="tv-title">Vote for Your Next Moroccan Adventure</h2>
      
      <div className="tv-grid">
        {destinations.map(dest => (
          <div key={dest.id} className="tv-card">
            <div className="tv-card-header" style={{ borderBottom: `4px solid ${dest.color}` }}>
              <span className="tv-emoji">{dest.emoji}</span>
              <h3 className="tv-card-title">{dest.title}</h3>
            </div>
            <p className="tv-description">{dest.description}</p>
            
            <div className="tv-vote-section">
              <div className="tv-vote-count">
                <span className="tv-count-number">{dest.votes}</span>
                <span className="tv-count-label">Votes</span>
              </div>
              <button 
                className="tv-vote-button" 
                onClick={() => handleVote(dest.id)}
                style={{ backgroundColor: dest.color }}
              >
                Voter
              </button>
            </div>
          </div>
        ))}
      </div>

      <div className="tv-stats">
        <div className="tv-stat-box">
          <span className="tv-stat-label">Total Votes</span>
          <span className="tv-stat-value">{totalVotes}</span>
        </div>
        <div className="tv-stat-box">
          <span className="tv-stat-label">Most Popular</span>
          <span className="tv-stat-value">
            {totalVotes > 0 ? `${mostPopular.emoji} ${mostPopular.title} (${mostPopular.votes})` : "No votes yet"}
          </span>
        </div>
      </div>
    </div>
  );
}
