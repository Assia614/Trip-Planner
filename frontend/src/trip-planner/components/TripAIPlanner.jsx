import { useState } from 'react';
import './TripAIPlanner.css';
import TripResult from './TripResult';

export default function TripAIPlanner({ onSaveTrip }) {
  const [step, setStep] = useState(1);
  const [formData, setFormData] = useState({
    interestCity: 'Rabat, Morocco',
    departureCity: 'Casablanca, Morocco',
    people: '2 people',
    startDate: '2025-03-19',
    endDate: '2025-04-08',
    budgetLevel: 'Medium', // Low, Medium, High
    allocation: {
      transportation: 25,
      accommodation: 35,
      food: 20,
      activities: 20
    },
    transportPrefs: {
      flights: 'Select preference',
      trains: 'Select preference',
      cars: 'Select preference',
      publicTransit: 'Select preference'
    },
    routePreference: 'Balanced', // Fastest, Scenic, Balanced
    interests: [],
    pace: 'Moderate (3-4 activities per day)',
    restDays: 'No rest days',
    specialRequirements: ''
  });

  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);

  const handleStepChange = (newStep) => {
    setStep(newStep);
    // Scroll to the top of the form when changing steps so user isn't stuck at the bottom
    const element = document.getElementById('ai-planner');
    if (element) {
      window.scrollTo({
        top: element.getBoundingClientRect().top + window.scrollY - 100,
        behavior: 'smooth'
      });
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleInterestToggle = (interest) => {
    setFormData(prev => {
      const interests = prev.interests.includes(interest)
        ? prev.interests.filter(i => i !== interest)
        : [...prev.interests, interest];
      return { ...prev, interests };
    });
  };

  const handleAllocationChange = (name, value) => {
    setFormData(prev => ({
      ...prev,
      allocation: { ...prev.allocation, [name]: parseInt(value) }
    }));
  };

  const handleTransportPrefChange = (name, value) => {
    setFormData(prev => ({
      ...prev,
      transportPrefs: { ...prev.transportPrefs, [name]: value }
    }));
  };

  const handleGenerate = (e) => {
    e.preventDefault();
    setLoading(true);

    // Calculate number of days
    const start = new Date(formData.startDate);
    const end = new Date(formData.endDate);
    const timeDiff = end.getTime() - start.getTime();
    let numDays = Math.ceil(timeDiff / (1000 * 3600 * 24)) + 1;
    if (numDays < 1 || isNaN(numDays)) numDays = 1;

    // City-specific activities dictionary
    const cityActivities = {
      'marrakech': ['Explore Jamaa El Fna square', 'Visit Jardin Majorelle', 'Walk through the vibrant souks', 'Discover Bahia Palace', 'Relax in a traditional Hammam'],
      'fes': ['Wander the ancient Medina (Fes el Bali)', 'Visit the Chouara Tannery', 'Explore Bou Inania Madrasa', 'Discover the Royal Palace gates', 'Enjoy panoramic views from Borj Nord'],
      'casablanca': ['Visit the magnificent Hassan II Mosque', 'Walk along the Corniche', 'Explore the Habous Quarter', 'Visit Mohammed V Square', 'Shop at Morocco Mall'],
      'rabat': ['Visit the Hassan Tower and Mausoleum', 'Explore the Kasbah of the Udayas', 'Wander through the Chellah necropolis', 'Walk along the Bouregreg River', 'Discover the modern Art Museum'],
      'tanger': ['Visit the Caves of Hercules', 'Explore the Kasbah museum', 'Walk through the Grand Socco', 'Enjoy views at Cap Spartel', 'Relax at Cafe Hafa'],
      'agadir': ['Relax on the sandy beaches', 'Visit the Kasbah of Agadir Oufella', 'Explore Souk El Had', 'Walk the Marina', 'Enjoy water sports and surfing'],
      'chefchaouen': ['Wander the blue-washed streets', 'Visit the Kasbah museum', 'Hike to the Spanish Mosque', 'Relax at Ras El Maa waterfall', 'Shop for local woven goods']
    };

    const searchCity = formData.interestCity.toLowerCase();
    const cityKey = Object.keys(cityActivities).find(k => searchCity.includes(k));
    
    const activitiesPool = cityKey 
      ? cityActivities[cityKey] 
      : ['Visit the historic medina', 'Explore local markets', 'Visit main cultural monuments', 'Enjoy traditional Moroccan tea', 'Take a guided city tour'];

    const generatedDays = Array.from({ length: numDays }, (_, i) => {
      const dayNum = i + 1;
      
      // Get 2 unique activities for this day (wrapping around if needed)
      const act1 = activitiesPool[(i * 2) % activitiesPool.length];
      const act2 = activitiesPool[(i * 2 + 1) % activitiesPool.length];

      if (dayNum === 1) {
        return {
          day: 1, title: 'Arrival & Discovery', activities: [
            { time: '14:00', description: 'Check-in to accommodation and refresh', cost: 0, type: 'hotel' },
            { time: '15:30', description: act1, cost: 50, type: 'activity' },
            { time: '19:00', description: 'Welcome Dinner with local specialties', cost: 250, type: 'food' }
          ]
        };
      } else if (dayNum === numDays && numDays > 1) {
        return {
          day: dayNum, title: 'Departure Day', activities: [
            { time: '09:00', description: 'Final breakfast and souvenir shopping', cost: 100, type: 'activity' },
            { time: '12:00', description: 'Check-out and transfer to airport/station', cost: 150, type: 'transport' }
          ]
        };
      } else {
        return {
          day: dayNum, title: `Immersed in ${formData.interestCity}`, activities: [
            { time: '09:00', description: act1, cost: 150, type: 'activity' },
            { time: '13:00', description: 'Lunch at a recommended local restaurant', cost: 150, type: 'food' },
            { time: '15:00', description: act2, cost: 100, type: 'activity' },
            { time: '20:00', description: 'Evening stroll and dinner', cost: 200, type: 'food' }
          ]
        };
      }
    });

    // Simulation of API call
    setTimeout(() => {
      setResult({
        id: Date.now().toString(),
        title: `Your Custom Trip to ${formData.interestCity}`,
        summary: `A perfectly balanced journey of ${numDays} days for ${formData.people}, starting from ${formData.departureCity}. Pace: ${formData.pace}.`,
        days: generatedDays,
        interests: formData.interests
      });
      setLoading(false);
    }, 2000);
  };

  const totalAllocation = Object.values(formData.allocation).reduce((a, b) => a + b, 0);

  if (result) {
    return <TripResult data={result} onReset={() => { setResult(null); setStep(1); }} onSave={onSaveTrip} />;
  }

  return (
    <section className="tp-planner" id="ai-planner">
      <div className="tp-planner__inner">
        <form className="tp-planner__form" onSubmit={handleGenerate}>
          <div className="tp-planner__steps">
            <div className={`tp-planner__step-indicator ${step >= 1 ? 'active' : ''}`}>1</div>
            <div className={`tp-planner__step-indicator ${step >= 2 ? 'active' : ''}`}>2</div>
            <div className={`tp-planner__step-indicator ${step >= 3 ? 'active' : ''}`}>3</div>
            <div className={`tp-planner__step-indicator ${step >= 4 ? 'active' : ''}`}>4</div>
          </div>

          <div className="tp-planner__step-content">
            {step === 1 && (
              <div className="tp-planner__section">
                <h3 className="tp-planner__section-title">Where and When?</h3>
                <div className="tp-planner__field">
                  <label>Which Moroccan city interests you?</label>
                  <input name="interestCity" value={formData.interestCity} onChange={handleInputChange} placeholder="e.g. Rabat, Morocco" />
                </div>
                <div className="tp-planner__field">
                  <label>Departure City</label>
                  <input name="departureCity" value={formData.departureCity} onChange={handleInputChange} placeholder="e.g. Casablanca, Morocco" />
                </div>
                <div className="tp-planner__field">
                  <label>Number of people</label>
                  <select name="people" value={formData.people} onChange={handleInputChange}>
                    <option>1 person</option>
                    <option>2 people</option>
                    <option>3 people</option>
                    <option>4+ people</option>
                  </select>
                </div>
                <div className="tp-planner__field">
                  <label>Travel dates</label>
                  <div className="tp-planner__date-row">
                    <input type="date" name="startDate" value={formData.startDate} onChange={handleInputChange} />
                    <span>to</span>
                    <input type="date" name="endDate" value={formData.endDate} onChange={handleInputChange} />
                  </div>
                </div>
                <div className="tp-planner__actions">
                  <button type="button" className="tp-planner__btn-next" onClick={() => handleStepChange(2)}>Next: Budget Planning</button>
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="tp-planner__section">
                <h3 className="tp-planner__section-title">What is Your Budget?</h3>
                <p className="tp-planner__section-subtitle">The budget is exclusively allocated for activities and dining purposes.</p>
                
                <div className="tp-planner__budget-cards">
                  {[
                    { level: 'Low', range: '0 - 1000 MAD', icon: '$' },
                    { level: 'Medium', range: '1000 - 2500 MAD', icon: '$$' },
                    { level: 'High', range: '2500+ MAD', icon: '$$$' }
                  ].map(b => (
                    <div 
                      key={b.level}
                      className={`tp-planner__budget-card ${formData.budgetLevel === b.level ? 'active' : ''}`}
                      onClick={() => setFormData(prev => ({ ...prev, budgetLevel: b.level }))}
                    >
                      <div className="tp-planner__budget-icon">{b.icon}</div>
                      <div className="tp-planner__budget-level">{b.level}</div>
                      <div className="tp-planner__budget-range">{b.range}</div>
                    </div>
                  ))}
                </div>

                <div className="tp-planner__allocation">
                  <h4 className="tp-planner__sub-title">How would you like to allocate your budget?</h4>
                  <p className="tp-planner__sub-desc">Adjust the sliders to set your spending priorities</p>
                  
                  {[
                    { id: 'transportation', label: 'Transportation', desc: 'Local travel, transfers, car rentals' },
                    { id: 'accommodation', label: 'Accommodation', desc: 'Hotels, riads, desert camps' },
                    { id: 'food', label: 'Food & Dining', desc: 'Restaurants, cafes, local cuisine' },
                    { id: 'activities', label: 'Activities', desc: 'Tours, experiences, entrance fees' }
                  ].map(item => (
                    <div key={item.id} className="tp-planner__slider-group">
                      <div className="tp-planner__slider-info">
                        <div className="tp-planner__slider-label">
                          <strong>{item.label}</strong>
                          <span>{item.desc}</span>
                        </div>
                        <div className="tp-planner__slider-value">{formData.allocation[item.id]}%</div>
                      </div>
                      <input 
                        type="range" 
                        min="0" max="100" 
                        value={formData.allocation[item.id]} 
                        onChange={(e) => handleAllocationChange(item.id, e.target.value)}
                      />
                    </div>
                  ))}
                  <div className={`tp-planner__total-allocation ${totalAllocation !== 100 ? 'error' : ''}`}>
                    Total Allocation: {totalAllocation}% {totalAllocation !== 100 && '(Must equal 100%)'}
                  </div>
                </div>

                <div className="tp-planner__actions">
                  <button type="button" className="tp-planner__btn-prev" onClick={() => handleStepChange(1)}>Back</button>
                  <button type="button" className="tp-planner__btn-next" onClick={() => handleStepChange(3)}>Next: Transportation</button>
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="tp-planner__section">
                <h3 className="tp-planner__section-title">Transportation Preferences</h3>
                <p className="tp-planner__section-subtitle">Choose how you'd like to travel around Morocco</p>

                <div className="tp-planner__transport-grid">
                  {[
                    { id: 'flights', label: 'Flights', icon: '✈' },
                    { id: 'trains', label: 'Trains', icon: '🚆' },
                    { id: 'cars', label: 'Cars', icon: '🚗' },
                    { id: 'publicTransit', label: 'Public Transit', icon: '🚌' }
                  ].map(t => (
                    <div key={t.id} className="tp-planner__transport-card">
                      <div className="tp-planner__transport-icon">{t.icon} {t.label}</div>
                      <select 
                        value={formData.transportPrefs[t.id]} 
                        onChange={(e) => handleTransportPrefChange(t.id, e.target.value)}
                      >
                        <option>Select preference</option>
                        <option>Economy</option>
                        <option>Premium</option>
                        <option>Not needed</option>
                      </select>
                    </div>
                  ))}
                </div>

                <div className="tp-planner__route-prefs">
                  <h4>Route Preference</h4>
                  <div className="tp-planner__radio-group">
                    {['Fastest Route', 'Scenic Route', 'Balanced (Time & Scenery)'].map(r => (
                      <label key={r} className="tp-planner__radio">
                        <input 
                          type="radio" 
                          name="routePreference" 
                          value={r} 
                          checked={formData.routePreference === r} 
                          onChange={handleInputChange} 
                        />
                        <span>{r}</span>
                      </label>
                    ))}
                  </div>
                </div>

                <div className="tp-planner__actions">
                  <button type="button" className="tp-planner__btn-prev" onClick={() => handleStepChange(2)}>Back</button>
                  <button type="button" className="tp-planner__btn-next" onClick={() => handleStepChange(4)}>Next: Activity Preferences</button>
                </div>
              </div>
            )}

            {step === 4 && (
              <div className="tp-planner__section">
                <h3 className="tp-planner__section-title">Activity Preferences</h3>
                <p className="tp-planner__section-subtitle">Customize your Moroccan experience</p>

                <div className="tp-planner__activities-step">
                  <div className="tp-planner__interests-grid">
                    <h4>Your Interests</h4>
                    <div className="tp-planner__checkbox-grid">
                      {[
                        { id: 'cultural', label: 'Cultural & Historical', icon: '🏛' },
                        { id: 'outdoor', label: 'Outdoor & Adventure', icon: '🧗' },
                        { id: 'food', label: 'Food & Cuisine', icon: '🍲' },
                        { id: 'wellness', label: 'Wellness & Relaxation', icon: '🧘' }
                      ].map(interest => (
                        <label key={interest.id} className={`tp-planner__checkbox-card ${formData.interests.includes(interest.label) ? 'active' : ''}`}>
                          <input 
                            type="checkbox" 
                            checked={formData.interests.includes(interest.label)} 
                            onChange={() => handleInterestToggle(interest.label)} 
                          />
                          <span className="tp-planner__checkbox-icon">{interest.icon}</span>
                          <span className="tp-planner__checkbox-label">{interest.label}</span>
                        </label>
                      ))}
                    </div>
                  </div>

                  <div className="tp-planner__pace-section">
                    <h4>Pace of Travel</h4>
                    <div className="tp-planner__pace-grid">
                      {[
                        { id: 'relaxed', label: 'Relaxed (2-3 activities per day)', icon: '☁' },
                        { id: 'moderate', label: 'Moderate (3-4 activities per day)', icon: '🕒' },
                        { id: 'intensive', label: 'Intensive (5+ activities per day)', icon: '⚡' }
                      ].map(p => (
                        <label key={p.id} className={`tp-planner__pace-card ${formData.pace === p.label ? 'active' : ''}`}>
                          <input 
                            type="radio" 
                            name="pace" 
                            value={p.label} 
                            checked={formData.pace === p.label} 
                            onChange={handleInputChange} 
                          />
                          <span className="tp-planner__pace-icon">{p.icon}</span>
                          <span className="tp-planner__pace-label">{p.label}</span>
                        </label>
                      ))}
                    </div>
                  </div>

                  <div className="tp-planner__schedule-section">
                    <h4 className="tp-planner__sub-title">Schedule Elements</h4>
                    <div className="tp-planner__field">
                      <label>Rest Days</label>
                      <select name="restDays" value={formData.restDays} onChange={handleInputChange}>
                        <option>No rest days</option>
                        <option>Every 3 days</option>
                        <option>Every 5 days</option>
                      </select>
                    </div>
                    <div className="tp-planner__field">
                      <label>Special Requirements</label>
                      <textarea 
                        name="specialRequirements" 
                        value={formData.specialRequirements} 
                        onChange={handleInputChange} 
                        placeholder="Any specific events or appointments to consider?"
                      />
                    </div>
                  </div>
                </div>

                <div className="tp-planner__actions">
                  <button type="button" className="tp-planner__btn-prev" onClick={() => handleStepChange(3)}>Back</button>
                  <button type="submit" className="tp-planner__btn-submit tp-planner__btn-submit--final" disabled={loading}>
                    {loading ? 'Creating Your Journey...' : 'Create My Moroccan Journey'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </form>
      </div>
    </section>
  );
}

