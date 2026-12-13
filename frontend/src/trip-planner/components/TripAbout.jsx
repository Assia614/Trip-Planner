import './TripAbout.css';

export default function TripAbout() {
  return (
    <section className="tp-about" id="about">
      <div className="tp-about__inner">
        <div className="tp-about__content">
          <span className="tp-about__eyebrow">✦ About Us</span>
          <h2 className="tp-about__title">Your Gateway to the Heart of Morocco</h2>
          <p className="tp-about__text">
            DiscoverMorocco was born from a deep passion for the rich culture, breathtaking landscapes, and warm hospitality of the Maghreb. Our mission is to transform how travelers experience Morocco by providing a seamless, intelligent, and deeply authentic journey.
          </p>
          <p className="tp-about__text">
            Whether you are wandering through the vibrant souks of Marrakech, gazing at the majestic Hassan II Mosque in Casablanca, hiking the stunning trails of Akchour, or relaxing on the beautiful beaches of Al Hoceima, we curate personalized experiences tailored to your dreams.
          </p>
          <div className="tp-about__stats">
            <div className="tp-about__stat">
              <span className="tp-about__stat-num">12+</span>
              <span className="tp-about__stat-label">Regions Covered</span>
            </div>
            <div className="tp-about__stat">
              <span className="tp-about__stat-num">50K+</span>
              <span className="tp-about__stat-label">Happy Travelers</span>
            </div>
            <div className="tp-about__stat">
              <span className="tp-about__stat-num">24/7</span>
              <span className="tp-about__stat-label">Local Support</span>
            </div>
          </div>
        </div>
        <div className="tp-about__image-grid">
          <img src="/about_1.jpg" alt="Moroccan Nature" className="tp-about__img tp-about__img--1" />
          <img src="/about_2.jpg" alt="Moroccan Coast" className="tp-about__img tp-about__img--2" />
        </div>
      </div>
    </section>
  );
}
