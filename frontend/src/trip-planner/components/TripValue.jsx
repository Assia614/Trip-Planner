import './TripValue.css';

export default function TripValue() {
  const values = [
    {
      title: 'Authenticity',
      desc: 'We connect you with real locals and authentic experiences, far from the tourist traps.',
      icon: '🏛️'
    },
    {
      title: 'Local Expertise',
      desc: 'Our team of Moroccan experts knows every hidden gem, from the Medina to the Sahara.',
      icon: '🗺️'
    },
    {
      title: 'Sustainability',
      desc: 'We partner with eco-friendly riads and support local artisan communities directly.',
      icon: '🌿'
    },
    {
      title: 'Personalized',
      desc: 'Your journey is crafted uniquely for you, ensuring a trip that matches your pace and style.',
      icon: '✨'
    }
  ];

  return (
    <section className="tp-value" id="values">
      <div className="tp-value__container">
        <div className="tp-value__header">
          <h2 className="tp-value__title">
            Why Travel <span className="tp-value__title-em">With Us</span>
          </h2>
          <p className="tp-value__desc">
            We believe in travel that enriches both the traveler and the destination. 
            Discover the core values that drive every itinerary we create.
          </p>
        </div>
        
        <div className="tp-value__grid">
          {values.map(v => (
            <div key={v.title} className="tp-value__card">
              <div className="tp-value__icon">{v.icon}</div>
              <h3 className="tp-value__card-title">{v.title}</h3>
              <p className="tp-value__card-desc">{v.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
