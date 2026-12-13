import { useState } from 'react';
import './TripAuth.css';

export default function TripAuth({ onLogin, onClose }) {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [nom, setNom] = useState('');
  const [prenom, setPrenom] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const endpoint = isLogin
        ? 'http://localhost:8080/api/auth/login'
        : 'http://localhost:8080/api/auth/register';

      const body = isLogin
        ? { email, motDePasse: password }
        : { email, motDePasse: password, nom, prenom };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || 'Erreur de connexion');
      }

      const data = await res.json();
      localStorage.setItem('tp_token', data.token);
      localStorage.setItem('tp_email', data.email);
      onLogin(data.token, data.email);
      onClose();

    } catch (err) {
      setError(err.message || 'Erreur lors de la connexion.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="tp-auth-modal">
      <div className="tp-auth-modal__overlay" onClick={onClose}></div>
      <div className="tp-auth-modal__content">
        <button className="tp-auth-modal__close" onClick={onClose}>&times;</button>
        <div className="tp-auth__header">
          <span className="tp-auth__eyebrow">Welcome to MyMoroccoTrip</span>
          <h2 className="tp-auth__title">{isLogin ? 'Sign In' : 'Create Account'}</h2>
        </div>

        {error && <div className="tp-auth__error">{error}</div>}

        <form className="tp-auth__form" onSubmit={handleSubmit}>
          {!isLogin && (
            <>
              <div className="tp-auth__input-group">
                <label>Prénom</label>
                <input type="text" required value={prenom} onChange={e => setPrenom(e.target.value)} placeholder="Votre prénom" />
              </div>
              <div className="tp-auth__input-group">
                <label>Nom</label>
                <input type="text" required value={nom} onChange={e => setNom(e.target.value)} placeholder="Votre nom" />
              </div>
            </>
          )}
          <div className="tp-auth__input-group">
            <label>Email</label>
            <input type="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" />
          </div>
          <div className="tp-auth__input-group">
            <label>Mot de passe</label>
            <input type="password" required value={password} onChange={e => setPassword(e.target.value)} placeholder="••••••••" />
          </div>
          <button type="submit" className="tp-auth__submit" disabled={loading}>
            {loading ? 'Chargement...' : (isLogin ? 'Se connecter' : 'Créer un compte')}
          </button>
        </form>

        <div className="tp-auth__footer">
          {isLogin ? "Pas de compte ? " : "Déjà un compte ? "}
          <button type="button" className="tp-auth__toggle" onClick={() => setIsLogin(!isLogin)}>
            {isLogin ? "S'inscrire" : 'Se connecter'}
          </button>
        </div>
      </div>
    </div>
  );
}
