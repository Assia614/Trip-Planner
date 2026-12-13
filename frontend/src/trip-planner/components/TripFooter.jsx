import './TripFooter.css';

const cols = {
  Explore: ['Destinations', 'Itineraries', 'AI Planner', 'Blog', 'Travel Tips'],
  Company: ['About Us', 'Careers', 'Press Kit', 'Partnerships'],
  Support: ['Help Center', 'Contact', 'Privacy Policy', 'Terms of Service'],
};

export default function TripFooter() {
  return (
    <footer className="tp-footer">
      <div className="tp-footer__top">
        <div className="tp-footer__brand">
          <a href="#" className="tp-footer__logo">
            🇲🇦GHribe
          </a>
          <p className="tp-footer__tagline">
            Intelligent travel planning for Morocco and beyond. Powered by AI, driven by passion.
          </p>
          <div className="tp-footer__socials">
            {['P', 'Y', 'T', 'N'].map(s => (
              <a key={s} href="#" className="tp-footer__social">{s[0]}</a>
            ))}
          </div>
          <div className="tp-footer__newsletter">
            <input type="email" placeholder="Your email" className="tp-footer__email" />
            <button className="tp-footer__subscribe">Subscribe</button>
          </div>
        </div>

        {Object.entries(cols).map(([title, links]) => (
          <div key={title} className="tp-footer__col">
            <h4 className="tp-footer__col-title">{title}</h4>
            <ul>
              {links.map(l => (
                <li key={l}><a href="#" className="tp-footer__link">{l}</a></li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <div className="tp-footer__bottom">
        <span>© 2024 DiscoverMorocco. All rights reserved.</span>
        <div className="tp-footer__badges">
          <span className="tp-footer__badge">🔒 SSL Secured</span>
          <span className="tp-footer__badge">✦ AI Powered</span>
          <span className="tp-footer__badge">🌍 GDPR Compliant</span>
        </div>
      </div>
    </footer>
  );
}
