import { useState, useEffect } from 'react';
import './TripNavbar.css';

const links = [
  { text: 'Home', id: '#' },
  { text: 'Explore', id: '#explore' },
  { text: 'Itineraries', id: '#itineraries' },
  { text: 'About', id: '#about' }
];

export default function TripNavbar({ isLoggedIn, user, onLoginClick, onLogoutClick, onItinerariesClick }) {
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeSection, setActiveSection] = useState('#');

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 50);

      const sections = links.map(link => link.id).filter(id => id !== '#');
      let current = '#';

      for (const id of sections) {
        const element = document.querySelector(id);
        if (element) {
          const rect = element.getBoundingClientRect();
          // Check if top of section is near the top of the viewport
          if (rect.top <= 150 && rect.bottom >= 150) {
            current = id;
            break;
          }
        }
      }

      if (window.scrollY < 100) {
        current = '#';
      }

      setActiveSection(current);
    };

    window.addEventListener('scroll', handleScroll);
    handleScroll(); // Set initial state
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const handleLinkClick = (e, id) => {
    e.preventDefault();
    setMenuOpen(false);

    if (isLoggedIn && id === '#itineraries') {
      if (onItinerariesClick) onItinerariesClick();
      const element = document.querySelector('#dashboard');
      if (element) {
        const y = element.getBoundingClientRect().top + window.scrollY - 72;
        window.scrollTo({ top: y, behavior: 'smooth' });
      }
      return;
    }

    if (id === '#') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      const element = document.querySelector(id);
      if (element) {
        // Offset by navbar height (72px)
        const y = element.getBoundingClientRect().top + window.scrollY - 72;
        window.scrollTo({ top: y, behavior: 'smooth' });
      }
    }
  };

  return (
    <nav className={`tp-nav${scrolled ? ' tp-nav--scrolled' : ''}${isLoggedIn ? ' tp-nav--auth' : ''}`}>
      <div className="tp-nav__inner">
        <a href="#" className="tp-nav__logo" onClick={(e) => handleLinkClick(e, '#')}>
          <img src="/drapeau_maroc.jpg" alt="Drapeau Maroc" className="tp-nav__logo-img" />
        </a>

        <ul className={`tp-nav__links${menuOpen ? ' tp-nav__links--open' : ''}`}>
          {links.map((l) => (
            <li key={l.text}>
              <a
                href={l.id}
                className={`tp-nav__link${activeSection === l.id ? ' tp-nav__link--active' : ''}`}
                onClick={(e) => handleLinkClick(e, l.id)}
              >
                {isLoggedIn && l.id === '#itineraries' ? 'My Itineraries' : l.text}
              </a>
            </li>
          ))}
        </ul>

        <div className="tp-nav__actions">
          {!isLoggedIn ? (
            <>
              <button className="tp-nav__signin" onClick={onLoginClick} style={{ background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'inherit', fontSize: '15px', fontWeight: '600' }}>Sign in</button>
              <a href="#ai-planner" className="tp-nav__cta" onClick={(e) => { e.preventDefault(); onLoginClick(); }}>Plan My Trip</a>
            </>
          ) : (
            <div className="tp-nav__user-menu" style={{ display: 'flex', alignItems: 'center' }}>
              <span style={{ fontWeight: '600', color: 'var(--tp-navy)', marginRight: '12px' }}>
                {user ? user.firstName : 'User'}
              </span>
              <div className="tp-nav__avatar">
                <span>{user ? user.firstName.charAt(0).toUpperCase() : 'U'}</span>
              </div>
              <button className="tp-nav__signin" onClick={onLogoutClick} style={{ background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'inherit', fontSize: '15px', fontWeight: '600', marginLeft: '16px' }}>Log out</button>
            </div>
          )}
        </div>

        <button
          className={`tp-nav__burger${menuOpen ? ' tp-nav__burger--open' : ''}`}
          onClick={() => setMenuOpen(o => !o)}
          aria-label="Menu"
        >
          <span /><span /><span />
        </button>
      </div>
    </nav>
  );
}
