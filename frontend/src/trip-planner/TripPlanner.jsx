import { useState, useEffect } from 'react';
import TripNavbar from './components/TripNavbar';
import TripHero from './components/TripHero';

import TripAuth from './components/TripAuth';
import TripAIPlanner from './components/TripAIPlanner';
import TripVoting from './components/TripVoting';
import TripCollaborative from './components/TripCollaborative';
import TripSavedItineraries from './components/TripSavedItineraries';

import TripFeatures from './components/TripFeatures';
import TripDestinations from './components/TripDestinations';
import TripValue from './components/TripValue';
import TripItinerary from './components/TripItinerary';
import TripAbout from './components/TripAbout';
import TripTestimonials from './components/TripTestimonials';
import TripFooter from './components/TripFooter';
import './TripPlanner.css';

export default function TripPlanner() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);

  const [activeTab, setActiveTab] = useState('planner');
  const [savedTrips, setSavedTrips] = useState([]);
  const [user, setUser] = useState(null);

  useEffect(() => {
    // Check if token exists on mount
    const token = localStorage.getItem('tp_token');
    const savedUser = localStorage.getItem('tp_user');
    if (token) {
      setIsLoggedIn(true);
      setUser(savedUser ? JSON.parse(savedUser) : { firstName: 'Oussama', lastName: 'Faiz' });
    }
  }, []);

  const handleLogin = (token, email) => {
    setIsLoggedIn(true);
    setShowAuthModal(false);
    setActiveTab('planner');
    
    let firstName = 'Oussama';
    if (email && email.includes('@')) {
      const namePart = email.split('@')[0].split('.')[0];
      firstName = namePart.charAt(0).toUpperCase() + namePart.slice(1);
    }
    const newUser = { firstName, lastName: 'Faiz' };
    setUser(newUser);
    localStorage.setItem('tp_user', JSON.stringify(newUser));
    
    // Automatically scroll to the planner after login
    setTimeout(() => {
      const element = document.getElementById('dashboard');
      if (element) {
        window.scrollTo({
          top: element.getBoundingClientRect().top + window.scrollY - 72,
          behavior: 'smooth'
        });
      }
    }, 100);
  };

  const handleLogout = () => {
    localStorage.removeItem('tp_token');
    localStorage.removeItem('tp_user');
    setIsLoggedIn(false);
    setUser(null);
  };

  const handleSaveTrip = (tripData) => {
    setSavedTrips(prev => [tripData, ...prev]);
    handleTabChange('itineraries');
  };

  const handleTabChange = (tabId) => {
    setActiveTab(tabId);
  };

  return (
    <div className="tp">
      <TripNavbar 
        isLoggedIn={isLoggedIn} 
        user={user}
        onLoginClick={() => setShowAuthModal(true)} 
        onLogoutClick={handleLogout}
        onItinerariesClick={() => handleTabChange('itineraries')}
      />
      <TripHero />
      <TripFeatures />

      {/* Conditionally render the new authenticated features */}
      {isLoggedIn && (
        <section className="tp-dashboard" id="dashboard">
          <div className="tp-dashboard__inner">
            <div className="tp-dashboard__hero">
              <h2>Welcome to Maghreb AI Trip Planner</h2>
              <p>Manage your itineraries, vote on destinations, and collaborate with others.</p>
            </div>
            
            <div className="tp-dashboard__tabs">
              <button 
                className={`tp-dashboard__tab ${activeTab === 'planner' ? 'active' : ''}`}
                onClick={() => handleTabChange('planner')}
              >
                AI Trip Planner
              </button>
              <button 
                className={`tp-dashboard__tab ${activeTab === 'itineraries' ? 'active' : ''}`}
                onClick={() => handleTabChange('itineraries')}
              >
                My Itineraries
              </button>
              <button 
                className={`tp-dashboard__tab ${activeTab === 'voting' ? 'active' : ''}`}
                onClick={() => handleTabChange('voting')}
              >
                Room Votes
              </button>
              <button 
                className={`tp-dashboard__tab ${activeTab === 'messages' ? 'active' : ''}`}
                onClick={() => handleTabChange('messages')}
              >
                Collaborative Messages
              </button>
            </div>

            <div className="tp-dashboard__content">
              {activeTab === 'planner' && <TripAIPlanner onSaveTrip={handleSaveTrip} />}
              {activeTab === 'itineraries' && <TripSavedItineraries savedTrips={savedTrips} />}
              {activeTab === 'voting' && <TripVoting />}
              {activeTab === 'messages' && <TripCollaborative />}
            </div>
          </div>
        </section>
      )}

      <TripDestinations />
      <TripItinerary />
      <TripAbout />
      <TripValue />
      <TripTestimonials />
      <TripFooter />

      {showAuthModal && (
        <TripAuth 
          onLogin={handleLogin} 
          onClose={() => setShowAuthModal(false)} 
        />
      )}
    </div>
  );
}
