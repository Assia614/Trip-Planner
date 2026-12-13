import './TripTestimonials.css';

const reviews = [
  {
    name: 'Sarah M.',
    country: '🇫🇷 France',
    avatar: 'SM',
    rating: 5,
    text: 'The AI itinerary was spot-on. It knew exactly what we wanted — riads, food tours, the Sahara. Best 10 days of my life!',
    trip: 'Classic Morocco, 10 days',
  },
  {
    name: 'Karim B.',
    country: '🇩🇿 Algeria',
    avatar: 'KB',
    rating: 5,
    text: "DiscoverMorocco suggested places I'd never heard of. Chefchaouen in spring was magical. Will come back every year.",
    trip: 'Northern Morocco, 7 days',
  },
  {
    name: 'Emma T.',
    country: '🇬🇧 UK',
    avatar: 'ET',
    rating: 5,
    text: 'As a solo female traveler, I was nervous. The app found female-friendly guesthouses and safe routes. Felt totally confident.',
    trip: 'Solo Adventure, 14 days',
  },
  {
    name: 'James W.',
    country: '🇺🇸 USA',
    avatar: 'JW',
    rating: 5,
    text: 'Absolutely incredible! The recommendations for the souks in Marrakech saved us so much time and hassle. Highly recommend!',
    trip: 'Imperial Cities, 8 days',
  },
  {
    name: 'Léa C.',
    country: '🇨🇦 Canada',
    avatar: 'LC',
    rating: 4,
    text: 'Very intuitive app. We found the best local food in Fes thanks to the AI suggestions.',
    trip: 'Culinary Tour, 5 days',
  },
  {
    name: 'Ahmad R.',
    country: '🇦🇪 UAE',
    avatar: 'AR',
    rating: 5,
    text: 'The ease of planning our coastal road trip to Agadir and Essaouira was unmatched. Great service.',
    trip: 'Coastal Escape, 6 days',
  }
];

const doubledReviews = [...reviews, ...reviews];

export default function TripTestimonials() {
  return (
    <section className="tp-reviews">
      <div className="tp-reviews__inner">
        <div className="tp-reviews__header">
          <span className="tp-reviews__eyebrow">✦ Traveler Stories</span>
          <h2 className="tp-reviews__title">Loved by Thousands</h2>
          <p className="tp-reviews__sub">Real trips, real experiences, real magic</p>
        </div>

        <div className="tp-reviews__marquee-wrap">
          <div className="tp-reviews__marquee">
            {doubledReviews.map((r, i) => (
              <div key={i} className="tp-review-card">
                <div className="tp-review-card__stars">
                  {'★'.repeat(r.rating)}
                </div>
                <p className="tp-review-card__text">"{r.text}"</p>
                <div className="tp-review-card__footer">
                  <div className="tp-review-card__avatar">{r.avatar}</div>
                  <div>
                    <div className="tp-review-card__name">{r.name}</div>
                    <div className="tp-review-card__meta">
                      {r.country} · {r.trip}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="tp-reviews__trust">
          {[
            { num: '50K+', label: 'Travelers' },
            { num: '4.9', label: 'App Rating' },
            { num: '98%', label: 'Satisfaction' },
            { num: '120+', label: 'Destinations' },
          ].map(t => (
            <div key={t.label} className="tp-reviews__trust-item">
              <span className="tp-reviews__trust-num">{t.num}</span>
              <span className="tp-reviews__trust-label">{t.label}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
