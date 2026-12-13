import './TripItinerary.css';

const days = [
  { day: 1, city: 'Casablanca', icon: '✈️', desc: 'Arrive, visit Hassan II Mosque, stroll the Corniche', img: '/morocco_hero.png' },
  { day: 2, city: 'Fes', icon: '🏛️', desc: 'Ancient medina, tanneries, Bou Inania Madrasa', img: '/chefchaouen.png' },
  { day: 3, city: 'Chefchaouen', icon: '💙', desc: 'Wander the blue alleys, Ras el-Maa waterfall', img: '/chefchaouen.png' },
  { day: 4, city: 'Sahara', icon: '🐪', desc: 'Camel trek to Erg Chebbi dunes, overnight camp', img: '/sahara.png' },
  { day: 5, city: 'Marrakech', icon: '🌹', desc: 'Jardin Majorelle, hammam, rooftop dinner', img: '/morocco_hero.png' },
];

export default function TripItinerary() {
  return (
    <section className="tp-itin" id="itineraries">
      <div className="tp-itin__inner">
        <div className="tp-itin__header">
          <span className="tp-itin__eyebrow">✦ Sample Route</span>
          <h2 className="tp-itin__title">Classic 5-Day Morocco Circuit</h2>
          <p className="tp-itin__sub">Our most-loved introductory itinerary — adaptable to your schedule</p>
        </div>

        <div className="tp-itin__timeline">
          {days.map((d, i) => (
            <div key={d.day} className="tp-itin__item">
              <div className="tp-itin__line-col">
                <div className="tp-itin__circle">
                  <span>{d.icon}</span>
                </div>
                {i < days.length - 1 && <div className="tp-itin__connector" />}
              </div>
              <div className="tp-itin__card">
                <div className="tp-itin__card-img-wrap">
                  <img src={d.img} alt={d.city} className="tp-itin__card-img" />
                </div>
                <div className="tp-itin__card-body">
                  <span className="tp-itin__day-badge">Day {d.day}</span>
                  <h3 className="tp-itin__city">
                    <a 
                      href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(d.city + ', Morocco')}`} 
                      target="_blank" 
                      rel="noopener noreferrer" 
                      style={{textDecoration: 'none', color: 'inherit'}}
                    >
                      {d.city}
                    </a>
                  </h3>
                  <p className="tp-itin__desc">{d.desc}</p>
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="tp-itin__cta">
          <a href="#ai" className="tp-itin__btn-primary">Customize This Route</a>
          <a href="#" className="tp-itin__btn-sec">Download PDF Guide</a>
        </div>
      </div>
    </section>
  );
}
