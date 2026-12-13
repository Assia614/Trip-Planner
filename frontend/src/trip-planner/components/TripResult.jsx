import './TripResult.css';

export default function TripResult({ data, onReset, onSave }) {
  // data contains: title, summary, days (array), interests, etc.
  // We'll extract city from the title or just use a placeholder
  const cityMatch = data.title.match(/Trip to (.*)/);
  const city = cityMatch ? cityMatch[1] : 'Morocco';

  return (
    <div className="tp-result">
      <div className="tp-result__top-bar" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <button className="tp-result__back-btn" onClick={onReset}>
          &larr; Back to Planning
        </button>
        {onSave && (
          <button className="tp-result__save-btn" onClick={() => onSave(data)} style={{ background: 'var(--tp-gold)', color: 'white', border: 'none', padding: '8px 24px', borderRadius: '100px', fontWeight: 'bold', cursor: 'pointer', boxShadow: '0 4px 12px rgba(201,151,58,0.3)' }}>
            Save My Trip
          </button>
        )}
      </div>

      <div className="tp-result__hero">
        <h1 className="tp-result__hero-title">
          Discover the Magic of <br/>
          <span className="tp-result__hero-city">{city}</span>
        </h1>
        <p className="tp-result__hero-subtitle">
          Embark on a journey through time and culture in {city}, 
          where every moment becomes an unforgettable memory.
        </p>
      </div>

      <div className="tp-result__tabs-wrapper">
        <div className="tp-result__tabs">
          <button className="tp-result__tab active">
            <span className="tp-result__tab-icon">📅</span> Daily Plan
          </button>
          <button className="tp-result__tab">
            <span className="tp-result__tab-icon">🏨</span> Hotels
          </button>
          <button className="tp-result__tab">
            <span className="tp-result__tab-icon">✈️</span> Flights
          </button>
          <button className="tp-result__tab">
            <span className="tp-result__tab-icon">📍</span> Places
          </button>
        </div>
      </div>

      <div className="tp-result__timeline">
        {data.days.map((day, index) => (
          <div key={index} className="tp-result__day">
            <div className="tp-result__day-date-badge">
              <span className="tp-result__day-number">{day.day}</span>
            </div>
            <div className="tp-result__day-content">
              <div className="tp-result__day-header">
                <div className="tp-result__day-header-info">
                  <h3>Day {day.day}</h3>
                  <p>{day.title}</p>
                </div>
                <div className="tp-result__day-highlight">
                  ⭐ Today's Highlight
                </div>
              </div>

              <div className="tp-result__activities">
                {day.activities.map((act, i) => (
                  <div key={i} className="tp-result__activity">
                    <div className="tp-result__activity-timeline">
                      <div className="tp-result__activity-dot"></div>
                      {i !== day.activities.length - 1 && <div className="tp-result__activity-line"></div>}
                    </div>
                    <div className="tp-result__activity-card">
                      <h4 className="tp-result__activity-time">{act.time} - {act.description}</h4>
                      <div className="tp-result__activity-details">
                        <div className="tp-result__activity-detail">
                          <span className="tp-result__detail-icon">📍</span>
                          <div>
                            <span className="tp-result__detail-label">Location</span>
                            <span className="tp-result__detail-value">{city} Exploration</span>
                          </div>
                        </div>
                        <div className="tp-result__activity-detail">
                          <span className="tp-result__detail-icon">🚕</span>
                          <div>
                            <span className="tp-result__detail-label">Transport</span>
                            <span className="tp-result__detail-value">Walking / Taxi</span>
                          </div>
                        </div>
                        <div className="tp-result__activity-detail">
                          <span className="tp-result__detail-icon">💰</span>
                          <div>
                            <span className="tp-result__detail-label">Cost</span>
                            <span className="tp-result__detail-value">{act.cost === 0 ? 'Included' : `${act.cost} MAD`}</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
