import './TripFeatures.css';

export default function TripFeatures() {
  const features = [
    {
      title: "Optimal Route Planning",
      desc: "Our AI algorithms analyze your preferences to craft the most efficient route, saving you time and effort.",
      icon: (
        <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.2">
          <path d="M3 6l6-3 6 3 6-3v12l-6 3-6-3-6 3V6z" />
          <line x1="9" y1="3" x2="9" y2="21" />
          <line x1="15" y1="3" x2="15" y2="21" />
          <path d="M12 9a2 2 0 100-4 2 2 0 000 4z" stroke="currentColor" fill="#fff" />
          <path d="M12 9v4" />
        </svg>
      )
    },
    {
      title: "Personalize Your Adventure",
      desc: "Shape your journey by freely adding, editing, or deleting activities from your itinerary, You have full control.",
      icon: (
        <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.2">
          <rect x="4" y="4" width="16" height="16" rx="2" />
          <circle cx="9" cy="9" r="2" />
          <path d="M20 14l-5-5L4 20" />
        </svg>
      )
    },
    {
      title: "Local Cuisine Recommendations",
      desc: "Discover local cuisines and hidden gems recommended by our AI, tailored to your taste buds.",
      icon: (
        <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.2">
          <path d="M18 8h1a4 4 0 010 8h-1" />
          <path d="M2 8h16v9a4 4 0 01-4 4H6a4 4 0 01-4-4V8z" />
          <line x1="6" y1="1" x2="6" y2="4" />
          <line x1="10" y1="1" x2="10" y2="4" />
          <line x1="14" y1="1" x2="14" y2="4" />
        </svg>
      )
    }
  ];

  return (
    <section className="tp-features">
      <div className="tp-features__inner">
        <div className="tp-features__header">
          <span className="tp-features__eyebrow">Trip Planner AI</span>
          <h2 className="tp-features__title">The only tool you'll ever need!</h2>
          <p className="tp-features__subtitle">
            Say goodbye to the stress of planning and hello to personalized<br />
            recommendations, efficient itineraries, and seamless dining experiences.
          </p>
        </div>

        <div className="tp-features__grid">
          {features.map((f, i) => (
            <div key={i} className="tp-features__card">
              <div className="tp-features__icon">{f.icon}</div>
              <h3 className="tp-features__card-title">{f.title}</h3>
              <p className="tp-features__card-desc">{f.desc}</p>
              <a href="#" className="tp-features__link">Learn more &rarr;</a>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
