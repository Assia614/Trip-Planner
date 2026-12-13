import { useState } from 'react';
import './TripHero.css';

const citiesRow1 = [
  '✦ Akchour', '✦ Chefchaouen', '✦ Tanger', '✦ Marrakech', '✦ Fès',
  '✦ Rabat', '✦ Essaouira', '✦ Merzouga', '✦ Ouarzazate', '✦ Agadir',
  '✦ Tétouan', '✦ Casablanca', '✦ Ifrane', '✦ Aït Benhaddou', '✦ Dakhla',
];

const citiesRow2 = [
  '✦ Zagora', '✦ Safi', '✦ El Jadida', '✦ Nador', '✦ Taroudant',
  '✦ Beni Mellal', '✦ Larache', '✦ Taza', '✦ Tiznit', '✦ Al Hoceima',
  '✦ Imilchil', '✦ Azrou', '✦ Moulay Idriss', '✦ Chichaoua',
];

const heroImages = [
  '/morocco_hero.png', // Marrakech
  '/chefchaouen.png',  // Chefchaouen
  '/sahara.png',       // Sahara
  '/Akchour.png'       // Akchour
];

export default function TripHero() {
  const [bgIndex, setBgIndex] = useState(0);

  const handleMouseMove = (e) => {
    const { clientX } = e;
    const width = window.innerWidth;
    // Divide screen into 4 equal vertical zones
    const index = Math.min(Math.floor((clientX / width) * 4), 3);
    setBgIndex(index);
  };

  return (
    <section className="tp-hero" onMouseMove={handleMouseMove}>
      <div className="tp-hero__bg-container">
        {heroImages.map((img, i) => (
          <div
            key={img}
            className={`tp-hero__bg ${bgIndex === i ? 'tp-hero__bg--active' : ''}`}
            style={{ backgroundImage: `url(${img})` }}
          />
        ))}
      </div>
      <div className="tp-hero__overlay" />



      <div className="tp-hero__content">
        <div className="tp-hero__eyebrow">
          <span className="tp-hero__star">✦</span>
          DiscoverMorocco
          <span className="tp-hero__star">✦</span>
        </div>
        <h1 className="tp-hero__title">
          <span style={{ color: 'white' }}>Your Journey Through</span><br />
          <span style={{ color: '#c1272d' }}>Magical Morocco</span>
        </h1>
        <p className="tp-hero__subtitle">
          Let AI craft your perfect Moroccan adventure — from the blue streets of
          Chefchaouen to the golden dunes of the Sahara.Experience Morocco like never before
          in seconds.
        </p>

        <div className="tp-hero__actions">
          <a href="#ai" className="tp-hero__cta-primary">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 2a10 10 0 1 0 10 10" /><path d="M12 8v4l3 3" />
            </svg>
            Plan My Trip with AI
          </a>
          <a href="#destinations" className="tp-hero__cta-secondary">
            Explore Destinations
          </a>
        </div>
      </div>

      {/* Decorative card */}
      <div className="tp-hero__card">
        <img src="/morocco_hero.png" alt="Morocco" className="tp-hero__card-img" />
        <div className="tp-hero__card-info">
          <div className="tp-hero__card-title">Marrakech, Morocco</div>
          <div className="tp-hero__card-meta">
            <span>7 days · 6 nights</span>
            <span className="tp-hero__card-price">À partir de 8 990 MAD</span>
          </div>
          <div className="tp-hero__card-bar">
            <div className="tp-hero__card-bar-fill" />
          </div>
          <div className="tp-hero__card-bartext">
            <span>Booking Fast</span>
            <span>78% booked</span>
          </div>
        </div>
      </div>

      {/* Cities Marquee */}
      <div className="tp-hero__marquee-wrap">
        {/* Row 1 — scrolls left */}
        <div className="tp-hero__marquee tp-hero__marquee--left">
          <div className="tp-hero__marquee-track">
            {[...citiesRow1, ...citiesRow1].map((c, i) => (
              <span key={i} className="tp-hero__marquee-item">{c}</span>
            ))}
          </div>
        </div>
        {/* Row 2 — scrolls right */}
        <div className="tp-hero__marquee tp-hero__marquee--right">
          <div className="tp-hero__marquee-track tp-hero__marquee-track--rtl">
            {[...citiesRow2, ...citiesRow2].map((c, i) => (
              <span key={i} className="tp-hero__marquee-item">{c}</span>
            ))}
          </div>
        </div>
      </div>

      <div className="tp-hero__scroll">
        <div className="tp-hero__scroll-line" />
        <span>Scroll</span>
      </div>
    </section>
  );
}
