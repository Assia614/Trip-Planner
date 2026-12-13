import { useState } from 'react';
import TripResult from './TripResult';

export default function TripSavedItineraries({ savedTrips }) {
  const [activeTrip, setActiveTrip] = useState(null);

  if (activeTrip) {
    // Render the trip result, but hide the "Save My Trip" button by not passing onSave
    return <TripResult data={activeTrip} onReset={() => setActiveTrip(null)} />;
  }

  if (!savedTrips || savedTrips.length === 0) {
    return (
      <div style={{ textAlign: 'center', padding: '60px 20px', background: 'var(--tp-white)', borderRadius: 'var(--tp-radius-lg)', border: '1px solid var(--tp-border)' }}>
        <div style={{ fontSize: '48px', marginBottom: '16px' }}>🗺️</div>
        <h3 style={{ color: 'var(--tp-navy)', marginBottom: '8px', fontFamily: 'Syne, sans-serif', fontSize: '24px' }}>No saved itineraries yet</h3>
        <p style={{ color: 'var(--tp-muted)' }}>Use the AI Trip Planner to create and save your first Moroccan adventure.</p>
      </div>
    );
  }

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '24px' }}>
      {savedTrips.map(trip => {
        const cityMatch = trip.title.match(/Trip to (.*)/);
        const city = cityMatch ? cityMatch[1] : 'Morocco';
        
        return (
          <div key={trip.id} style={{ background: 'var(--tp-white)', borderRadius: 'var(--tp-radius-md)', padding: '24px', border: '1px solid var(--tp-border)', boxShadow: 'var(--tp-shadow-sm)', display: 'flex', flexDirection: 'column' }}>
            <h4 style={{ color: 'var(--tp-navy)', fontFamily: 'Syne, sans-serif', fontSize: '20px', marginBottom: '8px' }}>{trip.title}</h4>
            <p style={{ color: 'var(--tp-muted)', fontSize: '14px', marginBottom: '16px', flex: 1 }}>{trip.summary}</p>
            
            <div style={{ display: 'flex', gap: '8px', marginBottom: '24px' }}>
              <span style={{ background: 'rgba(201,151,58,0.1)', color: 'var(--tp-gold)', padding: '4px 12px', borderRadius: '100px', fontSize: '12px', fontWeight: 'bold' }}>{trip.days.length} Days</span>
              <span style={{ background: 'rgba(14,24,41,0.05)', color: 'var(--tp-navy)', padding: '4px 12px', borderRadius: '100px', fontSize: '12px', fontWeight: 'bold' }}>{city}</span>
            </div>

            <button 
              onClick={() => setActiveTrip(trip)}
              style={{ width: '100%', padding: '12px', background: 'var(--tp-navy)', color: 'var(--tp-white)', border: 'none', borderRadius: 'var(--tp-radius-sm)', fontWeight: 'bold', cursor: 'pointer' }}
            >
              View Itinerary
            </button>
          </div>
        );
      })}
    </div>
  );
}
