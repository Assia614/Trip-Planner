import { useState } from 'react';
import './TripDestinations.css';

const categories = ['All', 'Coastal', 'Cultural', 'Historic','Desert'];

const destinations = [
  {
    id: 1,
    image: '/morocco_hero.png',
    city: 'Marrakech',
    country: 'Morocco',
    tag: 'Popular',
    tagColor: 'gold',
    rating: 4.9,
    reviews: 2341,
    duration: '5–7 days',
    price: '7 990 MAD',
    highlights: ['Jemaa el-Fnaa', 'Souks', 'Majorelle Garden'],
    category: 'Cultural'
  },
  {
    id: 2,
    image: '/chefchaouen.png',
    city: 'Chefchaouen',
    country: 'Morocco',
    tag: 'Scenic',
    tagColor: 'teal',
    rating: 4.8,
    reviews: 1102,
    duration: '2–3 days',
    price: '3 990 MAD',
    highlights: ['Blue Medina', 'Ras el-Maa', 'Hiking Trails'],
    category: 'Scenic'
  },
  {
    id: 3,
    image: '/sahara.png',
    city: 'Sahara Desert',
    country: 'Morocco',
    tag: 'Adventure',
    tagColor: 'rust',
    rating: 5.0,
    reviews: 876,
    duration: '3–5 days',
    price: '6 490 MAD',
    highlights: ['Camel Trek', 'Star Gazing', 'Dune Camp'],
    category: 'Desert'
  },
  {
    id: 4,
    image: '/casablanca.jpg',
    city: 'Casablanca',
    country: 'Morocco',
    tag: 'City Life',
    tagColor: 'teal',
    rating: 4.6,
    reviews: 1450,
    duration: '2–3 days',
    price: '4 500 MAD',
    highlights: ['Hassan II Mosque', 'Corniche', 'Old Medina'],
    category: 'Coastal'
  },
  {
    id: 5,
    image: '/rabat.jpg',
    city: 'Rabat',
    country: 'Morocco',
    tag: 'Historic',
    tagColor: 'gold',
    rating: 4.7,
    reviews: 980,
    duration: '1–2 days',
    price: '3 200 MAD',
    highlights: ['Hassan Tower', 'Oudayas', 'Chellah'],
    category: 'Historic'
  },
  {
    id: 6,
    image: '/tanger.jpg',
    city: 'Tanger',
    country: 'Morocco',
    tag: 'Coastal',
    tagColor: 'rust',
    rating: 4.8,
    reviews: 1245,
    duration: '3–4 days',
    price: '5 100 MAD',
    highlights: ['Hercules Cave', 'Cap Spartel', 'Kasbah'],
    category: 'Coastal'
  },
  {
    id: 7,
    image: '/agadir.jpg',
    city: 'Agadir',
    country: 'Morocco',
    tag: 'Beach',
    tagColor: 'teal',
    rating: 4.5,
    reviews: 2100,
    duration: '4–6 days',
    price: '6 800 MAD',
    highlights: ['Marina', 'Kasbah Oufella', 'Souk El Had'],
    category: 'Coastal'
  },
  {
    id: 8,
    image: '/Fès.png',
    city: 'Fes',
    country: 'Morocco',
    tag: 'Historic',
    tagColor: 'gold',
    rating: 4.9,
    reviews: 1890,
    duration: '3–4 days',
    price: '4 200 MAD',
    highlights: ['Aerial Medina', 'Bab Boujloud', 'Al-Attarine'],
    category: 'Cultural'
  }
];

