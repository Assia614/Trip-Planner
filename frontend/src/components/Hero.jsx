import { useState } from 'react';
import './Hero.css';

export default function Hero() {
  const [destination, setDestination] = useState('');
  const [dates, setDates] = useState('');
  const [guests, setGuests] = useState('');

  return (
    <section className="hero" id="home">
      <div className="hero__overlay" />
      <div className="hero__video-bg" />

      <div className="hero__content">
        <span className="hero__badge">
          <span className="hero__badge-dot" />
          Escape the Ordinary
        </span>
        <h1 className="hero__title">
          Never Stop<br />
          <span className="hero__title-em">Welcome to Morocco</span><br />
        </h1>
        <p className="hero__subtitle">
          Curated destinations and travel experiences designed for you.<br />
          Discover hidden gems and luxury retreats.
        </p>
        <a href="#explore" className="hero__cta">
          Explore Now
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M5 12h14M12 5l7 7-7 7"/>
          </svg>
        </a>
      </div>

      <div className="hero__search-bar">
        <div className="hero__search-field">
          <label className="hero__search-label">Destination</label>
          <div className="hero__search-input-wrap">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="var(--green-primary)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>
            </svg>
            <input
              type="text"
              placeholder="Where to?"
              value={destination}
              onChange={e => setDestination(e.target.value)}
              className="hero__search-input"
            />
          </div>
        </div>

        <div className="hero__search-divider" />

        <div className="hero__search-field">
          <label className="hero__search-label">Dates</label>
          <div className="hero__search-input-wrap">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="var(--green-primary)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>
            </svg>
            <input
              type="text"
              placeholder="Add dates"
              value={dates}
              onChange={e => setDates(e.target.value)}
              className="hero__search-input"
            />
          </div>
        </div>

        <div className="hero__search-divider" />

        <div className="hero__search-field">
          <label className="hero__search-label">Guests</label>
          <div className="hero__search-input-wrap">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="var(--green-primary)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>
            </svg>
            <input
              type="text"
              placeholder="Add guests"
              value={guests}
              onChange={e => setGuests(e.target.value)}
              className="hero__search-input"
            />
          </div>
        </div>

        <button className="hero__search-btn" aria-label="Search">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/>
          </svg>
          Search
        </button>
      </div>

      <div className="hero__scroll-indicator">
        <div className="hero__scroll-mouse">
          <div className="hero__scroll-wheel" />
        </div>
      </div>
    </section>
  );
}