export default function TripDestinations() {
  const [hovered, setHovered] = useState(null);
  const [activeCategory, setActiveCategory] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [view, setView] = useState('destinations');

  const filteredDestinations = destinations.filter(d => {
    const matchesCategory = activeCategory === 'All' || d.category === activeCategory;
    const matchesSearch = d.city.toLowerCase().includes(searchQuery.toLowerCase()) || 
                         d.highlights.some(h => h.toLowerCase().includes(searchQuery.toLowerCase()));
    return matchesCategory && matchesSearch;
  });

  return (
    <section className="tp-dest" id="explore">
      <div className="tp-dest__inner">
        <div className="tp-dest__header">
          {/* New Explore Hero Section */}
          <div className="tp-dest__explore-hero">
            <h1 className="tp-dest__explore-title">
              Discover Morocco's<br />
              <span className="tp-dest__explore-title-highlight">Hidden Travel Gems</span>
            </h1>
            <p className="tp-dest__explore-subtitle">
              Explore vibrant cities, ancient medinas, and breathtaking landscapes.
            </p>
            <div className="tp-dest__explore-actions">
              <button className="tp-dest__btn-primary">
                Start Your Journey <span className="tp-dest__btn-arrow">→</span>
              </button>
              <button className="tp-dest__btn-secondary">
                Explore Destinations <span className="tp-dest__btn-icon">⊙</span>
              </button>
            </div>
          </div>

          <div className="tp-dest__header-bottom">
            <span className="tp-dest__eyebrow">Discover Top Destinations Below</span>
            <div className="tp-dest__arrow-down">↓</div>
          </div>
        </div>

        <div className="tp-dest__filter-box">
          <div className="tp-dest__search-row">
            <div className="tp-dest__search-wrap">
              <svg className="tp-dest__search-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/>
              </svg>
              <input 
                type="text" 
                placeholder="Search exotic destinations..." 
                className="tp-dest__search-input"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
            
            <div className="tp-dest__view-toggle">
              <button 
                className={`tp-dest__view-btn ${view === 'destinations' ? 'active' : ''}`}
                onClick={() => setView('destinations')}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="3"/>
                </svg>
                Destinations
              </button>
              <button 
                className={`tp-dest__view-btn ${view === 'map' ? 'active' : ''}`}
                onClick={() => setView('map')}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>
                </svg>
                Map View
              </button>
            </div>
          </div>

          <div className="tp-dest__cats-row">
            <span className="tp-dest__filter-label">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/>
              </svg>
              Filter by:
            </span>
            <div className="tp-dest__cats">
              {categories.map(c => (
                <button
                  key={c}
                  className={`tp-dest__cat${activeCategory === c ? ' active' : ''}`}
                  onClick={() => setActiveCategory(c)}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="tp-dest__grid">
          {filteredDestinations.map(d => (
            <article
              key={d.id}
              className={`tp-dest-card${hovered === d.id ? ' tp-dest-card--hovered' : ''}`}
              onMouseEnter={() => setHovered(d.id)}
              onMouseLeave={() => setHovered(null)}
            >
              <div className="tp-dest-card__img-wrap">
                <img src={d.image} alt={d.city} className="tp-dest-card__img" />
                <div className="tp-dest-card__overlay" />
                
                <div className="tp-dest-card__top-info">
                   <div className="tp-dest-card__quick-view">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/>
                    </svg>
                  </div>
                  <div className="tp-dest-card__badge-row">
                    <div className="tp-dest-card__rating-badge">
                      <span className="tp-dest-card__star">★</span> {d.rating}
                    </div>
                    <div className={`tp-dest-card__status-badge ${d.tagColor}`}>
                      {d.tag}
                    </div>
                  </div>
                </div>

                <div className="tp-dest-card__info-bottom">
                  <div className="tp-dest-card__tags">
                    {d.highlights.slice(0, 3).map(h => (
                      <span key={h} className="tp-dest-card__tag-pill">{h}</span>
                    ))}
                  </div>
                  <h3 className="tp-dest-card__city-title">{d.city}</h3>
                </div>
              </div>
            </article>
          ))}
        </div>
        
        {filteredDestinations.length === 0 && (
          <div className="tp-dest__empty">
            <p>No destinations found matching your criteria.</p>
          </div>
        )}

      </div>
    </section>
  );
}
