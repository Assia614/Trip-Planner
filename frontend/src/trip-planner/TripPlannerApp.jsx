/**
 * TripPlannerApp.jsx — v21 FINAL
 * Toutes les modifications incluses :
 * - Photos réelles dans Top Destinations
 * - Filtre Top Destinations corrigé (animKey)
 * - Clic destination → redirige vers IA Planner avec destination pré-remplie
 * - Navbar: lien " Destinations"
 * - Carte voyage: photo de la destination gagnante en background
 * - IA Planner: accepte destination présélectionnée
 */
import { useState, useEffect, useRef, useCallback, useMemo } from "react";

/* -- WEBSOCKET HOOK -------------------------------------------------------- */
// Real-time synchronization using STOMP over SockJS
// Usage: const ws = useTripWebSocket(tripId, token, handlers)
function useTripWebSocket(tripId, token, handlers) {
  const stompClientRef = useRef(null);
  const connectedRef = useRef(false);
  const reconnectTimerRef = useRef(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    if (!tripId || !token) return;

    const doConnect = async () => {
      try {
        // Load WebSocket libs if needed
        if (!window.SockJS || !window.Stomp) {
          await loadWebSocketLibs();
        }
        if (!mountedRef.current) return;

        const socket = new window.SockJS("http://localhost:8080/ws");
        const client = window.Stomp.over(socket);
        client.debug = null; // Silent

        client.connect(
          { Authorization: "Bearer " + token },
          () => {
            if (!mountedRef.current) { client.disconnect(); return; }
            connectedRef.current = true;
            stompClientRef.current = client;

            // ✅ Subscribe to ALL trip real-time topics
            const topics = [
              ["/topic/trip/" + tripId + "/messages",        (msg) => handlers.onMessage?.(JSON.parse(msg.body))],
              ["/topic/trip/" + tripId + "/votes",           (msg) => handlers.onVote?.(JSON.parse(msg.body))],
              ["/topic/trip/" + tripId + "/activities",      (msg) => handlers.onActivity?.(JSON.parse(msg.body))],
              ["/topic/trip/" + tripId + "/updates",         (msg) => handlers.onUpdate?.(JSON.parse(msg.body))],
              ["/topic/trip/" + tripId + "/destination-votes",(msg) => handlers.onDestVote?.(JSON.parse(msg.body))],
            ];
            topics.forEach(([topic, fn]) => {
              try { client.subscribe(topic, fn); } catch(e) {}
            });
          },
          (error) => {
            connectedRef.current = false;
            if (!mountedRef.current) return;
            // Auto-reconnect with exponential backoff
            reconnectTimerRef.current = setTimeout(doConnect, 4000);
          }
        );
      } catch (e) {
        if (!mountedRef.current) return;
        reconnectTimerRef.current = setTimeout(doConnect, 5000);
      }
    };

    doConnect();

    return () => {
      mountedRef.current = false;
      clearTimeout(reconnectTimerRef.current);
      if (stompClientRef.current && connectedRef.current) {
        try { stompClientRef.current.disconnect(); } catch(e) {}
      }
      connectedRef.current = false;
      stompClientRef.current = null;
    };
  }, [tripId, token]); // Reconnect only when trip or token changes

  return { isConnected: connectedRef.current };
}

async function loadWebSocketLibs() {
  if (window.SockJS && window.Stomp) return;
  
  await Promise.all([
    new Promise((res, rej) => {
      if (window.SockJS) { res(); return; }
      const s = document.createElement("script");
      s.src = "https://cdn.jsdelivr.net/npm/sockjs-client@1/dist/sockjs.min.js";
      s.onload = res; s.onerror = rej;
      document.head.appendChild(s);
    }),
    new Promise((res, rej) => {
      if (window.Stomp) { res(); return; }
      const s = document.createElement("script");
      s.src = "https://cdn.jsdelivr.net/npm/stompjs@2.3.3/lib/stomp.min.js";
      s.onload = res; s.onerror = rej;
      document.head.appendChild(s);
    })
  ]);
}


/* -- USER WEBSOCKET HOOK ---------------------------------------------------- */
// Personal channel: /topic/user/{sanitizedEmail}/events
// Receives cross-trip events (invitations received, invite responses, trip deleted)
// so the dashboard / notifications refresh live without any manual reload.
function sanitizeEmail(email){ return (email||"unknown").replace(/[^a-zA-Z0-9]/g,"_"); }

function useUserWebSocket(email, token, onEvent) {
  const clientRef = useRef(null);
  const connectedRef = useRef(false);
  const reconnectRef = useRef(null);
  const mountedRef = useRef(true);
  const cbRef = useRef(onEvent);
  useEffect(()=>{ cbRef.current = onEvent; },[onEvent]);

  useEffect(() => {
    mountedRef.current = true;
    if (!email || !token) return;

    const doConnect = async () => {
      try {
        if (!window.SockJS || !window.Stomp) await loadWebSocketLibs();
        if (!mountedRef.current) return;
        const socket = new window.SockJS("http://localhost:8080/ws");
        const client = window.Stomp.over(socket);
        client.debug = null;
        client.connect(
          { Authorization: "Bearer " + token },
          () => {
            if (!mountedRef.current) { client.disconnect(); return; }
            connectedRef.current = true;
            clientRef.current = client;
            try {
              client.subscribe("/topic/user/" + sanitizeEmail(email) + "/events",
                (msg) => { try { cbRef.current?.(JSON.parse(msg.body)); } catch(e){} });
            } catch(e) {}
          },
          () => {
            connectedRef.current = false;
            if (!mountedRef.current) return;
            reconnectRef.current = setTimeout(doConnect, 4000);
          }
        );
      } catch (e) {
        if (!mountedRef.current) return;
        reconnectRef.current = setTimeout(doConnect, 5000);
      }
    };
    doConnect();

    return () => {
      mountedRef.current = false;
      clearTimeout(reconnectRef.current);
      if (clientRef.current && connectedRef.current) {
        try { clientRef.current.disconnect(); } catch(e) {}
      }
      connectedRef.current = false;
      clientRef.current = null;
    };
  }, [email, token]);
}


const API_BASE = "http://localhost:8080";

// ✅ IMPROVED: Standardized API layer with better error handling and performance
const api = {
  headers: (token) => ({ "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) }),
  
  async request(method, path, body, token) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000); // 15s timeout
    try {
      const res = await fetch(`${API_BASE}${path}`, { 
        method, 
        headers: this.headers(token), 
        body: body ? JSON.stringify(body) : undefined,
        signal: controller.signal
      });
      clearTimeout(timeout);
      if (!res.ok) { 
        const err = await res.json().catch(() => ({ message: res.statusText })); 
        throw new Error(err.message || `Erreur HTTP ${res.status}`); 
      }
      if (res.status === 204) return null;
      return res.json();
    } catch (e) {
      clearTimeout(timeout);
      if (e.name === "AbortError") throw new Error("Délai dépassé — vérifiez votre connexion");
      if (e.name === "TypeError" && e.message.includes("fetch")) throw new Error("Backend hors ligne — démarrez Spring Boot sur le port 8080");
      throw e;
    }
  },
  get: (p, t) => api.request("GET", p, null, t),
  post: (p, b, t) => api.request("POST", p, b, t),
  put: (p, b, t) => api.request("PUT", p, b, t),
  delete: (p, t) => api.request("DELETE", p, null, t),
  
  // ✅ Parallel requests helper
  parallel: (requests) => Promise.all(requests),
};

/* -- DESTINATION PHOTOS MAP ------------------------------------------------ */
// Maps destination names to local photo paths
const DEST_PHOTOS = {
  "marrakech":     "/morocco_hero.png",
  "marrakech":     "/marrakech.png",
  "chefchaouen":   "/chefchaouen.png",
  "sahara":        "/sahara.png",
  "merzouga":      "/merzouga.jpg",
  "akchour":       "/Akchour.png",
  "fes":           "/fes.png",
  "fès":           "/fes.png",
  "agadir":        "/agadir.jpg",
  "ait benhaddou": "/ait-benhaddou.jpg",
  "aït benhaddou": "/ait-benhaddou.jpg",
  "casablanca":    "/casablanca.jpg",
  "el jadida":     "/el-jadida.jpg",
  "essaouira":     "/essaouira.jpg",
  "ouarzazate":    "/ouarzazate.jpg",
  "rabat":         "/rabat.jpg",
  "tanger":        "/tanger.jpg",
};

function getDestPhoto(destName) {
  if (!destName) return null;
  const key = Object.keys(DEST_PHOTOS).find(k => destName.toLowerCase().includes(k));
  return key ? DEST_PHOTOS[key] : null;
}


/* -- CSS ------------------------------------------------------------------- */
const css = `
@import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@300;400;500;600;700;800&family=Syne:wght@700;800;900&display=swap');

.tp2 {
  --gold:       #c9973a;
  --gold-l:     #e8b96a;
  --gold-pale:  rgba(201,151,58,0.10);
  --gold-pale2: rgba(201,151,58,0.06);
  --sand:       #f5e6c8;
  --sand-pale:  #fdf8f0;
  --rust:       #b85c38;
  --teal:       #1b6b6b;
  --teal-l:     #2a9090;
  --navy:       #0e1829;
  --navy-mid:   #172035;
  --slate:      #2d3d55;
  --white:      #ffffff;
  --off:        #fafaf9;
  --text:       #0e1829;
  --muted:      #7a8699;
  --border:     rgba(201,151,58,.18);
  --border2:    rgba(14,24,41,.08);
  --success:    #16a34a;
  --error:      #dc2626;
  --r-sm:  10px; --r-md: 18px; --r-lg: 26px; --r-xl: 40px;
  --sh-sm: 0 2px 12px rgba(14,24,41,.08);
  --sh-md: 0 8px 32px rgba(14,24,41,.14);
  --sh-lg: 0 20px 60px rgba(14,24,41,.22);
  --tr: .3s cubic-bezier(.4,0,.2,1);
  font-family: 'Plus Jakarta Sans', sans-serif;
  color: var(--text);
  background: var(--white);
  overflow-x: hidden;
}
.tp2-nav { position: fixed; top: 0; left: 0; right: 0; z-index: 200; height: 72px; padding: 0 2rem; transition: background var(--tr), box-shadow var(--tr); }
.tp2-nav--scrolled { background: rgba(255,255,255,.95); backdrop-filter: blur(16px); box-shadow: 0 2px 20px rgba(14,24,41,.08); }
.tp2-nav--auth { top: 16px; left: 50%; transform: translateX(-50%); width: calc(100% - 32px); max-width: 1000px; height: 64px; border-radius: 100px; background: rgba(255,255,255,.97); backdrop-filter: blur(20px); box-shadow: 0 4px 24px rgba(14,24,41,.10); border: 1px solid var(--border2); }
.tp2-nav__inner { max-width: 1300px; margin: 0 auto; height: 100%; display: flex; align-items: center; gap: 2rem; }
.tp2-nav--auth .tp2-nav__inner { padding: 0 24px; }
.tp2-nav__logo { font-family: 'Syne', sans-serif; font-size: 1.35rem; font-weight: 800; color: var(--white); letter-spacing: -0.4px; margin-right: auto; display: flex; align-items: center; gap: 8px; transition: color var(--tr); }
.tp2-nav--scrolled .tp2-nav__logo { color: var(--navy); }
.tp2-nav--auth .tp2-nav__logo { color: var(--navy); }
.tp2-nav__logo-flag { font-size: 1.5rem; }
.tp2-nav__links { display: flex; align-items: center; gap: 1.75rem; }
.tp2-nav__link { font-size: .875rem; font-weight: 500; color: rgba(255,255,255,.82); transition: color var(--tr); position: relative; background: none; border: none; cursor: pointer; font-family: inherit; }
.tp2-nav__link::after { content: ''; position: absolute; bottom: -4px; left: 0; right: 0; height: 2px; background: var(--gold); border-radius: 2px; transform: scaleX(0); transition: transform var(--tr); }
.tp2-nav__link:hover, .tp2-nav__link.active { color: var(--white); }
.tp2-nav__link.active::after, .tp2-nav__link:hover::after { transform: scaleX(1); }
.tp2-nav--scrolled .tp2-nav__link { color: var(--muted); }
.tp2-nav--scrolled .tp2-nav__link:hover, .tp2-nav--scrolled .tp2-nav__link.active { color: var(--navy); }
.tp2-nav--auth .tp2-nav__link { color: var(--muted); }
.tp2-nav--auth .tp2-nav__link:hover, .tp2-nav--auth .tp2-nav__link.active { color: var(--navy); }
.tp2-nav__actions { display: flex; align-items: center; gap: 1rem; }
.tp2-nav__signin { font-size: .875rem; font-weight: 600; color: rgba(255,255,255,.82); background: none; border: none; cursor: pointer; font-family: inherit; transition: color var(--tr); }
.tp2-nav__signin:hover { color: var(--white); }
.tp2-nav--scrolled .tp2-nav__signin { color: var(--muted); }
.tp2-nav--scrolled .tp2-nav__signin:hover { color: var(--navy); }
.tp2-nav--auth .tp2-nav__signin { color: var(--muted); }
.tp2-nav--auth .tp2-nav__signin:hover { color: var(--navy); }
.tp2-nav__cta { background: var(--gold); color: var(--navy); padding: .6rem 1.4rem; border-radius: 100px; font-size: .85rem; font-weight: 700; border: none; cursor: pointer; font-family: inherit; transition: background var(--tr), transform var(--tr), box-shadow var(--tr); box-shadow: 0 4px 16px rgba(201,151,58,.35); }
.tp2-nav__cta:hover { background: var(--gold-l); transform: translateY(-1px); box-shadow: 0 6px 20px rgba(201,151,58,.45); }
.tp2-nav__avatar { width: 38px; height: 38px; border-radius: 50%; background: var(--gold); color: var(--navy); display: flex; align-items: center; justify-content: center; font-weight: 800; font-size: 15px; box-shadow: 0 2px 8px rgba(201,151,58,.3); }
.tp2-nav__user { display: flex; align-items: center; gap: 10px; }
.tp2-nav__username { font-size: .875rem; font-weight: 600; color: var(--navy); }
.tp2-nav__notif-btn { position: relative; background: none; border: none; cursor: pointer; padding: 6px; display: flex; align-items: center; color: var(--muted); }
.tp2-nav__notif-badge { position: absolute; top: 2px; right: 2px; width: 16px; height: 16px; background: var(--error); color: white; border-radius: 50%; font-size: 9px; font-weight: 800; display: flex; align-items: center; justify-content: center; }
.tp2-nav__burger { display: none; flex-direction: column; gap: 5px; padding: 8px; background: none; border: none; cursor: pointer; }
.tp2-nav__burger span { display: block; width: 22px; height: 2px; background: var(--white); border-radius: 2px; transition: transform var(--tr), opacity var(--tr); }
.tp2-nav--scrolled .tp2-nav__burger span, .tp2-nav--auth .tp2-nav__burger span { background: var(--navy); }
.tp2-nav__burger--open span:nth-child(1) { transform: translateY(7px) rotate(45deg); }
.tp2-nav__burger--open span:nth-child(2) { opacity: 0; }
.tp2-nav__burger--open span:nth-child(3) { transform: translateY(-7px) rotate(-45deg); }
@keyframes tp2Pulse { 0%,100%{box-shadow:0 0 0 0 rgba(22,163,74,.4)} 50%{box-shadow:0 0 0 4px rgba(22,163,74,.0)} }
.tp2-notif-drop { position: absolute; top: 72px; right: 16px; width: 360px; background: white; border-radius: var(--r-md); box-shadow: var(--sh-lg); border: 1px solid var(--border2); z-index: 300; max-height: 460px; overflow-y: auto; }
.tp2-notif-drop__head { padding: 14px 16px; border-bottom: 1px solid var(--border2); display: flex; align-items: center; justify-content: space-between; }
.tp2-notif-drop__title { font-family: 'Syne', sans-serif; font-size: 15px; font-weight: 700; color: var(--navy); }
.tp2-notif-item { padding: 14px 16px; border-bottom: 1px solid var(--border2); cursor: pointer; transition: background var(--tr); }
.tp2-notif-item:hover { background: var(--off); }
.tp2-notif-item.unread { background: var(--gold-pale2); }
.tp2-notif-item__title { font-weight: 700; font-size: 13px; color: var(--navy); margin-bottom: 3px; }
.tp2-notif-item__msg { font-size: 12px; color: var(--muted); line-height: 1.5; }
.tp2-notif-item__time { font-size: 11px; color: var(--muted); margin-top: 4px; }
.tp2-auth-overlay { position: fixed; inset: 0; z-index: 1000; background: rgba(14,24,41,.6); backdrop-filter: blur(8px); display: flex; align-items: center; justify-content: center; padding: 20px; animation: tp2FadeIn .2s; }
.tp2-auth-box { background: white; border-radius: var(--r-lg); width: 100%; max-width: 480px; padding: 44px; box-shadow: var(--sh-lg); border: 1px solid var(--border); animation: tp2SlideUp .3s cubic-bezier(.16,1,.3,1); position: relative; }
.tp2-auth-close { position: absolute; top: 18px; right: 18px; background: none; border: none; font-size: 26px; color: var(--muted); cursor: pointer; line-height: 1; transition: color var(--tr); }
.tp2-auth-close:hover { color: var(--rust); }
.tp2-auth-eyebrow { display: inline-block; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 1.5px; color: var(--gold); margin-bottom: 10px; }
.tp2-auth-title { font-family: 'Syne', sans-serif; font-size: 26px; font-weight: 800; color: var(--navy); margin-bottom: 6px; }
.tp2-auth-sub { font-size: 14px; color: var(--muted); margin-bottom: 28px; line-height: 1.6; }
.tp2-auth-tabs { display: flex; background: var(--off); border-radius: 100px; padding: 4px; margin-bottom: 28px; }
.tp2-auth-tab { flex: 1; padding: 9px; text-align: center; border-radius: 100px; font-size: 14px; font-weight: 600; cursor: pointer; border: none; background: none; color: var(--muted); font-family: inherit; transition: all var(--tr); }
.tp2-auth-tab.active { background: white; color: var(--navy); box-shadow: var(--sh-sm); }
.tp2-form-row { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
.tp2-form-group { margin-bottom: 16px; }
.tp2-form-label { display: block; font-size: 13px; font-weight: 600; color: var(--navy); margin-bottom: 7px; }
.tp2-form-input { width: 100%; padding: 11px 15px; border: 1.5px solid var(--border2); border-radius: var(--r-sm); font-size: 14px; font-family: inherit; color: var(--navy); background: white; outline: none; transition: border-color var(--tr), box-shadow var(--tr); }
.tp2-form-input:focus { border-color: var(--gold); box-shadow: 0 0 0 3px var(--gold-pale); }
.tp2-form-textarea { resize: vertical; min-height: 80px; }
.tp2-form-select { appearance: none; }
.tp2-form-select-wrap { position: relative; }
.tp2-form-select-wrap::after { content: '▾'; position: absolute; right: 14px; top: 50%; transform: translateY(-50%); color: var(--muted); pointer-events: none; font-size: 12px; }
.tp2-btn-primary { width: 100%; padding: 13px; background: var(--navy); color: white; border: none; border-radius: var(--r-md); font-size: 15px; font-weight: 700; cursor: pointer; font-family: 'Syne', sans-serif; transition: all var(--tr); margin-top: 6px; }
.tp2-btn-primary:hover:not(:disabled) { background: var(--navy-mid); transform: translateY(-1px); box-shadow: var(--sh-md); }
.tp2-btn-primary:disabled { opacity: .6; cursor: not-allowed; }
.tp2-auth-footer { text-align: center; font-size: 13px; color: var(--muted); margin-top: 20px; }
.tp2-auth-toggle { color: var(--gold); font-weight: 700; background: none; border: none; cursor: pointer; font-family: inherit; font-size: 13px; }
.tp2-auth-err { background: rgba(220,38,38,.07); color: var(--error); border: 1px solid rgba(220,38,38,.2); border-radius: var(--r-sm); padding: 11px 14px; font-size: 13px; margin-bottom: 16px; }
.tp2-dash { padding: 120px 0 80px; background: var(--sand-pale); min-height: 100vh; }
.tp2-dash--auth { padding-top: 100px; }
.tp2-dash--embedded { padding-top: 60px !important; padding-bottom: 0; }
.tp2-dash__inner { max-width: 1200px; margin: 0 auto; padding: 0 24px; }
.tp2-dash__welcome { background: linear-gradient(135deg, rgba(14,24,41,.90), rgba(23,32,53,.82) 55%, rgba(23,90,90,.62)), url('/navy_voyage.png'); background-size: cover; background-position: center; border-radius: var(--r-lg); padding: 40px 48px; margin-bottom: 32px; position: relative; overflow: hidden; }
.tp2-dash__welcome::before { content: ''; position: absolute; right: -60px; top: -60px; width: 220px; height: 220px; border-radius: 50%; background: rgba(201,151,58,.12); }
.tp2-dash__welcome::after { content: '✦'; position: absolute; right: 48px; top: 50%; transform: translateY(-50%); font-size: 100px; color: rgba(201,151,58,.08); line-height: 1; }
.tp2-dash__welcome-eyebrow { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 1.5px; color: var(--gold); margin-bottom: 8px; }
.tp2-dash__welcome-title { font-family: 'Syne', sans-serif; font-size: 28px; font-weight: 800; color: white; margin-bottom: 8px; }
.tp2-dash__welcome-sub { font-size: 15px; color: rgba(255,255,255,.65); }
.tp2-dash__welcome-meta { display: flex; gap: 24px; margin-top: 20px; flex-wrap: wrap; }
.tp2-dash__welcome-stat { display: flex; flex-direction: column; gap: 2px; }
.tp2-dash__welcome-stat-val { font-family: 'Syne', sans-serif; font-size: 22px; font-weight: 800; color: white; }
.tp2-dash__welcome-stat-lbl { font-size: 11px; color: rgba(255,255,255,.45); text-transform: uppercase; letter-spacing: .08em; }
.tp2-tabs { display: flex; gap: 6px; background: white; border-radius: 100px; padding: 5px; margin-bottom: 28px; box-shadow: var(--sh-sm); width: fit-content; flex-wrap: wrap; }
.tp2-tab { padding: 9px 22px; border-radius: 100px; border: none; background: none; font-size: 13px; font-weight: 600; color: var(--muted); cursor: pointer; font-family: inherit; transition: all var(--tr); display: flex; align-items: center; gap: 7px; }
.tp2-tab.active { background: var(--navy); color: white; box-shadow: var(--sh-sm); }
.tp2-tab-badge { background: var(--gold-pale); color: var(--gold); border-radius: 100px; padding: 1px 8px; font-size: 11px; font-weight: 700; }
.tp2-tab.active .tp2-tab-badge { background: rgba(201,151,58,.25); color: var(--gold-l); }
.tp2-trips-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(310px, 1fr)); gap: 20px; }
.tp2-trip-card { background: white; border-radius: var(--r-md); border: 1px solid var(--border2); overflow: hidden; cursor: pointer; transition: all var(--tr); }
.tp2-trip-card:hover { box-shadow: var(--sh-md); transform: translateY(-3px); border-color: var(--border); }
.tp2-trip-card__img { height: 160px; background: linear-gradient(135deg, var(--navy) 0%, var(--teal) 100%); position: relative; overflow: hidden; }
.tp2-trip-card__img-inner { position: absolute; inset: 0; background-size: cover; background-position: center; transition: transform var(--tr); }
.tp2-trip-card:hover .tp2-trip-card__img-inner { transform: scale(1.05); }
.tp2-trip-card__img-overlay { position: absolute; inset: 0; background: linear-gradient(to top, rgba(14,24,41,.7) 0%, rgba(14,24,41,.15) 60%); }
.tp2-trip-card__dest { position: absolute; bottom: 14px; left: 16px; font-family: 'Syne', sans-serif; font-size: 20px; font-weight: 800; color: white; }
.tp2-trip-card__status-badge { position: absolute; top: 12px; right: 12px; padding: 4px 11px; border-radius: 100px; font-size: 11px; font-weight: 700; }
.badge-voting { background: rgba(201,151,58,.9); color: var(--navy); }
.badge-selected { background: rgba(22,163,74,.9); color: white; }
.badge-planning { background: rgba(255,255,255,.2); color: white; backdrop-filter: blur(6px); }
.tp2-trip-card__body { padding: 18px; }
.tp2-trip-card__title { font-weight: 700; font-size: 15px; color: var(--navy); margin-bottom: 10px; }
.tp2-trip-card__meta { display: flex; gap: 14px; flex-wrap: wrap; }
.tp2-trip-card__meta-item { font-size: 12px; color: var(--muted); display: flex; align-items: center; gap: 5px; }
.tp2-trip-card__footer { padding: 12px 18px; border-top: 1px solid var(--border2); display: flex; justify-content: space-between; align-items: center; }
.tp2-trip-card__link { font-size: 13px; font-weight: 700; color: var(--gold); display: flex; align-items: center; gap: 4px; }
.tp2-trip-card__organizer { font-size: 12px; color: var(--muted); }
.tp2-panel { background: white; border-radius: var(--r-md); border: 1px solid var(--border2); overflow: hidden; margin-bottom: 20px; }
.tp2-panel__head { padding: 18px 22px; border-bottom: 1px solid var(--border2); display: flex; align-items: center; justify-content: space-between; }
.tp2-panel__title { font-family: 'Syne', sans-serif; font-size: 16px; font-weight: 800; color: var(--navy); display: flex; align-items: center; gap: 8px; }
.tp2-panel__body { padding: 22px; }
.tp2-back { display: inline-flex; align-items: center; gap: 7px; font-size: 14px; font-weight: 600; color: var(--muted); background: none; border: none; cursor: pointer; margin-bottom: 24px; font-family: inherit; transition: color var(--tr); padding: 0; }
.tp2-back:hover { color: var(--navy); }
.tp2-detail-hero { background: linear-gradient(135deg, var(--navy) 0%, var(--navy-mid) 50%, var(--teal) 100%); border-radius: var(--r-lg); padding: 44px; color: white; margin-bottom: 28px; position: relative; overflow: hidden; }
.tp2-detail-hero::before { content: '✦'; position: absolute; right: 44px; top: 50%; transform: translateY(-50%); font-size: 160px; color: rgba(201,151,58,.07); }
.tp2-detail-hero__top { display: flex; justify-content: space-between; align-items: flex-start; flex-wrap: wrap; gap: 16px; }
.tp2-detail-hero__dest { font-family: 'Syne', sans-serif; font-size: 38px; font-weight: 900; margin-bottom: 6px; }
.tp2-detail-hero__title { font-size: 15px; color: rgba(255,255,255,.55); margin-bottom: 16px; }
.tp2-detail-hero__actions { display: flex; gap: 10px; flex-shrink: 0; position: relative; z-index: 2; }
.tp2-detail-hero__meta { display: flex; gap: 32px; flex-wrap: wrap; margin-top: 24px; }
.tp2-detail-hero__meta-item { display: flex; flex-direction: column; gap: 3px; }
.tp2-detail-hero__meta-lbl { font-size: 11px; color: rgba(255,255,255,.4); text-transform: uppercase; letter-spacing: .08em; }
.tp2-detail-hero__meta-val { font-size: 15px; font-weight: 700; color: white; }
.btn { padding: 9px 22px; border-radius: 100px; font-size: 13px; font-weight: 700; cursor: pointer; font-family: inherit; border: none; display: inline-flex; align-items: center; gap: 7px; transition: all var(--tr); }
.btn-gold { background: var(--gold); color: var(--navy); box-shadow: 0 4px 14px rgba(201,151,58,.3); }
.btn-gold:hover { background: var(--gold-l); transform: translateY(-1px); box-shadow: 0 6px 18px rgba(201,151,58,.4); }
.btn-navy { background: var(--navy); color: white; }
.btn-navy:hover { background: var(--navy-mid); transform: translateY(-1px); box-shadow: var(--sh-md); }
.btn-outline { background: transparent; color: rgba(255,255,255,.85); border: 1.5px solid rgba(255,255,255,.3); }
.btn-outline:hover { background: rgba(255,255,255,.08); border-color: rgba(255,255,255,.5); }
.btn-ghost { background: white; color: var(--navy); border: 1.5px solid var(--border2); }
.btn-ghost:hover { border-color: var(--gold); background: var(--gold-pale2); }
.btn-danger { background: var(--error); color: white; box-shadow: 0 4px 14px rgba(220,38,38,.25); }
.btn-danger:hover { background: #b91c1c; transform: translateY(-1px); }
.btn-sm { padding: 6px 16px; font-size: 12px; }
.btn:disabled { opacity: .5; cursor: not-allowed; transform: none !important; }
.btn-teal { background: var(--teal); color: white; }
.btn-teal:hover { background: var(--teal-l); transform: translateY(-1px); }
.tp2-alert { padding: 13px 16px; border-radius: var(--r-sm); font-size: 13px; margin-bottom: 16px; display: flex; align-items: flex-start; gap: 10px; line-height: 1.5; }
.tp2-alert-gold { background: var(--gold-pale2); border: 1px solid rgba(201,151,58,.2); color: var(--navy); }
.tp2-alert-err { background: rgba(220,38,38,.07); border: 1px solid rgba(220,38,38,.2); color: var(--error); }
.tp2-alert-green { background: rgba(22,163,74,.07); border: 1px solid rgba(22,163,74,.2); color: var(--success); }
.tp2-alert-warn { background: rgba(234,179,8,.08); border: 1px solid rgba(234,179,8,.25); color: #854d0e; }
.tp2-spinner { width: 18px; height: 18px; border: 2.5px solid rgba(14,24,41,.12); border-top-color: var(--gold); border-radius: 50%; animation: tp2Spin .7s linear infinite; display: inline-block; flex-shrink: 0; }
.tp2-loading { display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 60px; gap: 16px; color: var(--muted); font-size: 14px; }
.tp2-empty { text-align: center; padding: 60px 20px; }
.tp2-empty__icon { font-size: 52px; margin-bottom: 16px; }
.tp2-empty__title { font-family: 'Syne', sans-serif; font-size: 20px; font-weight: 800; color: var(--navy); margin-bottom: 8px; }
.tp2-empty__sub { font-size: 14px; color: var(--muted); margin-bottom: 24px; }
.tp2-act-item { padding: 16px; background: var(--off); border-radius: var(--r-sm); margin-bottom: 10px; display: flex; gap: 14px; align-items: flex-start; border: 1px solid var(--border2); transition: all var(--tr); }
.tp2-act-item:hover { border-color: var(--border); background: var(--gold-pale2); }
.tp2-act-dot { width: 10px; height: 10px; border-radius: 50%; background: var(--gold); margin-top: 5px; flex-shrink: 0; }
.tp2-act-info { flex: 1; }
.tp2-act-name { font-weight: 700; font-size: 14px; color: var(--navy); margin-bottom: 5px; }
.tp2-act-meta { font-size: 12px; color: var(--muted); display: flex; gap: 12px; flex-wrap: wrap; }
.tp2-act-actions { display: flex; gap: 6px; }
.tp2-participant { display: flex; align-items: center; gap: 14px; padding: 14px 0; border-bottom: 1px solid var(--border2); }
.tp2-participant:last-child { border-bottom: none; }
.tp2-participant__avatar { width: 40px; height: 40px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-weight: 800; font-size: 14px; color: white; flex-shrink: 0; }
.tp2-participant__info { flex: 1; }
.tp2-participant__name { font-weight: 700; font-size: 14px; color: var(--navy); }
.tp2-participant__email { font-size: 12px; color: var(--muted); }
.tp2-status { padding: 4px 12px; border-radius: 100px; font-size: 11px; font-weight: 700; }
.tp2-status-org { background: var(--gold-pale); color: var(--gold); }
.tp2-status-acc { background: rgba(22,163,74,.1); color: var(--success); }
.tp2-status-pen { background: rgba(201,151,58,.1); color: var(--gold); }
.tp2-status-ref { background: rgba(220,38,38,.1); color: var(--error); }
.tp2-chat { display: flex; flex-direction: column; height: 460px; }
.tp2-chat__msgs { flex: 1; overflow-y: auto; padding: 18px; display: flex; flex-direction: column; gap: 14px; }
.tp2-chat__msg { display: flex; gap: 10px; max-width: 80%; }
.tp2-chat__msg--own { flex-direction: row-reverse; align-self: flex-end; }
.tp2-chat__av { width: 32px; height: 32px; border-radius: 50%; background: linear-gradient(135deg, var(--teal), var(--navy)); display: flex; align-items: center; justify-content: center; font-size: 12px; font-weight: 800; color: white; flex-shrink: 0; }
.tp2-chat__msg--own .tp2-chat__av { background: linear-gradient(135deg, var(--gold), var(--rust)); }
.tp2-chat__bubble { background: var(--off); border-radius: 16px 16px 16px 4px; padding: 11px 15px; border: 1px solid var(--border2); }
.tp2-chat__msg--own .tp2-chat__bubble { background: var(--navy); border: none; border-radius: 16px 16px 4px 16px; }
.tp2-chat__sender { font-size: 11px; font-weight: 700; color: var(--muted); margin-bottom: 4px; }
.tp2-chat__msg--own .tp2-chat__sender { display: none; }
.tp2-chat__text { font-size: 14px; color: var(--text); line-height: 1.5; }
.tp2-chat__msg--own .tp2-chat__text { color: white; }
.tp2-chat__time { font-size: 10px; color: var(--muted); margin-top: 4px; }
.tp2-chat__msg--own .tp2-chat__time { text-align: right; color: rgba(255,255,255,.45); }
.tp2-chat__input-row { border-top: 1px solid var(--border2); padding: 14px 18px; display: flex; gap: 10px; }
.tp2-chat__input { flex: 1; padding: 10px 16px; border: 1.5px solid var(--border2); border-radius: 100px; font-size: 14px; font-family: inherit; outline: none; transition: border-color var(--tr); }
.tp2-chat__input:focus { border-color: var(--gold); }
.tp2-chat__send { padding: 10px 20px; background: var(--navy); color: white; border: none; border-radius: 100px; font-size: 14px; font-weight: 700; cursor: pointer; font-family: inherit; transition: all var(--tr); }
.tp2-chat__send:hover { background: var(--navy-mid); }
.tp2-budget-total { font-family: 'Syne', sans-serif; font-size: 38px; font-weight: 900; color: var(--navy); }
.tp2-budget-bar { height: 8px; background: var(--border2); border-radius: 4px; overflow: hidden; margin: 16px 0; }
.tp2-budget-bar__fill { height: 100%; background: linear-gradient(to right, var(--success), var(--gold)); border-radius: 4px; transition: width .6s; }
.tp2-budget-cats { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-top: 10px; }
.tp2-budget-cat { background: var(--off); border-radius: var(--r-sm); padding: 14px; border: 1px solid var(--border2); }
.tp2-budget-cat__icon { font-size: 20px; margin-bottom: 6px; }
.tp2-budget-cat__label { font-size: 11px; color: var(--muted); text-transform: uppercase; letter-spacing: .06em; }
.tp2-budget-cat__value { font-family: 'Syne', sans-serif; font-size: 20px; font-weight: 800; color: var(--navy); }
.tp2-dest-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); gap: 14px; }
.tp2-dest-card { background: white; border-radius: var(--r-md); border: 2px solid var(--border2); padding: 26px 16px; text-align: center; transition: all var(--tr); }
.tp2-dest-card.clickable { cursor: pointer; }
.tp2-dest-card.clickable:hover { border-color: var(--gold); transform: translateY(-3px); box-shadow: var(--sh-md); }
.tp2-dest-card.my-vote { border-color: var(--gold); background: var(--gold-pale2); }
.tp2-dest-card.winner { border-color: var(--success); background: rgba(22,163,74,.05); }
.tp2-dest-card__emoji { font-size: 36px; margin-bottom: 10px; }
.tp2-dest-card__name { font-family: 'Syne', sans-serif; font-weight: 800; font-size: 16px; color: var(--navy); margin-bottom: 8px; }
.tp2-dest-card__count { font-family: 'Syne', sans-serif; font-size: 30px; font-weight: 900; color: var(--gold); }
.tp2-dest-card__pct { font-size: 12px; color: var(--muted); }
.tp2-dest-card__bar { height: 5px; background: var(--border2); border-radius: 3px; overflow: hidden; margin-top: 10px; }
.tp2-dest-card__bar-fill { height: 100%; background: var(--gold); border-radius: 3px; transition: width .5s; }
.tp2-vote-winner { background: linear-gradient(135deg, rgba(22,163,74,.08), rgba(22,163,74,.03)); border: 1.5px solid rgba(22,163,74,.2); border-radius: var(--r-md); padding: 18px 22px; margin-bottom: 20px; display: flex; align-items: center; gap: 14px; }
.tp2-vote-summary { display: grid; grid-template-columns: repeat(3,1fr); gap: 12px; margin-top: 22px; }
.tp2-vote-stat { background: var(--off); border-radius: var(--r-sm); padding: 16px; text-align: center; border: 1px solid var(--border2); }
.tp2-vote-stat__num { font-family: 'Syne', sans-serif; font-size: 24px; font-weight: 900; color: var(--navy); }
.tp2-vote-stat__lbl { font-size: 11px; color: var(--muted); text-transform: uppercase; margin-top: 2px; }
.tp2-act-vote-row { background: var(--off); border-radius: var(--r-sm); padding: 16px 18px; display: flex; align-items: center; gap: 16px; margin-bottom: 10px; border: 1px solid var(--border2); transition: all var(--tr); }
.tp2-act-vote-row:hover { border-color: var(--border); }
.tp2-vote-pill { display: flex; align-items: center; gap: 5px; padding: 6px 14px; border-radius: 100px; font-size: 13px; font-weight: 700; border: 1.5px solid; cursor: pointer; transition: all var(--tr); background: transparent; font-family: inherit; }
.tp2-vote-pill--up { border-color: rgba(22,163,74,.3); color: var(--success); }
.tp2-vote-pill--up:hover, .tp2-vote-pill--up.active { background: var(--success); color: white; border-color: var(--success); }
.tp2-vote-pill--dn { border-color: rgba(220,38,38,.3); color: var(--error); }
.tp2-vote-pill--dn:hover, .tp2-vote-pill--dn.active { background: var(--error); color: white; border-color: var(--error); }
.tp2-vote-bar-wrap { width: 90px; flex-shrink: 0; }
.tp2-vote-bar { height: 5px; background: var(--border2); border-radius: 3px; overflow: hidden; display: flex; }
.tp2-vote-bar__pos { height: 100%; background: var(--success); transition: width .5s; }
.tp2-vote-bar__neg { height: 100%; background: var(--error); transition: width .5s; }
.tp2-vote-bar__total { font-size: 10px; color: var(--muted); text-align: center; margin-top: 3px; }
.tp2-weather-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(110px,1fr)); gap: 10px; }
.tp2-weather-day { background: white; border-radius: var(--r-sm); border: 1px solid var(--border2); padding: 14px 10px; text-align: center; transition: all var(--tr); }
.tp2-weather-day:hover { border-color: var(--border); box-shadow: var(--sh-sm); }
.tp2-weather-day__icon { font-size: 28px; margin-bottom: 6px; }
.tp2-weather-day__date { font-size: 11px; color: var(--muted); margin-bottom: 4px; }
.tp2-weather-day__temp { font-family: 'Syne', sans-serif; font-size: 14px; font-weight: 800; color: var(--navy); }
.tp2-weather-day__cond { font-size: 10px; color: var(--muted); margin-top: 2px; }
.tp2-weather-day__rain { font-size: 10px; color: #3b82f6; margin-top: 2px; }
.tp2-map { border-radius: var(--r-md); overflow: hidden; border: 1px solid var(--border2); }
.tp2-itin-day { background: white; border-radius: var(--r-md); border: 1px solid var(--border2); margin-bottom: 16px; overflow: hidden; }
.tp2-itin-day__head { padding: 16px 22px; background: var(--navy); color: white; display: flex; align-items: center; gap: 14px; }
.tp2-itin-day__num { width: 34px; height: 34px; background: var(--gold); border-radius: 50%; display: flex; align-items: center; justify-content: center; font-family: 'Syne', sans-serif; font-weight: 900; font-size: 14px; color: var(--navy); flex-shrink: 0; }
.tp2-itin-day__title { font-weight: 700; font-size: 15px; flex: 1; }
.tp2-itin-day__weather { font-size: 13px; opacity: .75; }
.tp2-itin-day__body { padding: 18px 22px; }
.tp2-itin-act { display: flex; gap: 14px; padding: 10px 0; border-bottom: 1px solid var(--border2); align-items: flex-start; }
.tp2-itin-act:last-child { border-bottom: none; }
.tp2-itin-act__time { font-size: 12px; font-weight: 800; color: var(--gold); min-width: 56px; }
.tp2-itin-act__name { font-weight: 700; font-size: 14px; color: var(--navy); }
.tp2-itin-act__meta { font-size: 12px; color: var(--muted); margin-top: 2px; }
.tp2-modal-overlay { position: fixed; inset: 0; background: rgba(14,24,41,.65); backdrop-filter: blur(8px); z-index: 500; display: flex; align-items: center; justify-content: center; padding: 20px; animation: tp2FadeIn .2s; }
.tp2-modal { background: white; border-radius: var(--r-lg); width: 100%; max-width: 540px; max-height: 90vh; overflow-y: auto; box-shadow: var(--sh-lg); animation: tp2SlideUp .28s cubic-bezier(.16,1,.3,1); border: 1px solid var(--border); }
.tp2-modal__head { padding: 28px 28px 0; display: flex; align-items: flex-start; justify-content: space-between; }
.tp2-modal__title { font-family: 'Syne', sans-serif; font-size: 22px; font-weight: 800; color: var(--navy); }
.tp2-modal__close { background: none; border: none; cursor: pointer; font-size: 22px; color: var(--muted); padding: 4px; line-height: 1; border-radius: 50%; transition: all var(--tr); }
.tp2-modal__close:hover { background: var(--off); color: var(--navy); }
.tp2-modal__body { padding: 24px 28px 32px; }
.tp2-invite-banner { background: linear-gradient(135deg, var(--gold-pale2), rgba(201,151,58,.03)); border: 1.5px solid var(--border); border-radius: var(--r-md); padding: 20px 24px; display: flex; align-items: center; justify-content: space-between; gap: 16px; margin-bottom: 24px; }
.tp2-invite-banner__text { font-weight: 700; font-size: 15px; color: var(--navy); }
.tp2-invite-banner__sub { font-size: 13px; color: var(--muted); margin-top: 3px; }
.tp2-invite-banner__btns { display: flex; gap: 8px; flex-shrink: 0; }
.tp2-ai-card { background: white; border-radius: var(--r-md); border: 1px solid var(--border2); margin-bottom: 16px; overflow: hidden; }
.tp2-ai-card__head { padding: 16px 22px; background: var(--navy); color: white; display: flex; align-items: center; gap: 12px; }
.tp2-ai-card__num { width: 32px; height: 32px; background: var(--gold); border-radius: 50%; display: flex; align-items: center; justify-content: center; font-family: 'Syne', sans-serif; font-weight: 900; font-size: 14px; color: var(--navy); flex-shrink: 0; }
.tp2-ai-card__title { font-weight: 700; font-size: 15px; }
.tp2-ai-card__body { padding: 18px 22px; }
.tp2-ai-act { display: flex; gap: 12px; padding: 10px 0; border-bottom: 1px solid var(--border2); align-items: flex-start; }
.tp2-ai-act:last-child { border-bottom: none; }
.tp2-ai-act__time { font-size: 12px; font-weight: 800; color: var(--gold); min-width: 60px; }
.tp2-ai-stats { display: grid; grid-template-columns: repeat(3,1fr); gap: 14px; margin-bottom: 28px; }
.tp2-ai-stat { background: white; border-radius: var(--r-md); border: 1px solid var(--border2); padding: 20px; text-align: center; }
.tp2-ai-stat__num { font-family: 'Syne', sans-serif; font-size: 26px; font-weight: 900; color: var(--navy); }
.tp2-ai-stat__lbl { font-size: 13px; color: var(--muted); margin-top: 4px; }
.tp2-interest-pill { padding: 7px 16px; border-radius: 100px; border: 1.5px solid; cursor: pointer; font-size: 13px; font-weight: 600; font-family: inherit; transition: all var(--tr); background: transparent; }
.tp2-interest-pill.active { background: var(--gold); border-color: var(--gold); color: var(--navy); }
.tp2-interest-pill:not(.active) { border-color: var(--border2); color: var(--muted); }
.tp2-interest-pill:not(.active):hover { border-color: var(--gold); color: var(--navy); }
.tp2-footer { background: var(--navy-mid); color: white; padding: 70px 0 0; }
.tp2-footer__inner { max-width: 1280px; margin: 0 auto; padding: 0 2rem; display: grid; grid-template-columns: 1.6fr 1fr 1fr 1fr; gap: 48px; margin-bottom: 56px; }
.tp2-footer__logo { font-family: 'Syne', sans-serif; font-size: 1.5rem; font-weight: 900; color: var(--gold); }
.tp2-footer__tagline { font-size: 14px; color: rgba(255,255,255,.5); line-height: 1.7; margin: 16px 0 24px; }
.tp2-footer__col-title { font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 1.5px; color: var(--gold); margin-bottom: 16px; }
.tp2-footer__link { font-size: 14px; color: rgba(255,255,255,.55); display: block; margin-bottom: 10px; transition: color var(--tr); }
.tp2-footer__link:hover { color: white; }
.tp2-footer__bottom { border-top: 1px solid rgba(255,255,255,.08); padding: 20px 2rem; display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 12px; max-width: 1280px; margin: 0 auto; }
.tp2-footer__copy { font-size: 13px; color: rgba(255,255,255,.35); }
.tp2-footer__badges { display: flex; gap: 12px; }
.tp2-footer__badge { font-size: 12px; color: rgba(255,255,255,.45); }
input[type=range] { accent-color: var(--gold); }
@keyframes tp2FadeIn { from { opacity: 0; } to { opacity: 1; } }
@keyframes tp2SlideUp { from { opacity: 0; transform: translateY(20px) scale(.97); } to { opacity: 1; transform: translateY(0) scale(1); } }
@keyframes tp2Spin { to { transform: rotate(360deg); } }
@media (max-width: 900px) {
  .tp2-nav__links { position: absolute; top: 72px; left: 0; right: 0; flex-direction: column; background: rgba(14,24,41,.97); backdrop-filter: blur(16px); padding: 2rem; gap: 1.25rem; transform: translateY(-110%); opacity: 0; pointer-events: none; transition: transform var(--tr), opacity var(--tr); }
  .tp2-nav__links--open { transform: translateY(0); opacity: 1; pointer-events: all; }
  .tp2-nav__burger { display: flex; }
  .tp2-nav__actions { display: none; }
  .tp2-footer__inner { grid-template-columns: 1fr 1fr; }
  .tp2-form-row { grid-template-columns: 1fr; }
  .tp2-detail-hero { padding: 28px 24px; }
  .tp2-detail-hero__dest { font-size: 28px; }
}
@media (max-width: 600px) {
  .tp2-trips-grid { grid-template-columns: 1fr; }
  .tp2-footer__inner { grid-template-columns: 1fr; gap: 32px; }
  .tp2-dash__welcome { padding: 28px 24px; }
  .tp2-ai-stats { grid-template-columns: 1fr 1fr; }
}
@media (max-width: 768px) {
  .tp2-about-grid { grid-template-columns: 1fr !important; }
  .tp2-about-mosaic { display: none !important; }
}
.tp2-reveal { opacity: 0; transform: translateY(40px); transition: opacity .7s cubic-bezier(.16,1,.3,1), transform .7s cubic-bezier(.16,1,.3,1); }
.tp2-reveal.visible { opacity: 1; transform: translateY(0); }
.tp2-reveal-delay-1 { transition-delay: .1s; }
.tp2-reveal-delay-2 { transition-delay: .2s; }
.tp2-reveal-delay-3 { transition-delay: .3s; }
.tp2-reveal-delay-4 { transition-delay: .4s; }
.tp2-reveal-delay-5 { transition-delay: .5s; }
.tp2-dest-filter-btn { padding: 8px 22px; border-radius: 100px; border: 1.5px solid var(--border2); background: white; color: var(--muted); font-size: 13px; font-weight: 600; cursor: pointer; font-family: inherit; transition: all .25s; }
.tp2-dest-filter-btn.active, .tp2-dest-filter-btn:hover { background: var(--navy); color: white; border-color: var(--navy); }
.tp2-testimonial-track { display: flex; gap: 24px; animation: testimonialsScroll 40s linear infinite; width: max-content; }
.tp2-testimonial-track:hover { animation-play-state: paused; }
@keyframes testimonialsScroll { from { transform: translateX(0); } to { transform: translateX(-50%); } }
.tp2-testimonial-card { width: 340px; flex-shrink: 0; background: white; border-radius: var(--r-md); border: 1px solid var(--border2); padding: 28px; box-shadow: var(--sh-sm); transition: box-shadow .3s, transform .3s; }
.tp2-testimonial-card:hover { box-shadow: var(--sh-md); transform: translateY(-3px); }
.tp2-why-card { background: white; border-radius: var(--r-lg); border: 1px solid var(--border2); padding: 36px 28px; text-align: center; transition: all .35s cubic-bezier(.16,1,.3,1); position: relative; overflow: hidden; }
.tp2-why-card::before { content: ''; position: absolute; inset: 0; background: linear-gradient(135deg, var(--gold-pale2), transparent); opacity: 0; transition: opacity .35s; }
.tp2-why-card:hover { transform: translateY(-8px); box-shadow: var(--sh-lg); border-color: var(--border); }
.tp2-why-card:hover::before { opacity: 1; }
.tp2-why-card__icon { width: 72px; height: 72px; border-radius: 50%; background: linear-gradient(135deg, var(--gold-pale), rgba(201,151,58,.05)); display: flex; align-items: center; justify-content: center; font-size: 32px; margin: 0 auto 20px; border: 2px solid var(--border); transition: transform .35s, background .35s; }
.tp2-why-card:hover .tp2-why-card__icon { transform: scale(1.1) rotate(-5deg); background: linear-gradient(135deg, var(--gold-pale), rgba(201,151,58,.15)); }
@keyframes marqueeRight { from{transform:translateX(-50%)} to{transform:translateX(0)} }
@media print {
  .tp2-nav, .tp2-back, .tp2-detail-hero__actions { display: none !important; }
  .tp2-dash { padding-top: 0; }
}
`;

/* -- HELPERS --------------------------------------------------------------- */
const fmtDate = (d) => d ? new Date(d).toLocaleDateString("fr-FR",{day:"numeric",month:"short",year:"numeric"}) : "-";
const fmtDateShort = (d) => d ? new Date(d).toLocaleDateString("fr-FR",{day:"numeric",month:"short"}) : "-";
const COLORS = ["#c9973a","#1b6b6b","#b85c38","#0e1829","#4f6e35","#7c4dab"];
const getColor = (s) => COLORS[(s?.charCodeAt(0)||0)%COLORS.length];
const initials = (n,p) => `${(n?.[0]||"").toUpperCase()}${(p?.[0]||"").toUpperCase()}`;

/* -- DESTINATION GRADIENTS (fallback when no photo) ------------------------ */
const DEST_BG = {
  "marrakech":"linear-gradient(135deg,#b85c38,#c9973a)",
  "fes":"linear-gradient(135deg,#1b6b6b,#0e1829)",
  "casablanca":"linear-gradient(135deg,#0e1829,#2d3d55)",
  "chefchaouen":"linear-gradient(135deg,#1a6b9e,#1b6b6b)",
  "agadir":"linear-gradient(135deg,#c9973a,#e8b96a)",
  "tanger":"linear-gradient(135deg,#2d3d55,#1b6b6b)",
  "rabat":"linear-gradient(135deg,#c1272d,#0e1829)",
  "sahara":"linear-gradient(135deg,#c9973a,#b85c38)",
  "essaouira":"linear-gradient(135deg,#1a6b9e,#c9973a)",
  "merzouga":"linear-gradient(135deg,#c9973a,#b85c38)",
  "ait":"linear-gradient(135deg,#c9973a,#5c3d00)",
  "ouarzazate":"linear-gradient(135deg,#b85c38,#0e1829)",
  "el jadida":"linear-gradient(135deg,#1a6b9e,#0e1829)",
  "default":"linear-gradient(135deg,#0e1829,#1b6b6b)",
};
const getDestBg = (dest) => {
  if (!dest) return DEST_BG.default;
  const k = Object.keys(DEST_BG).find(k=>dest.toLowerCase().includes(k));
  return k ? DEST_BG[k] : DEST_BG.default;
};

/* -- TOAST ----------------------------------------------------------------- */
function Toast({ msg, type, onDone }) {
  useEffect(()=>{ const t=setTimeout(onDone,3500); return ()=>clearTimeout(t); },[]);
  const bg = type==="error"?"#dc2626":type==="success"?"#16a34a":"#0e1829";
  return (
    <div style={{position:"fixed",bottom:28,right:28,zIndex:9999,background:bg,color:"white",padding:"13px 22px",borderRadius:100,boxShadow:"0 8px 28px rgba(0,0,0,.22)",fontSize:14,fontWeight:600,maxWidth:340,animation:"tp2SlideUp .25s",display:"flex",alignItems:"center",gap:10,fontFamily:"'Plus Jakarta Sans',sans-serif"}}>
      {type==="success"?"✓":type==="error"?"✕":"✦"} {msg}
    </div>
  );
}
function useToast() {
  const [toast,setToast] = useState(null);
  const show = useCallback((msg,type="info")=>setToast({msg,type}),[]);
  const ToastEl = toast ? <Toast key={toast.msg+Date.now()} msg={toast.msg} type={toast.type} onDone={()=>setToast(null)}/> : null;
  return { show, ToastEl };
}

/* -- WEATHER HELPERS ------------------------------------------------------- */
const CITY_COORDS = {
  "marrakech":[31.6295,-7.9811],"fes":[34.0181,-5.0078],"casablanca":[33.5731,-7.5898],
  "chefchaouen":[35.1688,-5.2636],"tanger":[35.7595,-5.8340],"agadir":[30.4278,-9.5981],
  "rabat":[34.0209,-6.8416],"sahara":[31.0,-4.0],"essaouira":[31.5125,-9.7749],
  "paris":[48.8566,2.3522],"rome":[41.9028,12.4964],"london":[51.5074,-0.1278],
  "dubai":[25.2048,55.2708],"istanbul":[41.0082,28.9784],
};
const CLIMATE = [[5,18,.25],[7,20,.2],[10,23,.18],[13,27,.12],[17,32,.08],[21,37,.05],[24,40,.02],[24,39,.03],[20,34,.06],[15,29,.12],[10,22,.18],[6,18,.22]];
const WMO_COND = {0:"Clair",1:"Principalement clair",2:"Partiellement nuageux",3:"Couvert",45:"Brouillard",61:"Pluie légère",63:"Pluie modérée",65:"Pluie forte",80:"Averses",95:"Orageux"};
const WMO_ICON = {0:"☀️",1:"🌤️",2:"⛅",3:"☁️",45:"🌫️",61:"🌧️",63:"🌧️",65:"🌧️",80:"🌦️",95:"⛈️"};
const toISO = d => d.toISOString().split("T")[0];
function climateDay(d) {
  const m = new Date(d).getMonth();
  const [mn,mx,rain] = CLIMATE[m];
  return { date:d, tempMin:mn, tempMax:mx, tempAvg:(mn+mx)/2, rainProbability:rain, condition: rain>.3?"Partiellement nuageux":"Ensoleillé", icon: rain>.3?"⛅":"☀️" };
}
async function fetchWeather(dest, startDate, endDate) {
  const key = Object.keys(CITY_COORDS).find(k=>dest.toLowerCase().includes(k));
  const [lat,lon] = key ? CITY_COORDS[key] : [31.6295,-7.9811];
  const today = new Date(); today.setHours(0,0,0,0);
  const start = new Date(startDate); const end = new Date(endDate);
  const fEnd = new Date(today); fEnd.setDate(today.getDate()+15);
  if (start > fEnd || end < today) {
    const days=[]; let cur=new Date(start);
    while(cur<=end){days.push(climateDay(toISO(cur)));cur.setDate(cur.getDate()+1);}
    return {destination:dest,startDate,endDate,dataSource:"climate_average",forecast:days};
  }
  const effStart = start<today?today:start;
  const effEnd = end>fEnd?fEnd:end;
  try {
    const url=`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,weathercode&start_date=${toISO(effStart)}&end_date=${toISO(effEnd)}&timezone=auto`;
    const res=await fetch(url);
    if(!res.ok) throw new Error("API error");
    const data=await res.json();
    const {time:times,temperature_2m_max:maxT,temperature_2m_min:minT,precipitation_probability_max:rainP,weathercode:wmo}=data.daily;
    const fdays=times.map((d,i)=>({date:d,tempMin:minT[i]??15,tempMax:maxT[i]??25,tempAvg:((minT[i]??15)+(maxT[i]??25))/2,rainProbability:(rainP[i]??0)/100,condition:WMO_COND[wmo[i]]??"Variable",icon:WMO_ICON[wmo[i]]??"🌤️"}));
    const all=[]; let cur=new Date(start);
    while(cur<=end){const ds=toISO(cur);const f=fdays.find(x=>x.date===ds);all.push(f||climateDay(ds));cur.setDate(cur.getDate()+1);}
    return {destination:dest,startDate,endDate,dataSource:end>fEnd?"forecast+climate":"forecast",forecast:all};
  } catch { 
    const days=[]; let cur=new Date(start);
    while(cur<=end){days.push(climateDay(toISO(cur)));cur.setDate(cur.getDate()+1);}
    return {destination:dest,startDate,endDate,dataSource:"climate_average",forecast:days};
  }
}

/* -- SCROLL TO TOP BUTTON -------------------------------------------------- */
function ScrollTopButton() {
  const [show, setShow] = useState(false);
  useEffect(()=>{
    const h = ()=>setShow(window.scrollY>400);
    window.addEventListener("scroll",h); return ()=>window.removeEventListener("scroll",h);
  },[]);
  if(!show) return null;
  return(
    <button onClick={()=>window.scrollTo({top:0,behavior:"smooth"})} title="Retour en haut"
      style={{position:"fixed",bottom:32,right:32,zIndex:999,width:48,height:48,borderRadius:"50%",background:"var(--gold)",color:"var(--navy)",border:"none",cursor:"pointer",boxShadow:"0 4px 20px rgba(201,151,58,.5)",display:"flex",alignItems:"center",justifyContent:"center",fontSize:20,fontWeight:900,animation:"tp2SlideUp .3s ease",transition:"transform .2s, box-shadow .2s"}}
      onMouseEnter={e=>{e.currentTarget.style.transform="translateY(-3px)";e.currentTarget.style.boxShadow="0 8px 28px rgba(201,151,58,.6)";}}
      onMouseLeave={e=>{e.currentTarget.style.transform="translateY(0)";e.currentTarget.style.boxShadow="0 4px 20px rgba(201,151,58,.5)";}}>
      ↑
    </button>
  );
}

/* -- NAVBAR ---------------------------------------------------------------- */
function Navbar({ auth, hash, navigate, onLogin, onLogout }) {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const [notifs, setNotifs] = useState([]);
  const [showNotifs, setShowNotifs] = useState(false);
  const [activeSection, setActiveSection] = useState("");
  const notifRef = useRef(null);
  const isAuth = !!auth;
  const unread = notifs.filter(n=>!n.lu).length;

  useEffect(()=>{
    const h=()=>setScrolled(window.scrollY>50);
    window.addEventListener("scroll",h); return ()=>window.removeEventListener("scroll",h);
  },[]);

  useEffect(()=>{
    const sectionIds = isAuth
      ? ["mes-voyages-section","ia-planner-section","top-destinations","about","hero"]
      : ["top-destinations","about","features","hero"];
    const observers = [];
    sectionIds.forEach(id=>{
      const el = document.getElementById(id);
      if(!el) return;
      const obs = new IntersectionObserver(([entry])=>{
        if(entry.isIntersecting){
          const hashMap = {
            "hero":"#accueil","features":"#explorer","about":"#a-propos",
            "mes-voyages-section":"#mes-voyages","ia-planner-section":"#ia-planner",
            "top-destinations":"#destinations",
          };
          setActiveSection(hashMap[id]||"#accueil");
        }
      },{threshold:0.3,rootMargin:"-80px 0px 0px 0px"});
      obs.observe(el); observers.push(obs);
    });
    return ()=>observers.forEach(o=>o.disconnect());
  },[isAuth]);

  const activeHash = activeSection || hash;

  useEffect(()=>{
    if(!auth) return;
    const load=async()=>{ try{const d=await api.get("/api/notifications",auth.token);setNotifs(d||[]);}catch{} };
    load(); const iv=setInterval(load,15000);
    // ✅ REAL-TIME : recharger immédiatement les notifications sur évènement live
    const onEvent=()=>load();
    window.addEventListener("tp:userevent",onEvent);
    return ()=>{clearInterval(iv);window.removeEventListener("tp:userevent",onEvent);};
  },[auth?.token]);

  useEffect(()=>{
    const h=e=>{if(notifRef.current&&!notifRef.current.contains(e.target))setShowNotifs(false);};
    document.addEventListener("mousedown",h); return ()=>document.removeEventListener("mousedown",h);
  },[]);

  const markRead = async(id)=>{ try{await api.put(`/api/notifications/${id}/read`,{},auth.token);setNotifs(n=>n.map(x=>x.id===id?{...x,lu:true}:x));}catch{} };
  const markAll  = async()=>{ try{await api.put("/api/notifications/read-all",{},auth.token);setNotifs(n=>n.map(x=>({...x,lu:true})));}catch{} };

  const go = (h) => {
    navigate(h); setOpen(false);
    // Scroll to section
    setTimeout(()=>{
      const scrollMap = {
        "#accueil":"hero","#explorer":"features","#a-propos":"about",
        "#destinations":"top-destinations",
        "#mes-voyages":"mes-voyages-section","#ia-planner":"ia-planner-section",
      };
      const id = scrollMap[h];
      if(id){const el=document.getElementById(id);if(el)el.scrollIntoView({behavior:"smooth",block:"start"});}
      else if(h==="#accueil"||h==="#"||h==="")window.scrollTo({top:0,behavior:"smooth"});
    },100);
  };

  return (
    <nav className={`tp2-nav${scrolled?" tp2-nav--scrolled":""}${isAuth?" tp2-nav--auth":""}`}>
      <div className="tp2-nav__inner">
        <button className="tp2-nav__logo" onClick={()=>{window.scrollTo({top:0,behavior:"smooth"});navigate("#accueil");}}
          style={{background:"none",border:"none",cursor:"pointer",fontFamily:"inherit",display:"flex",alignItems:"center",gap:"8px"}}>
          <img src="/drapeau_maroc.png" alt="Drapeau Maroc" style={{width:"24px",height:"16px",objectFit:"cover",borderRadius:"2px",boxShadow:"0 1px 3px rgba(0,0,0,0.2)"}} />DiscoverMorocco
        </button>

        {/* Landing nav */}
        {!isAuth && (
          <ul className={`tp2-nav__links${open?" tp2-nav__links--open":""}`}>
            {[
              {label:"Accueil",       h:"#accueil"},
              {label:"Explorer",      h:"#explorer"},
              {label:"À propos",      h:"#a-propos"},
              {label:" Destinations",h:"#destinations"},
            ].map(({label,h})=>(
              <li key={h}><button className={`tp2-nav__link${activeHash===h?" active":""}`} onClick={()=>go(h)}>{label}</button></li>
            ))}
          </ul>
        )}

        {/* Auth nav */}
        {isAuth && (
          <ul className={`tp2-nav__links${open?" tp2-nav__links--open":""}`}>
            {[
              {label:"Accueil",       h:"#accueil"},
              {label:"À propos",         h:"#a-propos"},
              {label:"Mes voyages",   h:"#mes-voyages"},
              {label:"IA Planner",    h:"#ia-planner"},
              {label:"Destinations",  h:"#destinations"},
            ].map(({label,h})=>(
              <li key={h}><button className={`tp2-nav__link${activeHash===h?" active":""}`} onClick={()=>go(h)}>{label}</button></li>
            ))}
          </ul>
        )}

        <div className="tp2-nav__actions">
          {!isAuth ? (
            <>
              <button className="tp2-nav__signin" onClick={()=>go("#connexion")}>Se connecter</button>
              <button className="tp2-nav__cta" onClick={()=>go("#inscription")}>Plan My Trip</button>
            </>
          ) : (
            <div className="tp2-nav__user" ref={notifRef} style={{position:"relative"}}>
              <button className="tp2-nav__notif-btn" onClick={()=>setShowNotifs(o=>!o)}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>
                </svg>
                {unread>0&&<span className="tp2-nav__notif-badge">{unread>9?"9+":unread}</span>}
              </button>
              {showNotifs&&(
                <div className="tp2-notif-drop">
                  <div className="tp2-notif-drop__head">
                    <span className="tp2-notif-drop__title">Notifications</span>
                    {unread>0&&<button className="btn btn-ghost btn-sm" onClick={markAll} style={{padding:"4px 12px",fontSize:12}}>Tout lire</button>}
                  </div>
                  {notifs.length===0
                    ?<div style={{padding:28,textAlign:"center",color:"var(--muted)",fontSize:14}}>🔔 Aucune notification</div>
                    :notifs.slice(0,12).map(n=>(
                      <div key={n.id} className={`tp2-notif-item${!n.lu?" unread":""}`} onClick={()=>markRead(n.id)}>
                        <div className="tp2-notif-item__title">{n.title}</div>
                        <div className="tp2-notif-item__msg">{n.message}</div>
                        <div className="tp2-notif-item__time">{n.createdAt?fmtDate(n.createdAt):""}</div>
                      </div>
                    ))}
                </div>
              )}
              <span className="tp2-nav__username">{auth.user?.prenom||auth.user?.nom||"Vous"}</span>
              <button onClick={()=>go("#profil")} title="Mon profil"
                className="tp2-nav__avatar" style={{cursor:"pointer",border:"none",fontFamily:"inherit",fontSize:15,fontWeight:800}}>
                {(auth.user?.prenom?.[0]||auth.user?.nom?.[0]||"U").toUpperCase()}
              </button>
              <button className="tp2-nav__signin" onClick={onLogout}>Déconnexion</button>
            </div>
          )}
        </div>

        <button className={`tp2-nav__burger${open?" tp2-nav__burger--open":""}`} onClick={()=>setOpen(o=>!o)}>
          <span/><span/><span/>
        </button>
      </div>
    </nav>
  );
}
/* -- AUTH MODAL ------------------------------------------------------------ */
function AuthModal({ onLogin, onClose, initialMode="login", navigate }) {
  const [mode,setMode] = useState(initialMode);
  const [form,setForm] = useState({nom:"",prenom:"",email:"",motDePasse:""});
  const [loading,setLoading] = useState(false);
  const [error,setError] = useState("");
  const set=k=>e=>setForm(f=>({...f,[k]:e.target.value}));

  const handleSubmit = async e => {
    e.preventDefault(); setLoading(true); setError("");
    try {
      const data = mode==="login"
        ? await api.post("/api/auth/login",{email:form.email,motDePasse:form.motDePasse})
        : await api.post("/api/auth/register",form);
      localStorage.setItem("tp_token",data.token);
      const user={nom:data.nom,prenom:data.prenom||"",email:data.email};
      localStorage.setItem("tp_user",JSON.stringify(user));
      onLogin({token:data.token,user});
    } catch(err){setError(err.message);}finally{setLoading(false);}
  };

  return (
    <div className="tp2-auth-overlay" onClick={e=>e.target===e.currentTarget&&onClose()}>
      <div className="tp2-auth-box">
        <button className="tp2-auth-close" onClick={onClose}>×</button>
        <span className="tp2-auth-eyebrow">✦ DiscoverMorocco</span>
        <div className="tp2-auth-title">{mode==="login"?"Bon retour !":"Créer un compte"}</div>
        <div className="tp2-auth-sub">{mode==="login"?"Accédez à vos voyages collaboratifs.":"Rejoignez la communauté des voyageurs."}</div>
        <div className="tp2-auth-tabs">
          {[["login","#connexion","Se connecter"],["register","#inscription","S'inscrire"]].map(([m,h,lbl])=>(
            <button key={m} className={`tp2-auth-tab${mode===m?" active":""}`} onClick={()=>{
              setMode(m); setError("");
              if(navigate) navigate(h);
            }}>{lbl}</button>
          ))}
        </div>
        {error&&<div className="tp2-auth-err">⚠ {error}</div>}
        <form onSubmit={handleSubmit}>
          {mode==="register"&&(
            <div className="tp2-form-row">
              <div className="tp2-form-group"><label className="tp2-form-label">Nom</label><input className="tp2-form-input" value={form.nom} onChange={set("nom")} required placeholder="Votre nom"/></div>
              <div className="tp2-form-group"><label className="tp2-form-label">Prénom</label><input className="tp2-form-input" value={form.prenom} onChange={set("prenom")} required placeholder="Votre prénom"/></div>
            </div>
          )}
          <div className="tp2-form-group"><label className="tp2-form-label">Email</label><input className="tp2-form-input" type="email" value={form.email} onChange={set("email")} required placeholder="you@example.com"/></div>
          <div className="tp2-form-group"><label className="tp2-form-label">Mot de passe</label><input className="tp2-form-input" type="password" value={form.motDePasse} onChange={set("motDePasse")} required minLength={6} placeholder="••••••••"/></div>
          <button className="tp2-btn-primary" type="submit" disabled={loading}>
            {loading?<span className="tp2-spinner" style={{borderTopColor:"white"}}/>:mode==="login"?"Se connecter":"Créer mon compte"}
          </button>
        </form>
        <div className="tp2-auth-footer">
          {mode==="login"?"Pas encore de compte?":"Déjà inscrit?"}{" "}
          <button className="tp2-auth-toggle" onClick={()=>{
            const next=mode==="login"?"register":"login";
            setMode(next);
            if(navigate) navigate(next==="register"?"#inscription":"#connexion");
          }}>
            {mode==="login"?"S'inscrire":"Se connecter"}
          </button>
        </div>
      </div>
    </div>
  );
}

/* -- TRIP MODAL ------------------------------------------------------------ */
function TripModal({ trip, token, onDone, onClose }) {
  const editing=!!trip;
  const initDests=()=>{const d=trip?.destinations||(trip?.destination?[trip.destination]:[]);return[d[0]||"",d[1]||"",d[2]||""];};
  const [destinations,setDestinations]=useState(initDests);
  const [form,setForm]=useState({titre:trip?.titre||"",dateDebut:trip?.dateDebut||"",dateFin:trip?.dateFin||"",description:trip?.description||"",budgetEstime:trip?.budgetEstime||""});
  const [loading,setLoading]=useState(false);const[error,setError]=useState("");
  const set=k=>e=>setForm(f=>({...f,[k]:e.target.value}));
  const setDest=(i,v)=>setDestinations(d=>{const nd=[...d];nd[i]=v;return nd;});
  const validDests=destinations.filter(d=>d&&d.trim());

  const handleSubmit=async e=>{
    e.preventDefault();setLoading(true);setError("");
    try{
      if(!validDests.length) throw new Error("Au moins une destination requise");
      const body={titre:form.titre,destination:validDests[0],destinations:validDests,dateDebut:form.dateDebut||null,dateFin:form.dateFin||null,description:form.description,budgetEstime:form.budgetEstime?parseFloat(form.budgetEstime):null};
      const data=editing?await api.put(`/api/trips/${trip.id}`,body,token):await api.post("/api/trips",body,token);
      onDone(data);
    }catch(err){setError(err.message);}finally{setLoading(false);}
  };

  return(
    <div className="tp2-modal-overlay" onClick={e=>e.target===e.currentTarget&&onClose()}>
      <div className="tp2-modal">
        <div className="tp2-modal__head">
          <div className="tp2-modal__title">{editing?"Modifier le voyage":"Nouveau voyage"}</div>
          <button className="tp2-modal__close" onClick={onClose}>×</button>
        </div>
        <div className="tp2-modal__body">
          {error&&<div className="tp2-alert tp2-alert-err">⚠ {error}</div>}
          <form onSubmit={handleSubmit}>
            <div className="tp2-form-group"><label className="tp2-form-label">Titre du voyage *</label><input className="tp2-form-input" value={form.titre} onChange={set("titre")} required placeholder="Escapade au Maroc"/></div>
            <div className="tp2-form-group">
              <label className="tp2-form-label"> Destinations (1 à 3) *</label>
              <div className="tp2-alert tp2-alert-gold" style={{fontSize:12,padding:"9px 13px",marginBottom:10}}>
                💡 Avec 2-3 destinations, les participants votent pour leur préférée.
              </div>
              {[0,1,2].map(i=>(
                <div key={i} style={{display:"flex",gap:8,marginBottom:8,alignItems:"center"}}>
                  <span style={{fontSize:13,color:"var(--muted)",minWidth:20,fontWeight:700}}>{i+1}.</span>
                  <input className="tp2-form-input" value={destinations[i]||""} onChange={e=>setDest(i,e.target.value)} placeholder={i===0?"Destination principale *":i===1?"Alternative (optionnel)":"3ème option (optionnel)"} required={i===0} style={{flex:1}}/>
                </div>
              ))}
              {validDests.length>1&&<div className="tp2-alert tp2-alert-warn" style={{fontSize:12,padding:"9px 13px"}}>🗳️ {validDests.length} destinations — un vote sera organisé.</div>}
            </div>
            <div className="tp2-form-row">
              <div className="tp2-form-group"><label className="tp2-form-label">Date de début</label><input className="tp2-form-input" type="date" value={form.dateDebut} onChange={set("dateDebut")}/></div>
              <div className="tp2-form-group"><label className="tp2-form-label">Date de fin</label><input className="tp2-form-input" type="date" value={form.dateFin} onChange={set("dateFin")}/></div>
            </div>
            <div className="tp2-form-group"><label className="tp2-form-label">Budget estimé (MAD)</label><input className="tp2-form-input" type="number" step="100" value={form.budgetEstime} onChange={set("budgetEstime")} placeholder="15 000"/></div>
            <div className="tp2-form-group"><label className="tp2-form-label">Description</label><textarea className="tp2-form-input tp2-form-textarea" value={form.description} onChange={set("description")} placeholder="Décrivez ce voyage..." rows={3}/></div>
            <div style={{display:"flex",gap:10,marginTop:8}}>
              <button type="button" className="btn btn-ghost" onClick={onClose} style={{flex:1}}>Annuler</button>
              <button type="submit" className="btn btn-navy" disabled={loading} style={{flex:2,justifyContent:"center"}}>
                {loading?<span className="tp2-spinner" style={{borderTopColor:"white"}}/>:editing?"Sauvegarder":"✦ Créer le voyage"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

/* -- GPS COORDINATES ------------------------------------------------------- */
const GPS_COORDS = {
  "Jemaa el-Fnaa":[31.6258,-7.9892],"Jardin Majorelle":[31.6418,-8.0037],"Palais Bahia":[31.6215,-7.9855],
  "Souks médina":[31.6307,-7.9876],"Medersa Ben Youssef":[31.6330,-7.9884],"Koutoubia":[31.6237,-7.9934],
  "Tombeaux Saadiens":[31.6185,-7.9889],"Musée de Marrakech":[31.6328,-7.9885],"Palais El Badi":[31.6193,-7.9862],
  "Hammam traditionnel":[31.6290,-7.9870],"Quartier Mellah":[31.6202,-7.9861],"Tour en calèche":[31.6258,-7.9892],
  "Tanneries":[31.6310,-7.9854],"Fondouk el-Nejjarine":[31.6322,-7.9872],"Cours de cuisine":[31.6280,-7.9880],
  "Tannerie Chouara":[34.0641,-4.9739],"Medersa Bou Inania":[34.0643,-4.9784],"Fès el-Bali":[34.0650,-4.9752],
  "Al Quaraouiyine":[34.0647,-4.9739],"Fondouk Nejjarine":[34.0649,-4.9761],"Palais Royal Fès":[34.0573,-4.9899],
  "Mellah de Fès":[34.0596,-4.9820],"Borj Nord":[34.0693,-4.9740],"Poterie traditionnelle":[34.0580,-4.9760],
  "Al-Attarine Medersa":[34.0645,-4.9746],"Musée Dar Batha":[34.0645,-4.9793],"Portes Bab Bou Jeloud":[34.0645,-4.9799],
  "Jardin Jnan Sbil":[34.0640,-4.9810],"Place Rcif":[34.0628,-4.9748],"Atelier artisanat":[34.0620,-4.9770],
  "Mosquée Hassan II":[33.6087,-7.6325],"Corniche Casablanca":[33.5928,-7.6660],"Ancienne Médina":[33.5942,-7.6178],
  "Morocco Mall":[33.5563,-7.7041],"Marina Casablanca":[33.5960,-7.6368],"Rick's Café":[33.5943,-7.6174],
  "Villa des Arts":[33.5856,-7.6262],"Marché Central":[33.5900,-7.6220],"Habous":[33.5795,-7.6149],
  "Plage Ain Diab":[33.5869,-7.6940],"Architecture Art Déco":[33.5912,-7.6208],"Centre 2000":[33.5956,-7.6153],
  "Boulevard Mohammed V":[33.5916,-7.6195],"Quartier des Maârif":[33.5812,-7.6398],"Musée de la Résistance":[33.5911,-7.6218],
  "Cap Spartel":[35.7884,-5.9228],"Grottes d'Hercule":[35.7736,-5.9200],"Casbah":[35.7940,-5.8086],
  "Médina Tanger":[35.7893,-5.8076],"Café Hafa":[35.7948,-5.8147],"Musée Kasbah":[35.7943,-5.8077],
  "Grand Socco":[35.7866,-5.8108],"Plage Malabata":[35.7966,-5.7756],"Port de Tanger":[35.7944,-5.8010],
  "Légation américaine":[35.7892,-5.8093],"Quartier Marchan":[35.7872,-5.8108],"Vue détroit Gibraltar":[35.7940,-5.7950],
  "Antiquaires":[35.7866,-5.8100],"Corniche":[35.7960,-5.7900],"Palais Mnebbhi":[35.7886,-5.8093],
  "Tour Hassan":[34.0239,-6.8219],"Mausolée Mohammed V":[34.0239,-6.8220],"Kasbah des Oudayas":[34.0290,-6.8423],
  "Chellah":[34.0126,-6.8169],"Musée Mohammed VI":[34.0198,-6.8423],"Médina Rabat":[34.0235,-6.8319],
  "Rue des Consuls":[34.0258,-6.8348],"Palais Royal":[34.0106,-6.8394],"Marina Rabat":[34.0290,-6.8470],
  "Corniche Oued":[34.0280,-6.8430],"Musée Archéologie":[34.0200,-6.8380],"Plage Rabat":[34.0450,-6.8620],
  "Jardin exotique":[33.9956,-6.8456],"Quartier Ambassades":[33.9956,-6.8680],"Agdal":[33.9846,-6.8690],
  "Plage Agadir":[30.4202,-9.6059],"Ruines Oufella":[30.4307,-9.5927],"Souk El Had":[30.4113,-9.5841],
  "Marina Agadir":[30.4062,-9.6066],"Vallée des Oiseaux":[30.4167,-9.5951],"Musée Berbère":[30.4186,-9.5860],
  "Crocoparc":[30.3873,-9.5462],"Surf":[30.3800,-9.5900],"Quad dans les dunes":[30.4500,-9.5400],
  "Bateau de pêche":[30.4057,-9.6057],"Imsouane":[30.8330,-9.8210],"Jardin de Olhao":[30.4100,-9.5870],
  "Marché artisanal":[30.4180,-9.5870],"Parc crocodiles":[30.3873,-9.5462],"Tiznit":[29.6974,-9.7316],
  "Médina bleue":[35.1688,-5.2686],"Cascade Ras el-Maa":[35.1708,-5.2640],"Mosquée espagnole":[35.1731,-5.2667],
  "Place Outa el-Hammam":[35.1688,-5.2686],"Bab El-Ain":[35.1672,-5.2682],"Circuit Akchour":[35.2240,-5.2140],
  "Pont de Dieu":[35.2124,-5.2198],"Shopping textiles":[35.1680,-5.2680],"Hammam local":[35.1685,-5.2685],
  "Atelier photo":[35.1690,-5.2688],"Tisserand artisanal":[35.1683,-5.2682],"Marché hebdomadaire":[35.1665,-5.2670],
  "Randonnée Rif":[35.1800,-5.2500],"Coucher de soleil":[35.1731,-5.2667],"Kasbah":[35.1688,-5.2689],
  "Balade chameau":[31.0801,-4.0131],"Lever soleil Erg Chebbi":[31.1400,-3.9720],"Sandboarding":[31.1350,-3.9750],
  "Nuit bivouac":[31.1200,-3.9800],"Village berbère":[31.0850,-4.0050],"Quad désert":[31.1100,-4.0000],
  "Oasis Merzouga":[31.0801,-4.0131],"Musique Gnawa":[31.0800,-4.0140],"Gorges Dadès":[31.4900,-6.0800],
  "Oasis Skoura":[31.0641,-6.5627],"Fossiles Erfoud":[31.4358,-4.2344],"Lac Dayet Srji":[31.0300,-4.0200],
  "Ksar Aït Benhaddou":[31.0472,-7.1323],"Festival nomades":[31.0801,-4.0131],"Méharée":[31.1000,-3.9900],
};

function getGPS(titre) {
  if(!titre) return null;
  if(GPS_COORDS[titre]) return GPS_COORDS[titre];
  const key = Object.keys(GPS_COORDS).find(k =>
    titre.toLowerCase().includes(k.toLowerCase()) ||
    k.toLowerCase().includes(titre.toLowerCase().split(" ").slice(0,2).join(" "))
  );
  return key ? GPS_COORDS[key] : null;
}

const SUGG = {
  "marrakech":["Jemaa el-Fnaa","Jardin Majorelle","Palais Bahia","Souks médina","Hammam traditionnel","Medersa Ben Youssef","Koutoubia","Tombeaux Saadiens","Musée de Marrakech","Quartier Mellah","Cours de cuisine","Tour en calèche","Palais El Badi","Tanneries","Fondouk el-Nejjarine"],
  "fes":["Tannerie Chouara","Medersa Bou Inania","Fès el-Bali","Al Quaraouiyine","Fondouk Nejjarine","Palais Royal Fès","Mellah de Fès","Borj Nord","Poterie traditionnelle","Al-Attarine Medersa","Musée Dar Batha","Portes Bab Bou Jeloud","Atelier artisanat","Jardin Jnan Sbil","Place Rcif"],
  "casablanca":["Mosquée Hassan II","Corniche Casablanca","Ancienne Médina","Morocco Mall","Architecture Art Déco","Marina Casablanca","Rick's Café","Villa des Arts","Marché Central","Habous","Plage Ain Diab","Musée de la Résistance","Centre 2000","Boulevard Mohammed V","Quartier des Maârif"],
  "chefchaouen":["Médina bleue","Cascade Ras el-Maa","Mosquée espagnole","Place Outa el-Hammam","Randonnée Rif","Kasbah","Atelier photo","Shopping textiles","Hammam local","Circuit Akchour","Pont de Dieu","Tisserand artisanal","Marché hebdomadaire","Bab El-Ain","Coucher de soleil"],
  "agadir":["Plage Agadir","Ruines Oufella","Souk El Had","Marina Agadir","Vallée des Oiseaux","Musée Berbère","Crocoparc","Surf","Quad dans les dunes","Bateau de pêche","Imsouane","Jardin de Olhao","Marché artisanal","Parc crocodiles","Tiznit"],
  "tanger":["Cap Spartel","Grottes d'Hercule","Casbah","Médina Tanger","Vue détroit Gibraltar","Café Hafa","Musée Kasbah","Grand Socco","Plage Malabata","Corniche","Antiquaires","Port de Tanger","Légation américaine","Quartier Marchan","Palais Mnebbhi"],
  "rabat":["Tour Hassan","Mausolée Mohammed V","Kasbah des Oudayas","Chellah","Musée Mohammed VI","Médina Rabat","Corniche Oued","Rue des Consuls","Palais Royal","Agdal","Marina Rabat","Musée Archéologie","Quartier Ambassades","Plage Rabat","Jardin exotique"],
  "sahara":["Balade chameau","Lever soleil Erg Chebbi","Sandboarding","Nuit bivouac","Village berbère","Quad désert","Oasis Merzouga","Musique Gnawa","Gorges Dadès","Oasis Skoura","Fossiles Erfoud","Lac Dayet Srji","Ksar Aït Benhaddou","Festival nomades","Méharée"],
};
const getSugg = (dest) => {
  if (!dest) return ["Jemaa el-Fnaa","Jardin Majorelle","Palais Bahia","Tannerie Chouara","Mosquée Hassan II"];
  const k = Object.keys(SUGG).find(k=>dest.toLowerCase().includes(k));
  return k ? SUGG[k] : ["Jemaa el-Fnaa","Jardin Majorelle","Palais Bahia","Tannerie Chouara","Mosquée Hassan II"];
};

function ActivityModal({ tripId, activity, token, onDone, onClose, destination, existingTitles=[] }) {
  const editing = !!activity;
  const [form,setForm] = useState({titre:activity?.titre||"",description:activity?.description||"",date:activity?.date||"",heure:activity?.heure||"",lieu:activity?.lieu||"",coutEstime:activity?.coutEstime||"",latitude:activity?.latitude||"",longitude:activity?.longitude||""});
  const [loading,setLoading] = useState(false);
  const [error,setError] = useState("");
  const [showSugg,setShowSugg] = useState(!editing);
  const [selected,setSelected] = useState([]);
  const [addingBulk,setAddingBulk] = useState(false);
  const set = k => e => setForm(f=>({...f,[k]:e.target.value}));
  const allSugg = getSugg(destination);
  const sugg = allSugg.filter(s => !existingTitles.includes(s));
  const toggleSugg = (s) => { setSelected(prev => prev.includes(s) ? prev.filter(x=>x!==s) : [...prev, s]); };

  const addBulk = async () => {
    if(!selected.length) return;
    setAddingBulk(true);
    const lieu = (destination||"").split(",")[0];
    const results = [];
    for(const titre of selected) {
      try {
        const gps = getGPS(titre);
        const data = await api.post(`/api/trips/${tripId}/activities`,{titre,lieu,description:"",date:"",heure:"",coutEstime:null,latitude:gps?gps[0]:null,longitude:gps?gps[1]:null},token);
        results.push(data);
      } catch(e) {}
    }
    setAddingBulk(false);
    if(results.length > 0) onDone(results, true);
  };

  const handleSubmit = async e => {
    e.preventDefault();setLoading(true);setError("");
    try{
      const body={...form,coutEstime:form.coutEstime?parseFloat(form.coutEstime):null,latitude:form.latitude?parseFloat(form.latitude):null,longitude:form.longitude?parseFloat(form.longitude):null};
      const data=editing?await api.put(`/api/trips/${tripId}/activities/${activity.id}`,body,token):await api.post(`/api/trips/${tripId}/activities`,body,token);
      onDone(data);
    }catch(err){setError(err.message);}finally{setLoading(false);}
  };

  return(
    <div className="tp2-modal-overlay" onClick={e=>e.target===e.currentTarget&&onClose()}>
      <div className="tp2-modal" style={{maxWidth:580}}>
        <div className="tp2-modal__head">
          <div className="tp2-modal__title">{editing?"Modifier l\'activité":"Ajouter une activité"}</div>
          <button className="tp2-modal__close" onClick={onClose}>×</button>
        </div>
        <div className="tp2-modal__body">
          {error&&<div className="tp2-alert tp2-alert-err">⚠ {error}</div>}
          {!editing&&(
            <div style={{marginBottom:20}}>
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:10}}>
                <span style={{fontWeight:700,fontSize:14,color:"var(--navy)"}}>✨ Suggestions pour {(destination||"votre destination").split(",")[0]}</span>
                <button type="button" className="btn btn-ghost btn-sm" onClick={()=>setShowSugg(o=>!o)}>{showSugg?"▲ Réduire":"▼ Voir"}</button>
              </div>
              {showSugg&&(
                <>
                  {sugg.length===0
                    ?<div className="tp2-alert tp2-alert-green" style={{fontSize:13}}>✅ Toutes les suggestions ont déjà été ajoutées !</div>
                    :<>
                      <div style={{fontSize:12,color:"var(--muted)",marginBottom:10}}>{sugg.length} activités disponibles :</div>
                      <div style={{display:"flex",flexWrap:"wrap",gap:7,maxHeight:200,overflowY:"auto"}}>
                        {sugg.map((s,i)=>(
                          <button key={i} type="button" onClick={()=>toggleSugg(s)}
                            style={{padding:"6px 14px",fontSize:12,borderRadius:100,border:"1.5px solid",cursor:"pointer",fontFamily:"inherit",transition:"all .2s",background:selected.includes(s)?"var(--gold)":"white",borderColor:selected.includes(s)?"var(--gold)":"var(--border2)",color:selected.includes(s)?"var(--navy)":"var(--text)",boxShadow:selected.includes(s)?"0 2px 8px rgba(201,151,58,.3)":"none"}}>
                            {selected.includes(s)?"✓ ":""}{s}
                          </button>
                        ))}
                      </div>
                      {selected.length>0&&(
                        <div style={{marginTop:12,display:"flex",alignItems:"center",gap:10}}>
                          <span style={{fontSize:13,color:"var(--teal)",fontWeight:700}}>{selected.length} sélectionnée(s)</span>
                          <button type="button" className="btn btn-teal" onClick={addBulk} disabled={addingBulk} style={{padding:"8px 20px",fontSize:13}}>
                            {addingBulk?<><span className="tp2-spinner" style={{width:14,height:14,borderWidth:2,borderTopColor:"white"}}/>Ajout...</>:`➕ Ajouter les ${selected.length} activité(s)`}
                          </button>
                          <button type="button" onClick={()=>setSelected([])} style={{fontSize:12,color:"var(--muted)",background:"none",border:"none",cursor:"pointer"}}>Effacer</button>
                        </div>
                      )}
                    </>
                  }
                  <div style={{borderTop:"1px solid var(--border2)",margin:"16px 0"}}><span style={{fontSize:12,color:"var(--muted)",background:"white",padding:"0 10px"}}>ou ajoutez une activité personnalisée ci-dessous</span></div>
                </>
              )}
            </div>
          )}
          <form onSubmit={handleSubmit}>
            <div className="tp2-form-group"><label className="tp2-form-label">Nom de l\'activité *</label><input className="tp2-form-input" value={form.titre} onChange={set("titre")} required placeholder="Visite Jardin Majorelle"/></div>
            <div className="tp2-form-row">
              <div className="tp2-form-group"><label className="tp2-form-label">Date</label><input className="tp2-form-input" type="date" value={form.date} onChange={set("date")}/></div>
              <div className="tp2-form-group"><label className="tp2-form-label">Heure</label><input className="tp2-form-input" type="time" value={form.heure} onChange={set("heure")}/></div>
            </div>
            <div className="tp2-form-group"><label className="tp2-form-label">Lieu</label><input className="tp2-form-input" value={form.lieu} onChange={set("lieu")} placeholder="Médina de Marrakech"/></div>
            <div className="tp2-form-row">
              <div className="tp2-form-group"><label className="tp2-form-label">Latitude 🗺️</label><input className="tp2-form-input" type="number" step="any" value={form.latitude} onChange={set("latitude")} placeholder="31.6295"/></div>
              <div className="tp2-form-group"><label className="tp2-form-label">Longitude 🗺️</label><input className="tp2-form-input" type="number" step="any" value={form.longitude} onChange={set("longitude")} placeholder="-7.9811"/></div>
            </div>
            <div className="tp2-form-group"><label className="tp2-form-label">Coût estimé (MAD)</label><input className="tp2-form-input" type="number" step="10" value={form.coutEstime} onChange={set("coutEstime")} placeholder="200"/></div>
            <div className="tp2-form-group"><label className="tp2-form-label">Description</label><textarea className="tp2-form-input tp2-form-textarea" value={form.description} onChange={set("description")} placeholder="Détails..." rows={2}/></div>
            <div style={{display:"flex",gap:10}}>
              <button type="button" className="btn btn-ghost" onClick={onClose} style={{flex:1}}>Annuler</button>
              <button type="submit" className="btn btn-navy" disabled={loading} style={{flex:2,justifyContent:"center"}}>{loading?<span className="tp2-spinner" style={{borderTopColor:"white"}}/>:editing?"Sauvegarder":"Ajouter cette activité"}</button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

function InviteModal({ tripId, token, onDone, onClose }) {
  const [email,setEmail]=useState("");const[loading,setLoading]=useState(false);const[error,setError]=useState("");
  const handleSubmit=async e=>{e.preventDefault();setLoading(true);setError("");try{const d=await api.post(`/api/trips/${tripId}/invite`,{email},token);onDone(d);}catch(err){setError(err.message);}finally{setLoading(false);}};
  return(
    <div className="tp2-modal-overlay" onClick={e=>e.target===e.currentTarget&&onClose()}>
      <div className="tp2-modal">
        <div className="tp2-modal__head"><div className="tp2-modal__title">Inviter un participant</div><button className="tp2-modal__close" onClick={onClose}>×</button></div>
        <div className="tp2-modal__body">
          {error&&<div className="tp2-alert tp2-alert-err">⚠ {error}</div>}
          <div className="tp2-alert tp2-alert-gold" style={{marginBottom:18}}>La personne doit avoir un compte sur la plateforme.</div>
          <form onSubmit={handleSubmit}>
            <div className="tp2-form-group"><label className="tp2-form-label">Email *</label><input className="tp2-form-input" type="email" value={email} onChange={e=>setEmail(e.target.value)} required placeholder="ami@example.com" autoFocus/></div>
            <div style={{display:"flex",gap:10}}><button type="button" className="btn btn-ghost" onClick={onClose} style={{flex:1}}>Annuler</button><button type="submit" className="btn btn-navy" disabled={loading} style={{flex:2,justifyContent:"center"}}>{loading?<span className="tp2-spinner" style={{borderTopColor:"white"}}/>:"Envoyer l\'invitation"}</button></div>
          </form>
        </div>
      </div>
    </div>
  );
}

function BudgetModal({ tripId, token, onDone, onClose }) {
  const [form,setForm]=useState({montantTotal:"",pourcentageTransport:25,pourcentageHebergement:35,pourcentageActivites:20,pourcentageNourriture:20});
  const [loading,setLoading]=useState(false);const[error,setError]=useState("");
  const total=parseInt(form.pourcentageTransport||0)+parseInt(form.pourcentageHebergement||0)+parseInt(form.pourcentageActivites||0)+parseInt(form.pourcentageNourriture||0);
  const handleSubmit=async e=>{e.preventDefault();if(total!==100){setError("Les pourcentages doivent totaliser 100%");return;}setLoading(true);setError("");try{const d=await api.post("/api/budgets",{...form,montantTotal:parseFloat(form.montantTotal),tripId},token);onDone(d);}catch(err){setError(err.message);}finally{setLoading(false);}};
  return(
    <div className="tp2-modal-overlay" onClick={e=>e.target===e.currentTarget&&onClose()}>
      <div className="tp2-modal">
        <div className="tp2-modal__head"><div className="tp2-modal__title">Définir le budget</div><button className="tp2-modal__close" onClick={onClose}>×</button></div>
        <div className="tp2-modal__body">
          {error&&<div className="tp2-alert tp2-alert-err">⚠ {error}</div>}
          <form onSubmit={handleSubmit}>
            <div className="tp2-form-group"><label className="tp2-form-label">Budget total (MAD) *</label><input className="tp2-form-input" type="number" step="100" value={form.montantTotal} onChange={e=>setForm(f=>({...f,montantTotal:e.target.value}))} required placeholder="20 000"/></div>
            <div style={{background:"var(--off)",borderRadius:"var(--r-sm)",padding:18,marginBottom:16,border:"1px solid var(--border2)"}}>
              <div style={{fontSize:13,fontWeight:700,color:"var(--navy)",marginBottom:14}}>Répartition (total = 100%)</div>
              {[["pourcentageTransport","✈️ Transport"],["pourcentageHebergement","🏨 Hébergement"],["pourcentageActivites","🎯 Activités"],["pourcentageNourriture","🍽️ Nourriture"]].map(([k,l])=>(
                <div key={k} style={{marginBottom:12}}>
                  <div style={{display:"flex",justifyContent:"space-between",marginBottom:5,fontSize:13}}><span>{l}</span><span style={{fontWeight:800,color:"var(--gold)"}}>{form[k]}%</span></div>
                  <input type="range" min="5" max="70" value={form[k]} onChange={e=>setForm(f=>({...f,[k]:parseInt(e.target.value)}))} style={{width:"100%"}}/>
                </div>
              ))}
              <div style={{textAlign:"right",fontSize:13,fontWeight:700,color:total===100?"var(--success)":"var(--error)"}}>Total: {total}% {total!==100?"≠ 100%":"✓"}</div>
            </div>
            <div style={{display:"flex",gap:10}}><button type="button" className="btn btn-ghost" onClick={onClose} style={{flex:1}}>Annuler</button><button type="submit" className="btn btn-navy" disabled={loading||total!==100} style={{flex:2,justifyContent:"center"}}>{loading?<span className="tp2-spinner" style={{borderTopColor:"white"}}/>:"Sauvegarder"}</button></div>
          </form>
        </div>
      </div>
    </div>
  );
}


/* -- DESTINATION VOTE PANEL ------------------------------------------------ */
function DestVotePanel({ trip, token, user, toast, onTripUpdated, liveDestVote }) {
  const [voteData,setVoteData]=useState(null);const[loading,setLoading]=useState(true);const[acting,setActing]=useState(false);
  const isOrg=trip.organisateurEmail===user.email;
  const load=useCallback(async()=>{try{const d=await api.get(`/api/destination-votes/trips/${trip.id}`,token);setVoteData(d);}catch(err){toast.show(err.message,"error");}finally{setLoading(false);};},[trip.id,token]);
  useEffect(()=>{load();},[load]);

// ✅ REAL-TIME: Update ONLY aggregate results from WebSocket
// PROTECT hasVoted and myVote — they belong to the current user only
useEffect(()=>{
  if(!liveDestVote) return;
  setVoteData(function(prev){
    if(!prev) return prev;
    // Explicitly keep hasVoted and myVote from prev (current user's state)
    // NEVER take these from the WebSocket payload (belongs to another user)
    return {
      tripId: prev.tripId,
      statut: liveDestVote.statut || prev.statut,
      results: liveDestVote.results || prev.results,
      gagnante: liveDestVote.gagnante || prev.gagnante,
      votingComplete: liveDestVote.votingComplete,
      totalVotes: liveDestVote.totalVotes,
      totalEligible: liveDestVote.totalEligible,
      hasVoted: prev.hasVoted,
      myVote: prev.myVote
    };
  });
},[liveDestVote]);
  const startVoting=async()=>{setActing(true);try{const u=await api.post(`/api/destination-votes/trips/${trip.id}/start`,{},token);toast.show("Vote ouvert !","success");onTripUpdated(u);load();}catch(err){toast.show(err.message,"error");}finally{setActing(false);};};
  const castVote=async dest=>{if(voteData?.myVote===dest)return;setActing(true);try{await api.post("/api/destination-votes/cast",{tripId:trip.id,destination:dest},token);toast.show(`Vote pour "${dest}" enregistré !`,"success");load();}catch(err){toast.show(err.message,"error");}finally{setActing(false);};};
  if(loading)return<div className="tp2-loading"><div className="tp2-spinner"/>Chargement des votes...</div>;
  if(!trip.multiDestination)return<div className="tp2-alert tp2-alert-gold">Ce voyage a une seule destination : <strong>{trip.destination}</strong></div>;
  const results=voteData?.results||trip.destinations?.map(d=>({destination:d,votes:0,percentage:0}))||[];
  const gagnante=voteData?.gagnante||trip.destinationGagnante;
  const canVote=trip.statut==="VOTING"&&!voteData?.hasVoted;
  return(
    <div>
      {trip.statut==="PLANNING"&&isOrg&&(
        <div className="tp2-alert tp2-alert-gold" style={{marginBottom:20,alignItems:"flex-start"}}>
          <div style={{flex:1}}><div style={{fontWeight:700,marginBottom:4}}>🗳️ Ouvrir le vote de destination</div><div style={{fontSize:12}}>Permettez aux participants de choisir leur destination préférée.</div></div>
          <button className="btn btn-gold btn-sm" onClick={startVoting} disabled={acting} style={{flexShrink:0}}>{acting?<span className="tp2-spinner"/>:"Ouvrir le vote"}</button>
        </div>
      )}
      {trip.statut==="VOTING"&&!voteData?.hasVoted&&<div className="tp2-alert tp2-alert-warn" style={{marginBottom:20}}><strong>🗳️ Vote en cours</strong> — Cliquez sur votre destination préférée ci-dessous.</div>}
      {trip.statut==="VOTING"&&voteData?.hasVoted&&<div className="tp2-alert tp2-alert-green" style={{marginBottom:20}}>✅ Vous avez voté pour <strong>{voteData.myVote}</strong>. En attente des autres…</div>}
      {trip.statut==="DESTINATION_SELECTED"&&(
        <div className="tp2-vote-winner" style={{marginBottom:20}}>
          <span style={{fontSize:32}}>🏆</span>
          <div><div style={{fontSize:11,color:"var(--muted)",textTransform:"uppercase",letterSpacing:".08em",marginBottom:4}}>Destination sélectionnée</div><div style={{fontFamily:"Syne,sans-serif",fontSize:22,fontWeight:900,color:"var(--navy)"}}>{gagnante}</div></div>
          <div style={{marginLeft:"auto",textAlign:"right"}}><div style={{fontFamily:"Syne,sans-serif",fontSize:24,fontWeight:900,color:"var(--success)"}}>{voteData?.totalVotes||0}</div><div style={{fontSize:11,color:"var(--muted)"}}>votes</div></div>
        </div>
      )}
      <div className="tp2-dest-grid">
        {results.map((r,i)=>{
          const isWin=r.destination===gagnante;const isMe=voteData?.myVote===r.destination;
          return(
            <div key={i} className={`tp2-dest-card${canVote?" clickable":""}${isMe?" my-vote":""}${isWin?" winner":""}`} onClick={()=>canVote&&castVote(r.destination)}>
              <div className="tp2-dest-card__emoji">🗺️</div>
              <div className="tp2-dest-card__name">{r.destination}</div>
              <div className="tp2-dest-card__count">{r.votes}</div>
              <div className="tp2-dest-card__pct">{r.percentage?.toFixed(0)}% des votes</div>
              <div className="tp2-dest-card__bar"><div className="tp2-dest-card__bar-fill" style={{width:`${r.percentage||0}%`}}/></div>
              {isMe&&<div style={{marginTop:8,fontSize:12,color:"var(--gold)",fontWeight:700}}>✓ Votre choix</div>}
              {isWin&&<div style={{marginTop:6,fontSize:12,color:"var(--success)",fontWeight:700}}>🏆 Gagnant</div>}
              {canVote&&<button className="btn btn-gold btn-sm" style={{marginTop:12,width:"100%",justifyContent:"center"}} disabled={acting}>Voter</button>}
            </div>
          );
        })}
      </div>
      {voteData&&(
        <div className="tp2-vote-summary">
          <div className="tp2-vote-stat"><div className="tp2-vote-stat__num">{voteData.totalVotes}</div><div className="tp2-vote-stat__lbl">Votes exprimés</div></div>
          <div className="tp2-vote-stat"><div className="tp2-vote-stat__num">{voteData.totalEligible}</div><div className="tp2-vote-stat__lbl">Éligibles</div></div>
          <div className="tp2-vote-stat"><div className="tp2-vote-stat__num">{voteData.totalEligible>0?Math.round((voteData.totalVotes/voteData.totalEligible)*100):0}%</div><div className="tp2-vote-stat__lbl">Participation</div></div>
        </div>
      )}
    </div>
  );
}

/* -- WEATHER PANEL --------------------------------------------------------- */
function WeatherPanel({ trip }) {
  const [weather,setWeather]=useState(null);const[loading,setLoading]=useState(true);const[err,setErr]=useState(null);
  useEffect(()=>{
    if(!trip.dateDebut||!trip.dateFin){setLoading(false);return;}
    const dest=trip.destinationGagnante||trip.destination;
    fetchWeather(dest,trip.dateDebut,trip.dateFin).then(setWeather).catch(e=>setErr(e.message)).finally(()=>setLoading(false));
  },[trip.id,trip.destination,trip.destinationGagnante,trip.dateDebut,trip.dateFin]);
  if(loading)return<div className="tp2-loading"><div className="tp2-spinner"/>Chargement météo Open-Meteo...</div>;
  if(!trip.dateDebut)return<div className="tp2-alert tp2-alert-gold">Ajoutez des dates au voyage pour voir la météo.</div>;
  if(!weather)return<div className="tp2-alert tp2-alert-err">Impossible de charger la météo: {err}</div>;
  return(
    <div>
      <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:16,flexWrap:"wrap"}}>
        <div style={{flex:1}}>
          <div style={{fontWeight:700,fontSize:14,color:"var(--navy)",marginBottom:2}}>📍 {weather.destination}</div>
          <div style={{fontSize:13,color:"var(--muted)",display:"flex",gap:10,alignItems:"center",flexWrap:"wrap"}}>
            <span>{fmtDate(weather.startDate)} → {fmtDate(weather.endDate)}</span>
            {weather.dataSource==="forecast"&&<span style={{background:"rgba(22,163,74,.1)",color:"var(--success)",padding:"2px 10px",borderRadius:100,fontSize:11,fontWeight:700}}>🛰️ Prévisions temps réel</span>}
            {weather.dataSource==="climate_average"&&<span style={{background:"var(--gold-pale)",color:"var(--gold)",padding:"2px 10px",borderRadius:100,fontSize:11,fontWeight:700}}>📊 Moyennes climatiques</span>}
            {weather.dataSource?.includes("+")&&<span style={{background:"var(--gold-pale)",color:"var(--gold)",padding:"2px 10px",borderRadius:100,fontSize:11,fontWeight:700}}>🛰️ + moyennes</span>}
          </div>
        </div>
      </div>
      <div className="tp2-weather-grid">
        {weather.forecast?.map((d,i)=>(
          <div key={i} className="tp2-weather-day">
            <div className="tp2-weather-day__icon">{d.icon}</div>
            <div className="tp2-weather-day__date">{fmtDateShort(d.date)}</div>
            <div className="tp2-weather-day__temp">{Math.round(d.tempMin)}°/{Math.round(d.tempMax)}°C</div>
            <div className="tp2-weather-day__cond">{d.condition}</div>
            {d.rainProbability>0&&<div className="tp2-weather-day__rain">💧 {Math.round(d.rainProbability*100)}%</div>}
          </div>
        ))}
      </div>
      {weather.forecast?.[0]&&(
        <div style={{marginTop:16,padding:14,background:"var(--gold-pale2)",borderRadius:"var(--r-sm)",border:"1px solid var(--border)",fontSize:13,color:"var(--navy)"}}>
          <div style={{fontWeight:700,marginBottom:6}}>💡 Conseils météo</div>
          {weather.forecast[0].rainProbability>.5&&<div>🌂 Probabilité de pluie élevée — prévoyez un imperméable.</div>}
          {weather.forecast[0].tempMax>35&&<div>🌡️ Forte chaleur — visitez tôt le matin ou en soirée.</div>}
          {weather.forecast[0].tempMin<10&&<div>🧥 Températures fraîches — prévoyez des vêtements chauds.</div>}
          {weather.forecast[0].rainProbability<=.2&&weather.forecast[0].tempMax<=35&&<div>✅ Conditions idéales pour les activités en plein air.</div>}
        </div>
      )}
    </div>
  );
}

/* -- MAP PANEL ------------------------------------------------------------- */
async function geocode(lieu) {
  if(!lieu) return null;
  try{const r=await fetch(`https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(lieu)}&format=json&limit=1`,{headers:{"Accept-Language":"fr"}});const d=await r.json();if(d[0])return[parseFloat(d[0].lat),parseFloat(d[0].lon)];}catch{}return null;
}
function MapPanel({ activities, destination }) {
  const mapRef=useRef(null);const mapInstance=useRef(null);
  const [resolved,setResolved]=useState([]);const[geocoding,setGeocoding]=useState(false);
  useEffect(()=>{
    const run=async()=>{setGeocoding(true);const res=await Promise.all(activities.map(async act=>{if(act.latitude&&act.longitude)return act;const c=await geocode(act.lieu||`${act.titre} ${destination||""}`);if(c)return{...act,latitude:c[0],longitude:c[1],geocoded:true};return act;}));setResolved(res);setGeocoding(false);};run();
  },[activities,destination]);
  useEffect(()=>{
    if(!mapRef.current||resolved.length===0)return;
    if(mapInstance.current){mapInstance.current.remove();mapInstance.current=null;}
    const init=()=>{
      const L=window.L;if(!L)return;
      const withC=resolved.filter(a=>a.latitude&&a.longitude);
      let center=[31.6295,-7.9811];
      if(destination){const k=Object.keys(CITY_COORDS).find(k=>destination.toLowerCase().includes(k));if(k)center=CITY_COORDS[k];}
      if(withC.length>0)center=[withC[0].latitude,withC[0].longitude];
      const moroccoCenter=[31.7917,-7.0926]; // Geographic center of Morocco
        const map=L.map(mapRef.current).setView(withC.length>0?center:moroccoCenter,withC.length>0?13:6);mapInstance.current=map;
      // ✅ MAP FIX: Use Esri WorldStreetMap tiles + correct Morocco bounds
      // Esri tiles include Western Sahara as part of Morocco (correct for academic use)
      L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}", {
        attribution: "© Esri, HERE, Garmin, OpenStreetMap contributors",
        maxZoom: 19
      }).addTo(map);

      // Add Morocco boundary overlay (correct territorial boundaries)
      // Bounds: Morocco including southern provinces [27°N-36°N, 1°W-17°W]
      if (withC.length === 0) {
        // When no activities, fit Morocco's complete territory
        map.fitBounds([[27.6,-13.2],[35.9,-1.0]], { padding: [20,20] });
      }
      withC.forEach((act,i)=>{
        const icon=L.divIcon({html:`<div style="background:${act.geocoded?"#1b6b6b":"#c9973a"};color:white;width:30px;height:30px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:13px;box-shadow:0 3px 10px rgba(0,0,0,.3);border:2.5px solid white">${i+1}</div>`,iconSize:[30,30],iconAnchor:[15,15],className:""});
        const m=L.marker([act.latitude,act.longitude],{icon}).addTo(map);
        m.bindPopup(`<div style="min-width:160px;font-family:'Plus Jakarta Sans',sans-serif"><strong>${act.titre}</strong>${act.lieu?`<br/>📍 ${act.lieu}`:""}${act.date?`<br/>📅 ${act.date}`:""}${act.heure?`<br/>🕐 ${act.heure}`:""}${act.coutEstime?`<br/>💰 ${act.coutEstime} MAD`:""}</div>`);
      });
      if(withC.length>1){const g=L.featureGroup(withC.map(a=>L.marker([a.latitude,a.longitude])));map.fitBounds(g.getBounds().pad(.2));}
    };
    if(window.L){init();}else{
      if(!document.getElementById("lf-css")){const l=document.createElement("link");l.id="lf-css";l.rel="stylesheet";l.href="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css";document.head.appendChild(l);}
      if(!document.getElementById("lf-js")){const s=document.createElement("script");s.id="lf-js";s.src="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js";s.onload=init;document.head.appendChild(s);}else{setTimeout(init,600);}
    }
    return()=>{if(mapInstance.current){mapInstance.current.remove();mapInstance.current=null;}};
  },[resolved,destination]);
  const withC=resolved.filter(a=>a.latitude&&a.longitude);
  return(
    <div>
      {geocoding&&<div className="tp2-alert tp2-alert-gold" style={{marginBottom:12}}><div className="tp2-spinner" style={{width:14,height:14,borderWidth:2}}/>Géocodage automatique des activités...</div>}
      {!geocoding&&withC.length===0&&<div className="tp2-alert tp2-alert-gold" style={{marginBottom:14}}>💡 Ajoutez un <strong>lieu précis</strong> aux activités pour les voir sur la carte.</div>}
      <div ref={mapRef} className="tp2-map" style={{height:440}}/>
      {withC.length>0&&<div style={{marginTop:10,fontSize:12,color:"var(--muted)",display:"flex",gap:14}}><span>📌 {withC.length} activité(s) affichée(s)</span><span>🗺️ OpenStreetMap</span>{resolved.filter(a=>a.geocoded).length>0&&<span style={{color:"var(--teal)"}}>📡 {resolved.filter(a=>a.geocoded).length} géocodée(s) auto</span>}</div>}
    </div>
  );
}

/* -- ITINERARY PANEL ------------------------------------------------------- */
/* -- PDF EXPORT ------------------------------------------------------------ */
function loadScript(src, check) {
  return new Promise((resolve,reject)=>{
    if(check&&check()){resolve();return;}
    const s=document.createElement("script");s.src=src;
    s.onload=resolve;s.onerror=()=>reject(new Error("Failed: "+src));
    document.head.appendChild(s);
  });
}
async function exportItineraryPDF(itin,trip) {
  const itinEl=document.getElementById("itin-print-area");
  if(!itinEl){window.print();return;}
  try{
    await loadScript("https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js",()=>!!window.html2canvas);
    await loadScript("https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js",()=>!!(window.jspdf&&window.jspdf.jsPDF));
    const jsPDF=window.jspdf.jsPDF;
    const canvas=await window.html2canvas(itinEl,{scale:2,useCORS:true,allowTaint:true,backgroundColor:"#fafaf9",scrollX:0,scrollY:0,windowWidth:itinEl.scrollWidth,windowHeight:itinEl.scrollHeight});
    const pdf=new jsPDF({orientation:"portrait",unit:"mm",format:"a4"});
    const pdfW=pdf.internal.pageSize.getWidth(),pdfH=pdf.internal.pageSize.getHeight(),margin=10,contentW=pdfW-margin*2;
    const imgW=canvas.width,imgH=canvas.height,ratio=contentW/(imgW/2),scaledH=(imgH/2)*ratio,pageContentH=pdfH-margin*2,totalPages=Math.ceil(scaledH/pageContentH);
    for(let page=0;page<totalPages;page++){
      if(page>0)pdf.addPage();
      pdf.setFillColor(14,24,41);pdf.rect(0,0,pdfW,8,"F");
      pdf.setFont("helvetica","bold");pdf.setFontSize(7);pdf.setTextColor(201,151,58);
      pdf.text("DiscoverMorocco — "+(itin.destination||""),margin,5.5);
      pdf.setTextColor(120,130,148);pdf.text("Page "+(page+1)+"/"+totalPages,pdfW-margin,5.5,{align:"right"});
      const srcY=page*(pageContentH/ratio)*2,srcH=Math.min(pageContentH/ratio*2,imgH-srcY);
      const sc=document.createElement("canvas");sc.width=imgW;sc.height=srcH;
      sc.getContext("2d").drawImage(canvas,0,srcY,imgW,srcH,0,0,imgW,srcH);
      pdf.addImage(sc.toDataURL("image/png",0.95),"PNG",margin,margin+2,contentW,(srcH/2)*ratio);
    }
    pdf.save("itineraire-"+(itin.destination||"voyage").toLowerCase().replace(/[^a-z0-9]/g,"-")+".pdf");
  }catch(err){console.error(err);alert("Erreur PDF. Utilisez Ctrl+P pour imprimer.");}
}

/* -- ITINERARY TIMING HELPERS ---------------------------------------------- */
const ACT_DURATIONS={"déjeuner":75,"dîner":90,"petit-déjeuner":45,"repas":60,"restaurant":75,"café":30,"visite":90,"musée":120,"medersa":60,"palais":75,"kasbah":90,"ruines":90,"souk":120,"marché":90,"shopping":60,"artisanat":60,"hammam":90,"spa":120,"randonnée":180,"trek":240,"marche":60,"promenade":60,"plage":180,"surf":180,"baignade":120,"sport":90,"quad":120,"spectacle":90,"soirée":120,"transfert":60,"default":90};
function getActDuration(titre){const t=(titre||"").toLowerCase();for(const[kw,min]of Object.entries(ACT_DURATIONS)){if(t.includes(kw))return min;}return ACT_DURATIONS.default;}
function addMinutes(timeStr,mins){const[h,m]=timeStr.split(":").map(Number);const total=h*60+m+mins;return String(Math.floor(total/60)%24).padStart(2,"0")+":"+String(total%60).padStart(2,"0");}
const NEARBY_ACTS={"médina":["🚶 Balade libre dans les ruelles","☕ Thé à la menthe en terrasse","🛍️ Artisanat local"],"medina":["🚶 Balade libre dans les ruelles","☕ Thé à la menthe en terrasse","🛍️ Artisanat local"],"jardin":["📸 Séance photo","🌿 Pique-nique sous les palmiers","🎨 Cours de dessin en plein air"],"place":["🎭 Spectacle de rue","🍡 Street food local","📸 Photos panoramiques"],"mosquée":["📖 Visite culturelle des alentours","🏛️ Musée islamique proche","🏺 Boutique de calligraphie"],"souk":["🧂 Épices à rapporter","💎 Bijouterie berbère","🎨 Atelier teinture"],"port":["🐟 Dégustation fruits de mer frais","⛵ Tour en bateau","📸 Coucher de soleil sur la mer"],"corniche":["🌅 Lever/coucher de soleil","🏊 Baignade","🏃 Jogging bord de mer"],"plage":["🤿 Snorkeling","🏄 Leçon de surf","🏐 Beach-volley"],"montagne":["🦅 Observation des rapaces","🌄 Point de vue panoramique","🧗 Escalade facile"],"oasis":["🐪 Balade à dos de chameau","📸 Photos au lever du soleil","⭐ Observation des étoiles"],"default":["☕ Café local","📸 Photos du quartier","🛍️ Shopping souvenir"]};
function getNearbyActs(lieu){const l=(lieu||"").toLowerCase();for(const[kw,acts]of Object.entries(NEARBY_ACTS)){if(l.includes(kw))return acts;}return NEARBY_ACTS.default;}


function ItineraryPanel({ trip, activities, toast }) {
  const [itin,setItin]=useState(null);const[loading,setLoading]=useState(false);const[weather,setWeather]=useState(null);
  useEffect(()=>{if(trip.dateDebut&&trip.dateFin){fetchWeather(trip.destinationGagnante||trip.destination,trip.dateDebut,trip.dateFin).then(setWeather).catch(()=>{});};},[trip.id]);
  const generate=()=>{
    if(!trip.dateDebut||!trip.dateFin){toast.show("Ajoutez des dates au voyage d'abord.","error");return;}
    setLoading(true);setTimeout(()=>{
      const start=new Date(trip.dateDebut);const end=new Date(trip.dateFin);
      const numDays=Math.max(1,Math.ceil((end-start)/(1000*60*60*24))+1);
      const slots=["08:00","10:30","13:00","15:30","18:30","20:00"];
      const sched=activities.filter(a=>a.date).sort((a,b)=>new Date(a.date)-new Date(b.date));
      const unsched=activities.filter(a=>!a.date);
      const days=[];
      for(let i=0;i<numDays;i++){
        const date=new Date(start);date.setDate(start.getDate()+i);const ds=date.toISOString().split("T")[0];
        const dayActs=[...sched.filter(a=>a.date===ds)];
        const s=Math.floor(i*unsched.length/numDays),e2=Math.floor((i+1)*unsched.length/numDays);
        dayActs.push(...unsched.slice(s,e2));
        const wt=dayActs.map((act,j)=>({...act,displayTime:act.heure||slots[j]||`${9+j*2}:00`}));
        if(!wt.length)wt.push({titre:i===0?"Arrivée & Installation":i===numDays-1?"Départ":"Journée libre",displayTime:"09:00",lieu:trip.destination});
        days.push({day:i+1,date:ds,title:i===0?"Arrivée & Première exploration":i===numDays-1?"Dernier jour & Départ":`Exploration — ${trip.destination}`,activities:wt,weather:weather?.forecast?.[i]});
      }
      setItin({destination:trip.destination,totalDays:numDays,totalActivities:activities.length,budget:trip.budgetEstime,days});
      setLoading(false);toast.show("Itinéraire généré ! 🗓️","success");
    },1000);
  };
  if(!itin)return(
    <div style={{textAlign:"center",padding:"48px 20px"}}>
      <div style={{fontSize:52,marginBottom:16}}>🗓️</div>
      <div style={{fontFamily:"Syne,sans-serif",fontSize:22,fontWeight:900,color:"var(--navy)",marginBottom:8}}>Générer l'itinéraire automatique</div>
      <div style={{fontSize:14,color:"var(--muted)",marginBottom:28,maxWidth:480,margin:"0 auto 28px"}}>Basé sur vos activités, dates et météo en temps réel.</div>
      <button className="btn btn-navy" onClick={generate} disabled={loading} style={{padding:"13px 36px",fontSize:15,justifyContent:"center"}}>
        {loading?<><span className="tp2-spinner" style={{borderTopColor:"white"}}/>Génération...</>:"✦ Générer l'itinéraire"}
      </button>
    </div>
  );
  return(
    <div>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:22,flexWrap:"wrap",gap:12}}>
        <div>
          <div style={{fontSize:12,color:"var(--muted)",marginBottom:3}}>📍 {itin.destination}</div>
          <div style={{fontFamily:"Syne,sans-serif",fontWeight:900,fontSize:20,color:"var(--navy)"}}>Itinéraire — {itin.totalDays} jour{itin.totalDays>1?"s":""}</div>
        </div>
        <div style={{display:"flex",gap:8}}>
          <button className="btn btn-ghost btn-sm" onClick={generate} disabled={loading}>{loading?<span className="tp2-spinner"/>:"🔄 Régénérer"}</button>
          <button className="btn btn-gold btn-sm" onClick={()=>window.print()}>⬇ Export PDF</button>
        </div>
      </div>
      <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:14,marginBottom:24}}>
        {[["🗓️",itin.totalDays,"Jours"],["📍",itin.totalActivities,"Activités"],["💰",(itin.budget||0).toLocaleString()+" MAD","Budget"]].map(([icon,val,lbl])=>(
          <div key={lbl} className="tp2-ai-stat"><div style={{fontSize:24,marginBottom:4}}>{icon}</div><div className="tp2-ai-stat__num">{val}</div><div className="tp2-ai-stat__lbl">{lbl}</div></div>
        ))}
      </div>
      {itin.days.map(day=>(
        <div key={day.day} className="tp2-itin-day">
          <div className="tp2-itin-day__head">
            <div className="tp2-itin-day__num">{day.day}</div>
            <div style={{flex:1}}><div className="tp2-itin-day__title">{day.title}</div><div style={{fontSize:12,opacity:.65}}>{fmtDate(day.date)}</div></div>
            {day.weather&&<div className="tp2-itin-day__weather">{day.weather.icon} {Math.round(day.weather.tempMin)}°/{Math.round(day.weather.tempMax)}°C</div>}
          </div>
          <div className="tp2-itin-day__body">
            {day.activities.map((act,i)=>(
              <div key={i} className="tp2-itin-act">
                <div className="tp2-itin-act__time">{act.displayTime}</div>
                <div><div className="tp2-itin-act__name">{act.titre}</div><div className="tp2-itin-act__meta">{act.lieu&&`📍 ${act.lieu}`}{act.coutEstime&&` · 💰 ${act.coutEstime} MAD`}</div></div>
              </div>
            ))}
            {day.weather&&(day.weather.rainProbability>.5||day.weather.tempMax>35)&&(
              <div style={{marginTop:10,padding:"10px 14px",background:"var(--gold-pale2)",borderRadius:"var(--r-sm)",fontSize:12,color:"var(--navy)",border:"1px solid var(--border)"}}>
                {day.weather.icon} {day.weather.condition}{day.weather.rainProbability>.5?" — 🌂 Prévoir imperméable":day.weather.tempMax>35?" — ☀️ Forte chaleur, visitez tôt":""}
              </div>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

/* -- ACTIVITY VOTE PANEL --------------------------------------------------- */
function VotePanel({ tripId, token, activities, toast, liveVotes }) {
  const [results,setResults]=useState({});const[loading,setLoading]=useState(true);const[pending,setPending]=useState({});

  // Initial load
  useEffect(()=>{(async()=>{setLoading(true);try{const d=await api.get(`/api/votes/trip/${tripId}`,token);const m={};(d||[]).forEach(r=>{m[r.activityId]=r;});setResults(m);}catch(err){toast.show("Erreur votes: "+err.message,"error");}finally{setLoading(false);}})();},[tripId]);

  // ✅ REAL-TIME: Merge incoming liveVotes from WebSocket (passed from TripDetail)
  useEffect(()=>{
    if(liveVotes && Object.keys(liveVotes).length > 0){
      setResults(prev => ({ ...prev, ...liveVotes }));
    }
  },[liveVotes]);
  const castVote=async(actId,positive)=>{
    const r=results[actId]||{positiveVotes:0,negativeVotes:0,totalVotes:0,currentUserVote:null};
    const withdrawing=r.currentUserVote===positive;
    setResults(prev=>{const cur=prev[actId]||{positiveVotes:0,negativeVotes:0,currentUserVote:null};let pos=cur.positiveVotes,neg=cur.negativeVotes;if(withdrawing){if(positive)pos=Math.max(0,pos-1);else neg=Math.max(0,neg-1);return{...prev,[actId]:{...cur,positiveVotes:pos,negativeVotes:neg,totalVotes:pos+neg,currentUserVote:null}};}if(cur.currentUserVote===true)pos=Math.max(0,pos-1);if(cur.currentUserVote===false)neg=Math.max(0,neg-1);if(positive)pos+=1;else neg+=1;return{...prev,[actId]:{...cur,positiveVotes:pos,negativeVotes:neg,totalVotes:pos+neg,currentUserVote:positive}};});
    setPending(p=>({...p,[actId]:true}));
    try{if(withdrawing)await api.delete(`/api/votes/activity/${actId}`,token);else await api.post("/api/votes",{activityId:actId,positive},token);const fresh=await api.get(`/api/votes/activity/${actId}`,token);setResults(prev=>({...prev,[actId]:fresh}));}
    catch(err){toast.show("Vote échoué: "+err.message,"error");}finally{setPending(p=>({...p,[actId]:false}));}
  };
  if(loading)return<div className="tp2-loading"><div className="tp2-spinner"/>Chargement des votes...</div>;
  if(!activities.length)return<div className="tp2-empty"><div className="tp2-empty__icon">🗳️</div><div className="tp2-empty__title">Aucune activité</div><div className="tp2-empty__sub">Ajoutez des activités pour voter.</div></div>;
  const allR=Object.values(results);const totCast=allR.reduce((s,r)=>s+(r.totalVotes||0),0);const totPos=allR.reduce((s,r)=>s+(r.positiveVotes||0),0);
  const winner=activities.map(a=>({...a,net:(results[a.id]?.positiveVotes||0)-(results[a.id]?.negativeVotes||0),has:(results[a.id]?.totalVotes||0)>0})).filter(a=>a.has).sort((a,b)=>b.net-a.net)[0];
  return(
    <div>
      {winner&&(
        <div className="tp2-vote-winner">
          <span style={{fontSize:28}}>🏆</span>
          <div><div style={{fontSize:11,color:"var(--muted)",textTransform:"uppercase",letterSpacing:".08em",marginBottom:3}}>Activité la plus populaire</div><div style={{fontFamily:"Syne,sans-serif",fontSize:18,fontWeight:900,color:"var(--navy)"}}>{winner.titre}</div></div>
          <div style={{marginLeft:"auto",textAlign:"right"}}><div style={{fontFamily:"Syne,sans-serif",fontSize:22,fontWeight:900,color:"var(--success)"}}>+{winner.net}</div><div style={{fontSize:11,color:"var(--muted)"}}>votes nets</div></div>
        </div>
      )}
      {activities.map(act=>{
        const r=results[act.id]||{positiveVotes:0,negativeVotes:0,totalVotes:0,currentUserVote:null};
        const total=r.positiveVotes+r.negativeVotes;const posW=total>0?(r.positiveVotes/total)*100:50;const negW=total>0?(r.negativeVotes/total)*100:0;const isW=winner?.id===act.id;
        return(
          <div key={act.id} className="tp2-act-vote-row" style={isW?{borderColor:"rgba(22,163,74,.25)",background:"rgba(22,163,74,.03)"}:{}}>
            <div style={{flex:1,minWidth:0}}>
              <div style={{fontWeight:700,fontSize:14,color:"var(--navy)",marginBottom:4}}>{isW&&<span style={{marginRight:6}}>🏆</span>}{act.titre}</div>
              <div style={{fontSize:12,color:"var(--muted)",display:"flex",gap:10,flexWrap:"wrap"}}>{act.lieu&&<span>📍 {act.lieu}</span>}{act.date&&<span>📅 {fmtDate(act.date)}</span>}{act.coutEstime&&<span>💰 {act.coutEstime} MAD</span>}</div>
            </div>
            <div className="tp2-vote-bar-wrap"><div className="tp2-vote-bar"><div className="tp2-vote-bar__pos" style={{width:`${posW}%`}}/><div className="tp2-vote-bar__neg" style={{width:`${negW}%`}}/></div><div className="tp2-vote-bar__total">{total} vote{total!==1?"s":""}</div></div>
            <div style={{display:"flex",gap:8}}>
              <button className={`tp2-vote-pill tp2-vote-pill--up${r.currentUserVote===true?" active":""}`} onClick={()=>!pending[act.id]&&castVote(act.id,true)} disabled={!!pending[act.id]}>👍 {r.positiveVotes}</button>
              <button className={`tp2-vote-pill tp2-vote-pill--dn${r.currentUserVote===false?" active":""}`} onClick={()=>!pending[act.id]&&castVote(act.id,false)} disabled={!!pending[act.id]}>👎 {r.negativeVotes}</button>
            </div>
          </div>
        );
      })}
      <div className="tp2-vote-summary" style={{marginTop:20}}>
        <div className="tp2-vote-stat"><div className="tp2-vote-stat__num">{activities.length}</div><div className="tp2-vote-stat__lbl">Activités</div></div>
        <div className="tp2-vote-stat"><div className="tp2-vote-stat__num">{totCast}</div><div className="tp2-vote-stat__lbl">Votes totaux</div></div>
        <div className="tp2-vote-stat"><div className="tp2-vote-stat__num">{totCast>0?Math.round((totPos/totCast)*100):0}%</div><div className="tp2-vote-stat__lbl">Taux positif</div></div>
      </div>
    </div>
  );
}


/* -- TRIP DETAIL ----------------------------------------------------------- */
function TripDetail({ trip, token, user, onBack, onTripUpdated, onTripDeleted, toast }) {
  const [activities,setActivities]=useState([]);const[participants,setParticipants]=useState([]);const[messages,setMessages]=useState([]);const[budget,setBudget]=useState(null);
  const [activeTab,setActiveTab]=useState("activities");const[loadingData,setLoadingData]=useState(true);
  const [modal,setModal]=useState(null);const[newMsg,setNewMsg]=useState("");const[sendingMsg,setSendingMsg]=useState(false);const[editing,setEditing]=useState(false);
  const [wsConnected,setWsConnected]=useState(false);
  const chatRef=useRef(null);const isOrg=trip.organisateurEmail===user.email;

  // ✅ REAL-TIME: WebSocket handlers for live sync
  // ✅ REAL-TIME: State for live vote/destVote updates from WebSocket
  const [liveVotes, setLiveVotes] = useState({});
  const [liveDestVote, setLiveDestVote] = useState(null);
  const [liveTrip, setLiveTrip] = useState(null);
  // ✅ REAL-TIME overrides (sans recharger ni sortir de la room)
  const [liveStatut, setLiveStatut] = useState(null);   // VOTING / DESTINATION_SELECTED en live
  const [liveWinner, setLiveWinner] = useState(null);   // ville gagnante en live (photo hero)
  const [deletedInfo, setDeletedInfo] = useState(null); // {by} quand l'organisateur supprime

  const wsHandlers = useMemo(() => ({
    // ✅ Messages: add incoming message, avoid duplicates
    onMessage: (msg) => {
      setMessages(prev => {
        const exists = prev.some(m => m.id === msg.id);
        return exists ? prev : [...prev, msg];
      });
    },

    // ✅ Activity votes: update liveVotes map immediately
    onVote: (voteResult) => {
      if (voteResult?.activityId) {
        setLiveVotes(prev => ({ ...prev, [voteResult.activityId]: voteResult }));
      }
    },

    // ✅ Activities: handle add/update/delete in real-time
    onActivity: (activity) => {
  if (!activity) return;
  if (activity._action === "DELETE") {
    setActivities(prev => prev.filter(a => a.id !== activity.id));
  } else if (activity._action === "UPDATE") {
    setActivities(prev => prev.map(a => a.id === activity.id ? activity : a));
  } else {
    // ADD — vérifier par id ET par titre pour éviter les doublons
    setActivities(prev => {
      const exists = prev.some(a => a.id === activity.id);
      return exists ? prev : [...prev, activity];
    });
  }
},

    // ✅ General trip updates: participant changes, status changes, deletion
    onUpdate: (update) => {
      if (!update) return;

      // Nouvel invité ajouté → apparaît dans l'équipe (côté organisateur)
      if (update.type === "PARTICIPANT") {
  setParticipants(prev => {
    const exists = prev.some(
      p => p.id === update.data?.id || p.email === update.data?.email
    );
    return exists ? prev : [...prev, update.data];
  });
}

      // Invité a accepté / refusé → statut mis à jour live dans la liste d'équipe
      if (update.type === "PARTICIPANT_STATUS" && update.data) {
        setParticipants(prev => {
          const exists = prev.some(p => p.id === update.data.id || p.email === update.data.email);
          return exists
            ? prev.map(p => (p.id === update.data.id || p.email === update.data.email) ? { ...p, ...update.data } : p)
            : [...prev, update.data];
        });
      }

      // L'organisateur a ouvert le vote → accès au vote live, sans refresh
      if (update.type === "VOTING_STARTED") {
        setLiveStatut("VOTING");
      }

      // Destination sélectionnée → bascule live + photo de la ville gagnante
      if (update.type === "DESTINATION_SELECTED") {
        setLiveStatut("DESTINATION_SELECTED");
        if (update.gagnante) setLiveWinner(update.gagnante);
        // Resynchroniser le voyage côté parent (liste "Mes voyages")
        api.get(`/api/trips/${trip.id}`, token)
          .then(t => onTripUpdated && onTripUpdated(t))
          .catch(() => {});
      }

      // L'organisateur a supprimé la room → message + retour propre
      if (update.type === "TRIP_DELETED") {
        setDeletedInfo({ by: update.organisateurNom || "l'organisateur", titre: update.titre });
      }
    },

    // ✅ Destination votes: résultats agrégés live + ville en tête (photo hero)
    onDestVote: (data) => {
      if (!data) return;
      setLiveDestVote(data);
      // Détermine la ville gagnante / en tête pour la photo du hero
      let winner = data.gagnante;
      if (!winner && Array.isArray(data.results) && data.results.length) {
        const sorted = [...data.results].sort((a, b) => (b.votes || 0) - (a.votes || 0));
        if ((sorted[0]?.votes || 0) > 0) winner = sorted[0].destination;
      }
      if (winner) setLiveWinner(winner);
    }
  }), [trip.id, token]);

  // Pass a stable ref to avoid WebSocket reconnects on every render
  const wsHandlersRef = useRef(wsHandlers);
  useEffect(()=>{ wsHandlersRef.current = wsHandlers; }, [wsHandlers]);
  
  // Stable wrapper that always calls the latest handlers
  const stableHandlers = useMemo(() => ({
    onMessage: (...args) => wsHandlersRef.current.onMessage?.(...args),
    onVote: (...args) => wsHandlersRef.current.onVote?.(...args),
    onActivity: (...args) => wsHandlersRef.current.onActivity?.(...args),
    onUpdate: (...args) => wsHandlersRef.current.onUpdate?.(...args),
    onDestVote: (...args) => wsHandlersRef.current.onDestVote?.(...args),
  }), []); // Empty deps = stable forever, but always delegates to latest handler

  useTripWebSocket(trip.id, token, stableHandlers);

  // ✅ IMPROVED: Parallel API calls for faster loading
  const loadAll=useCallback(async()=>{
    setLoadingData(true);
    try{
      const[acts,parts,msgs]=await Promise.all([
        api.get(`/api/trips/${trip.id}/activities`,token),
        api.get(`/api/trips/${trip.id}/participants`,token),
        api.get(`/api/messages/trip/${trip.id}`,token)
      ]);
      setActivities(acts||[]);
      setParticipants(parts||[]);
      setMessages(msgs||[]);
      // Load budget in parallel (non-blocking)
      api.get(`/api/budgets/trip/${trip.id}`,token).then(bgt=>setBudget(bgt)).catch(()=>null);
    }
    catch(err){toast.show("Erreur: "+err.message,"error");}
    finally{setLoadingData(false);}
  },[trip.id,token]);

  useEffect(()=>{loadAll();},[loadAll]);
  useEffect(()=>{if(chatRef.current)chatRef.current.scrollTop=chatRef.current.scrollHeight;},[messages]);
  useEffect(()=>{if(trip.multiDestination&&trip.statut!=="DESTINATION_SELECTED")setActiveTab("destVote");else setActiveTab("activities");},[trip.id]);

  // ✅ REAL-TIME : si l'organisateur supprime la room pendant qu'on y est,
  // on affiche un message puis on retourne proprement à "Mes voyages" (sans crash).
  useEffect(()=>{
    if(!deletedInfo) return;
    toast.show(`Ce voyage a été supprimé par ${deletedInfo.by}.`,"info");
    const t=setTimeout(()=>{ onTripDeleted ? onTripDeleted(trip.id) : onBack(); },3500);
    return ()=>clearTimeout(t);
  },[deletedInfo]);

  const deleteActivity=async id=>{if(!confirm("Supprimer cette activité ?"))return;try{await api.delete(`/api/trips/${trip.id}/activities/${id}`,token);setActivities(a=>a.filter(x=>x.id!==id));toast.show("Activité supprimée","success");}catch(err){toast.show(err.message,"error");}};
  const deleteTrip=async()=>{if(!confirm(`Supprimer le voyage "${trip.titre}" ?\n\nToutes les activités, participants et messages seront supprimés.`))return;try{await api.delete(`/api/trips/${trip.id}`,token);toast.show("Voyage supprimé ✓","success");onTripDeleted(trip.id);}catch(err){toast.show("Erreur: "+err.message,"error");}};
  const respondInvite=async action=>{try{const d=await api.put(`/api/trips/${trip.id}/${action}`,{},token);toast.show(action==="accept"?"Invitation acceptée ! 🎉":"Invitation refusée.","success");onTripUpdated(d);}catch(err){toast.show(err.message,"error");}};
  const sendMessage=async e=>{e.preventDefault();if(!newMsg.trim())return;setSendingMsg(true);
  const msgContent=newMsg;setNewMsg(""); // Clear immediately for better UX
  try{
    // ✅ WebSocket will broadcast the message to all participants
    // We still do HTTP POST for persistence, WebSocket handles real-time delivery
    await api.post("/api/messages/send",{tripId:trip.id,contenu:msgContent},token);
    // Message will come back via WebSocket - no need to add manually
    // But as fallback if WebSocket not connected, add it here
  }catch(err){setNewMsg(msgContent);toast.show(err.message,"error");}finally{setSendingMsg(false);}};
  const addDepense=async()=>{const amt=parseFloat(prompt("Montant de la dépense (MAD):")||"");if(!amt||isNaN(amt))return;try{const d=await api.put(`/api/budgets/trip/${trip.id}/depense?montant=${amt}`,{},token);setBudget(d);toast.show(`${amt} MAD ajouté`,"success");}catch(err){toast.show(err.message,"error");}};

  const myPart=participants.find(p=>p.email===user.email);const hasPending=myPart?.statut==="PENDING";
  // ✅ valeurs live : statut & ville gagnante reflètent le temps réel sans refresh
  const curStatut=liveStatut||trip.statut;
  const effectiveDest=liveWinner||trip.destinationGagnante||trip.destination;
  const canShowActs=!trip.multiDestination||curStatut==="DESTINATION_SELECTED";
  // voyage "fusionné" passé aux sous-panneaux pour propager le statut live
  const liveTripObj={...trip,statut:curStatut,destinationGagnante:liveWinner||trip.destinationGagnante,destination:effectiveDest};
  // photo de la room (partie navy) = ville gagnante, change automatiquement en live
  const heroPhoto=getDestPhoto(effectiveDest);
  const heroStyle=heroPhoto?{backgroundImage:`linear-gradient(135deg, rgba(14,24,41,.82), rgba(23,32,53,.72) 50%, rgba(23,90,90,.62)), url('${heroPhoto}')`,backgroundSize:"cover",backgroundPosition:"center"}:undefined;

  const tabs=[
    ...(trip.multiDestination?[{id:"destVote",label:"🗳️ Vote Destination"}]:[]),
    ...(canShowActs?[{id:"activities",label:"Activités",count:activities.length}]:[]),
    {id:"participants",label:"Équipe",count:participants.length},{id:"messages",label:"💬 Chat",count:messages.length,realtime:true},
    {id:"weather",label:"🌤️ Météo"},
    ...(canShowActs?[{id:"map",label:"🗺️ Carte"},{id:"itinerary",label:"📅 Itinéraire"},{id:"votes",label:"🗳️ Votes",count:activities.length}]:[]),
    {id:"budget",label:"💰 Budget"},
  ];

  // ✅ Écran "voyage supprimé" (affiché en live à l'invité)
  if(deletedInfo){
    return(
      <div>
        <button className="tp2-back" onClick={onBack}>← Retour à mes voyages</button>
        <div className="tp2-empty" style={{padding:"80px 20px"}}>
          <div className="tp2-empty__icon">🗑️</div>
          <div className="tp2-empty__title">Voyage supprimé</div>
          <div className="tp2-empty__sub">Le voyage « {deletedInfo.titre||trip.titre} » a été supprimé par {deletedInfo.by}. Vous allez être redirigé vers vos voyages.</div>
          <button className="btn btn-gold" style={{marginTop:16}} onClick={()=>onTripDeleted?onTripDeleted(trip.id):onBack()}>Retour à mes voyages</button>
        </div>
      </div>
    );
  }

  return(
    <div>
      {editing&&<TripModal trip={trip} token={token} onClose={()=>setEditing(false)} onDone={u=>{onTripUpdated(u);setEditing(false);toast.show("Voyage modifié !","success");}}/>}
      {modal?.type==="activity"&&<ActivityModal tripId={trip.id} activity={modal.data} token={token} destination={effectiveDest} onClose={()=>setModal(null)} onDone={(act, isBulk)=>{
  if(modal.data) {
    setActivities(a=>a.map(x=>x.id===act.id?act:x));
  } else if(isBulk) {
    // bulk: act est un array → le WebSocket va tout broadcaster, on ne touche pas le state
  }
  // sinon: ajout simple → aussi laissé au WebSocket
  setModal(null);
  toast.show(modal.data?"Modifiée !":"Ajoutée !","success");
}}/>}
      {modal?.type==="invite"&&<InviteModal tripId={trip.id} token={token} onClose={()=>setModal(null)} onDone={p=>{setModal(null);toast.show("Invitation envoyée !","success");}}/>}
      {modal?.type==="budget"&&<BudgetModal tripId={trip.id} token={token} onClose={()=>setModal(null)} onDone={b=>{setBudget(b);setModal(null);toast.show("Budget enregistré !","success");}}/>}

      <button className="tp2-back" onClick={onBack}>← Retour à mes voyages</button>

      {hasPending&&(
        <div className="tp2-invite-banner">
          <div><div className="tp2-invite-banner__text">Vous avez été invité à ce voyage !</div><div className="tp2-invite-banner__sub">Voulez-vous rejoindre "{trip.titre}" ?</div></div>
          <div className="tp2-invite-banner__btns">
            <button className="btn btn-ghost btn-sm" onClick={()=>respondInvite("refuse")}>✕ Refuser</button>
            <button className="btn btn-gold btn-sm" onClick={()=>respondInvite("accept")}>✓ Accepter</button>
          </div>
        </div>
      )}

      <div className="tp2-detail-hero" style={heroStyle}>
        <div className="tp2-detail-hero__top">
          <div>
            <div className="tp2-detail-hero__dest">
              {effectiveDest}
              {trip.multiDestination&&curStatut!=="DESTINATION_SELECTED"&&<span style={{fontSize:14,fontWeight:400,color:"rgba(255,255,255,.5)",marginLeft:12}}>({trip.destinations?.join(" / ")})</span>}
            </div>
            <div className="tp2-detail-hero__title">{trip.titre}</div>
            {trip.description&&<div style={{color:"rgba(255,255,255,.55)",fontSize:14,maxWidth:500,lineHeight:1.6}}>{trip.description}</div>}
            {trip.multiDestination&&(
              <div style={{marginTop:12}}>
                {curStatut==="VOTING"&&<span style={{background:"rgba(201,151,58,.25)",color:"var(--gold)",padding:"5px 14px",borderRadius:100,fontSize:12,fontWeight:700}}>🗳️ Vote en cours</span>}
                {curStatut==="DESTINATION_SELECTED"&&<span style={{background:"rgba(22,163,74,.25)",color:"#4ade80",padding:"5px 14px",borderRadius:100,fontSize:12,fontWeight:700}}>✅ Destination sélectionnée</span>}
                {curStatut==="PLANNING"&&<span style={{background:"rgba(255,255,255,.1)",color:"rgba(255,255,255,.75)",padding:"5px 14px",borderRadius:100,fontSize:12,fontWeight:700}}>📋 En planification</span>}
              </div>
            )}
          </div>
          {isOrg&&(
            <div className="tp2-detail-hero__actions">
              <button className="btn btn-outline btn-sm" onClick={()=>setEditing(true)}>✎ Modifier</button>
              <button onClick={deleteTrip} style={{padding:"8px 18px",borderRadius:100,border:"none",background:"#dc2626",color:"white",fontSize:13,fontWeight:700,cursor:"pointer",display:"flex",alignItems:"center",gap:6,fontFamily:"inherit",boxShadow:"0 4px 14px rgba(220,38,38,.35)"}}>
                🗑 Supprimer
              </button>
            </div>
          )}
        </div>
        <div className="tp2-detail-hero__meta">
          {[["Départ",fmtDate(trip.dateDebut)],["Retour",fmtDate(trip.dateFin)],["Organisateur",trip.organisateurNom],["Budget",trip.budgetEstime?trip.budgetEstime.toLocaleString()+" MAD":"-"]].map(([l,v])=>(
            <div key={l} className="tp2-detail-hero__meta-item"><div className="tp2-detail-hero__meta-lbl">{l}</div><div className="tp2-detail-hero__meta-val">{v}</div></div>
          ))}
        </div>
      </div>

      <div className="tp2-tabs">
        {tabs.map(t=>(
          <button key={t.id} className={`tp2-tab${activeTab===t.id?" active":""}`} onClick={()=>setActiveTab(t.id)}>
            {t.label}{t.count!=null&&<span className="tp2-tab-badge">{t.count}</span>}
            {t.realtime&&<span title="Temps réel actif" style={{width:6,height:6,borderRadius:"50%",background:"#16a34a",display:"inline-block",marginLeft:4,animation:"tp2Pulse 2s infinite"}}/>}
          </button>
        ))}
      </div>

      {loadingData?<div className="tp2-loading"><div className="tp2-spinner"/>Chargement...</div>:(
        <>
          {activeTab==="destVote"&&<div className="tp2-panel"><div className="tp2-panel__head"><div className="tp2-panel__title">🗳️ Vote de Destination</div></div><div className="tp2-panel__body"><DestVotePanel trip={liveTripObj} token={token} user={user} toast={toast} onTripUpdated={onTripUpdated} liveDestVote={liveDestVote}/></div></div>}

          {activeTab==="activities"&&(
            <div className="tp2-panel">
              <div className="tp2-panel__head"><div className="tp2-panel__title">📅 Activités à {effectiveDest}</div><button className="btn btn-gold btn-sm" onClick={()=>setModal({type:"activity"})}>+ Ajouter</button></div>
              <div className="tp2-panel__body">
                {!activities.length?<div className="tp2-empty"><div className="tp2-empty__icon">🎯</div><div className="tp2-empty__title">Aucune activité</div><div className="tp2-empty__sub">Ajoutez des activités pour construire votre programme.</div></div>
                :activities.map(act=>(
                  <div key={act.id} className="tp2-act-item">
                    <div className="tp2-act-dot"/>
                    <div className="tp2-act-info">
                      <div className="tp2-act-name">{act.titre}</div>
                      <div className="tp2-act-meta">{act.date&&<span>📅 {fmtDate(act.date)}</span>}{act.heure&&<span>🕐 {act.heure}</span>}{act.lieu&&<span>📍 {act.lieu}</span>}{act.coutEstime&&<span>💰 {act.coutEstime} MAD</span>}{act.proposeurNom&&<span>👤 {act.proposeurNom}</span>}{act.latitude&&<span>📌 GPS</span>}</div>
                      {act.description&&<div style={{fontSize:12,color:"var(--muted)",marginTop:5}}>{act.description}</div>}
                    </div>
                    {(isOrg||act.proposeurNom===user.nom)&&(
                      <div className="tp2-act-actions">
                        <button className="btn btn-ghost btn-sm" onClick={()=>setModal({type:"activity",data:act})}>✎</button>
                        <button className="btn btn-danger btn-sm" onClick={()=>deleteActivity(act.id)}>🗑</button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab==="participants"&&(
            <div className="tp2-panel">
              <div className="tp2-panel__head"><div className="tp2-panel__title">👥 Équipe ({participants.length})</div>{isOrg&&<button className="btn btn-gold btn-sm" onClick={()=>setModal({type:"invite"})}>+ Inviter</button>}</div>
              <div className="tp2-panel__body">
                <div className="tp2-participant">
                  <div className="tp2-participant__avatar" style={{background:"var(--gold)"}}>{(trip.organisateurNom?.[0]||"O").toUpperCase()}</div>
                  <div className="tp2-participant__info"><div className="tp2-participant__name">{trip.organisateurNom}</div><div className="tp2-participant__email">{trip.organisateurEmail}</div></div>
                  <span className="tp2-status tp2-status-org">Organisateur</span>
                </div>
                {participants.map(p=>(
                  <div key={p.id} className="tp2-participant">
                    <div className="tp2-participant__avatar" style={{background:getColor(p.nom)}}>{initials(p.nom,p.prenom)}</div>
                    <div className="tp2-participant__info"><div className="tp2-participant__name">{p.prenom} {p.nom}</div><div className="tp2-participant__email">{p.email}</div></div>
                    <span className={`tp2-status tp2-status-${p.statut==="ACCEPTED"?"acc":p.statut==="PENDING"?"pen":"ref"}`}>{p.statut==="ACCEPTED"?"Accepté":p.statut==="PENDING"?"En attente":"Refusé"}</span>
                  </div>
                ))}
                {!participants.length&&<div className="tp2-empty" style={{padding:"40px 0"}}><div className="tp2-empty__icon">👥</div><div className="tp2-empty__title">Aucun participant</div><div className="tp2-empty__sub">{isOrg?"Invitez des amis à collaborer !":"L'organisateur peut inviter des participants."}</div></div>}
              </div>
            </div>
          )}

          {activeTab==="messages"&&(
            <div className="tp2-panel">
              <div className="tp2-panel__head"><div className="tp2-panel__title">💬 Chat de groupe</div></div>
              <div className="tp2-chat">
                <div className="tp2-chat__msgs" ref={chatRef}>
                  {!messages.length&&<div style={{textAlign:"center",color:"var(--muted)",padding:40,fontSize:14}}>Aucun message. Commencez la conversation !</div>}
                  {messages.map((msg,i)=>{
                    const isOwn=msg.expediteurNom===user.nom||msg.expediteurNom===(user.prenom+" "+user.nom);
                    return(
                      <div key={msg.id||i} className={`tp2-chat__msg${isOwn?" tp2-chat__msg--own":""}`}>
                        <div className="tp2-chat__av">{(msg.expediteurNom?.[0]||"?").toUpperCase()}</div>
                        <div>
                          <div className="tp2-chat__bubble"><div className="tp2-chat__sender">{msg.expediteurNom}</div><div className="tp2-chat__text">{msg.contenu}</div></div>
                          <div className="tp2-chat__time">{msg.dateEnvoi?new Date(msg.dateEnvoi).toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"}):""}</div>
                        </div>
                      </div>
                    );
                  })}
                </div>
                <form className="tp2-chat__input-row" onSubmit={sendMessage}>
                  <input className="tp2-chat__input" value={newMsg} onChange={e=>setNewMsg(e.target.value)} placeholder="Écrire un message…" disabled={sendingMsg}/>
                  <button type="submit" className="tp2-chat__send" disabled={sendingMsg||!newMsg.trim()}>{sendingMsg?<span className="tp2-spinner" style={{borderTopColor:"white"}}/>:"➤"}</button>
                </form>
              </div>
            </div>
          )}

          {activeTab==="weather"&&<div className="tp2-panel"><div className="tp2-panel__head"><div className="tp2-panel__title">🌤️ Météo du voyage</div></div><div className="tp2-panel__body"><WeatherPanel trip={liveTripObj}/></div></div>}
          {activeTab==="map"&&<div className="tp2-panel"><div className="tp2-panel__head"><div className="tp2-panel__title">🗺️ Carte des activités</div></div><div className="tp2-panel__body"><MapPanel activities={activities} destination={effectiveDest}/></div></div>}
          {activeTab==="itinerary"&&<div className="tp2-panel"><div className="tp2-panel__head"><div className="tp2-panel__title">📅 Itinéraire automatique</div></div><div className="tp2-panel__body"><ItineraryPanel trip={liveTripObj} activities={activities} toast={toast}/></div></div>}
          {activeTab==="votes"&&<div className="tp2-panel"><div className="tp2-panel__head"><div className="tp2-panel__title">🗳️ Votes activités</div><div style={{fontSize:12,color:"var(--muted)"}}>👍 / 👎 · cliquez pour retirer</div></div><div className="tp2-panel__body"><VotePanel tripId={trip.id} token={token} activities={activities} toast={toast} liveVotes={liveVotes}/></div></div>}

          {activeTab==="budget"&&(
            <div className="tp2-panel">
              <div className="tp2-panel__head"><div className="tp2-panel__title">💰 Budget</div>
                {isOrg&&!budget&&<button className="btn btn-gold btn-sm" onClick={()=>setModal({type:"budget"})}>+ Définir</button>}
                {budget&&<button className="btn btn-ghost btn-sm" onClick={addDepense}>+ Dépense</button>}
              </div>
              <div className="tp2-panel__body">
                {!budget?<div className="tp2-empty" style={{padding:"40px 0"}}><div className="tp2-empty__icon">💳</div><div className="tp2-empty__title">Aucun budget</div><div className="tp2-empty__sub">{isOrg?"Créez un plan budgétaire.":"L'organisateur n'a pas encore défini de budget."}</div></div>
                :(
                  <>
                    <div style={{marginBottom:24}}>
                      <div style={{fontSize:12,color:"var(--muted)",marginBottom:4,textTransform:"uppercase",letterSpacing:".06em"}}>Budget total</div>
                      <div className="tp2-budget-total">{budget.montantTotal?.toLocaleString()} MAD</div>
                      <div className="tp2-budget-bar"><div className="tp2-budget-bar__fill" style={{width:`${Math.min(100,(budget.depenseActuelle/budget.montantTotal)*100)}%`}}/></div>
                      <div style={{display:"flex",justifyContent:"space-between",fontSize:13}}>
                        <span style={{color:"var(--error)",fontWeight:600}}>Dépensé : {budget.depenseActuelle?.toLocaleString()} MAD</span>
                        <span style={{color:"var(--success)",fontWeight:600}}>Restant : {budget.resteADepenser?.toLocaleString()} MAD</span>
                      </div>
                    </div>
                    <div className="tp2-budget-cats">
                      {[["✈️","Transport",budget.transport],["🏨","Hébergement",budget.hebergement],["🎯","Activités",budget.activites],["🍽️","Nourriture",budget.nourriture]].map(([icon,label,val])=>(
                        <div key={label} className="tp2-budget-cat"><div className="tp2-budget-cat__icon">{icon}</div><div className="tp2-budget-cat__label">{label}</div><div className="tp2-budget-cat__value">{val?.toLocaleString()} MAD</div></div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

/* -- AI PLANNER (REAL AI via Groq API) ------------------------------------- */
function AIPlanner({ token, toast, selectedDestination }) {
  const [loading,setLoading]=useState(false);
  const [result,setResult]=useState(null);
  const [streamText,setStreamText]=useState("");
  const [form,setForm]=useState({
    destination: selectedDestination || "Marrakech",
    days:3, people:2, budget:"medium", interests:[], startHour:"08:00", travelType:"couple"
  });

  const interests=["Culture & Histoire","Gastronomie","Aventure","Photographie","Nature","Shopping","Architecture","Vie locale","Relaxation","Sport"];
  const travelTypes=["solo","couple","famille","amis","affaires"];
  const toggleI=i=>setForm(f=>({...f,interests:f.interests.includes(i)?f.interests.filter(x=>x!==i):[...f.interests,i]}));

  const dests=["Marrakech","Fes","Casablanca","Tanger","Rabat","Agadir","Chefchaouen","Sahara","Essaouira","Merzouga","Ouarzazate","AitBenhaddou","ElJadida"];
  const destLabels={"Fes":"Fès","ElJadida":"El Jadida","AitBenhaddou":"Aït Benhaddou"};
  const getDestLabel=d=>destLabels[d]||d;

  // ✅ REAL AI: Call backend which calls Groq API (LLaMA 3.1 70B)
  const generate = async () => {
    if(!token){toast.show("Connectez-vous pour utiliser l'IA Planner","error");return;}
    setLoading(true);setResult(null);setStreamText("⏳ L'IA analyse vos préférences...");
    
    const messages=[
      {text:"🧠 Génération de votre itinéraire personnalisé...",delay:0},
      {text:"🗺️ Analyse des points d'intérêt de "+form.destination+"...",delay:1200},
      {text:"💡 Optimisation selon votre budget...",delay:2400},
      {text:"✨ Finalisation de votre itinéraire IA...",delay:3600},
    ];
    
    let msgIdx=0;
    const interval=setInterval(()=>{
      if(msgIdx<messages.length){setStreamText(messages[msgIdx].text);msgIdx++;}
    },1200);
    
    try {
      // Call real AI backend endpoint
      const response = await api.post("/api/ai/plan", {
        destination: form.destination,
        days: form.days,
        people: form.people,
        budget: form.budget,
        interests: JSON.stringify(form.interests),
        startHour: form.startHour,
        travelType: form.travelType
      }, token);
      
      clearInterval(interval);
      setResult(response);
      toast.show("✨ Itinéraire IA généré avec succès !","success");
    } catch(err) {
      clearInterval(interval);
      toast.show("Erreur IA: "+err.message,"error");
    } finally {
      setLoading(false);
      setStreamText("");
    }
  };

  const getCategoryIcon=(cat)=>({
    culture:"🏛️",gastronomie:"🍴",nature:"🌿",shopping:"🛍️",
    adventure:"🧗",detente:"♨️",relax:"☕",default:"📍"
  }[cat]||"📍");

  const getCategoryColor=(cat)=>({
    culture:"rgba(124,58,237,.1)",gastronomie:"rgba(201,151,58,.1)",
    nature:"rgba(27,107,107,.1)",shopping:"rgba(14,165,233,.1)",
    adventure:"rgba(220,38,38,.1)",detente:"rgba(22,163,74,.1)"
  }[cat]||"rgba(14,24,41,.05)");

  if(result) return (
    <div>
      <button className="tp2-back" onClick={()=>setResult(null)}>← Planifier un autre voyage</button>
      
      {result.model && (
        <div style={{background:"linear-gradient(135deg,rgba(124,58,237,.08),rgba(201,151,58,.08))",border:"1px solid rgba(124,58,237,.2)",borderRadius:"var(--r-sm)",padding:"10px 16px",marginBottom:20,display:"flex",alignItems:"center",gap:10,fontSize:13}}>
          <span style={{fontSize:16}}>🤖</span>
          <span style={{color:"var(--navy)",fontWeight:600}}>Généré par IA — </span>
          <span style={{color:"var(--muted)"}}>{result.model}</span>
          {result.aiGenerated&&<span style={{marginLeft:"auto",background:"rgba(22,163,74,.1)",color:"#16a34a",padding:"2px 10px",borderRadius:100,fontSize:11,fontWeight:700}}>✓ IA Réelle</span>}
        </div>
      )}
      
      <div style={{background:"linear-gradient(135deg,var(--navy),var(--navy-mid),var(--teal))",borderRadius:"var(--r-lg)",padding:44,color:"white",marginBottom:28,position:"relative",overflow:"hidden"}}>
        <div style={{position:"absolute",right:44,top:"50%",transform:"translateY(-50%)",fontSize:100,color:"rgba(201,151,58,.08)",lineHeight:1}}>✦</div>
        <span style={{fontSize:11,fontWeight:700,textTransform:"uppercase",letterSpacing:"1.5px",color:"var(--gold)",marginBottom:10,display:"block"}}>✦ Itinéraire IA Personnalisé</span>
        <div style={{fontFamily:"Syne,sans-serif",fontSize:30,fontWeight:900,marginBottom:10}}>{result.title||"Votre Voyage au Maroc"}</div>
        <div style={{color:"rgba(255,255,255,.65)",fontSize:15,marginBottom:20}}>{result.summary}</div>
        {result.highlights&&<div style={{display:"flex",gap:10,flexWrap:"wrap"}}>{result.highlights.map((h,i)=><span key={i} style={{background:"rgba(201,151,58,.2)",color:"var(--gold-l)",padding:"5px 14px",borderRadius:100,fontSize:13}}>✦ {h}</span>)}</div>}
      </div>

      <div className="tp2-ai-stats">
        <div className="tp2-ai-stat"><div style={{fontSize:24}}>🗓️</div><div className="tp2-ai-stat__num">{form.days}</div><div className="tp2-ai-stat__lbl">Jours</div></div>
        <div className="tp2-ai-stat"><div style={{fontSize:24}}>👥</div><div className="tp2-ai-stat__num">{form.people}</div><div className="tp2-ai-stat__lbl">Voyageurs</div></div>
        <div className="tp2-ai-stat"><div style={{fontSize:24}}>📍</div><div className="tp2-ai-stat__num" style={{fontSize:16}}>{getDestLabel(form.destination)}</div><div className="tp2-ai-stat__lbl">Destination</div></div>
        <div className="tp2-ai-stat"><div style={{fontSize:24}}>🎒</div><div className="tp2-ai-stat__num" style={{fontSize:14,textTransform:"capitalize"}}>{form.travelType}</div><div className="tp2-ai-stat__lbl">Type</div></div>
        {result.totalBudgetEstimate&&<div className="tp2-ai-stat"><div style={{fontSize:24}}>💰</div><div className="tp2-ai-stat__num" style={{fontSize:13}}>{result.totalBudgetEstimate}</div><div className="tp2-ai-stat__lbl">Budget total</div></div>}
      </div>

      {result.days?.map(day=>(
        <div key={day.day} className="tp2-ai-card">
          <div className="tp2-ai-card__head">
            <div className="tp2-ai-card__num">{day.day}</div>
            <div style={{flex:1}}>
              <div className="tp2-ai-card__title">{day.title}</div>
              {day.theme&&<div style={{fontSize:12,color:"var(--gold)",marginTop:3}}>🎯 {day.theme}</div>}
            </div>
            {day.dailyBudget&&<div style={{fontSize:12,color:"var(--muted)",background:"var(--gold-pale)",padding:"4px 12px",borderRadius:100}}>💰 {day.dailyBudget}</div>}
          </div>
          <div className="tp2-ai-card__body">
            {(!day.activities || day.activities.length === 0) && (
              <div style={{padding:16,textAlign:"center",color:"var(--muted)",fontSize:13}}>
                <span style={{fontSize:20}}>📅</span>
                <div style={{marginTop:4}}>Activités en cours de chargement...</div>
              </div>
            )}
            {day.activities?.map((act,i)=>(
              <div key={i} className="tp2-ai-act" style={{background:getCategoryColor(act.category)}}>
                <div className="tp2-ai-act__time">{act.time}</div>
                <div style={{flex:1}}>
                  <div style={{fontWeight:700,fontSize:14,color:"var(--navy)",display:"flex",alignItems:"center",gap:6}}>
                    <span>{getCategoryIcon(act.category)}</span>
                    {act.activity}
                  </div>
                  {act.lieu&&<div style={{fontSize:12,color:"var(--muted)",marginTop:1}}>📍 {act.lieu}</div>}
                  <div style={{fontSize:12,color:"var(--muted)",marginTop:2,display:"flex",gap:12}}>
                    {act.duration&&<span>⏱ {act.duration}</span>}
                    {act.cost&&<span>💰 {act.cost}</span>}
                  </div>
                  {act.tip&&<div style={{fontSize:12,color:"var(--teal)",marginTop:4,fontStyle:"italic",background:"rgba(27,107,107,.06)",padding:"4px 8px",borderRadius:6}}>💡 {act.tip}</div>}
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}

      {result.practicalInfo&&(
        <div className="tp2-panel" style={{marginTop:24}}>
          <div className="tp2-panel__head"><div className="tp2-panel__title">📋 Informations pratiques</div></div>
          <div className="tp2-panel__body">
            <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(200px,1fr))",gap:16}}>
              {Object.entries(result.practicalInfo).map(([k,v])=>(
                <div key={k} style={{background:"var(--off)",borderRadius:"var(--r-sm)",padding:14,border:"1px solid var(--border2)"}}>
                  <div style={{fontSize:11,fontWeight:700,textTransform:"uppercase",color:"var(--muted)",marginBottom:6}}>{k}</div>
                  <div style={{fontSize:13,color:"var(--navy)",fontWeight:600}}>{v}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div style={{maxWidth:720,margin:"0 auto"}}>
      {selectedDestination&&(
        <div className="tp2-alert tp2-alert-gold" style={{marginBottom:20}}>
          Destination pré-sélectionnée depuis <strong>Top Destinations</strong> : <strong>{getDestLabel(selectedDestination)}</strong>. Complétez les autres champs et générez votre itinéraire !
        </div>
      )}
      
      <div className="tp2-panel">
        <div className="tp2-panel__head">
          <div>
            <div className="tp2-panel__title">🤖 Planificateur IA — Maroc</div>
            <div style={{fontSize:12,color:"var(--muted)",marginTop:4}}>Propulsé par LLaMA 3.1 70B via Groq • Génération dynamique et personnalisée</div>
          </div>
        </div>
        <div className="tp2-panel__body">
          <div className="tp2-form-group">
            <label className="tp2-form-label">Destination</label>
            <div className="tp2-form-select-wrap">
              <select className="tp2-form-input tp2-form-select" value={form.destination} onChange={e=>setForm(f=>({...f,destination:e.target.value}))}>
                {dests.map(d=><option key={d} value={d}>{getDestLabel(d)}</option>)}
              </select>
            </div>
          </div>
          <div className="tp2-form-row">
            <div className="tp2-form-group">
              <label className="tp2-form-label">Nombre de jours</label>
              <input className="tp2-form-input" type="number" min={1} max={14} value={form.days} onChange={e=>setForm(f=>({...f,days:parseInt(e.target.value)||3}))}/>
            </div>
            <div className="tp2-form-group">
              <label className="tp2-form-label">Voyageurs</label>
              <input className="tp2-form-input" type="number" min={1} max={20} value={form.people} onChange={e=>{
                const n=parseInt(e.target.value)||1;
                // ✅ Auto-select travel type based on group size (unless business)
                const autoType = form.travelType==="affaires" ? "affaires"
                  : n===1 ? "solo" : n===2 ? "couple" : "famille";
                setForm(f=>({...f,people:n,travelType:autoType}));
              }}/>
            </div>
          </div>
          <div className="tp2-form-row">
            <div className="tp2-form-group">
              <label className="tp2-form-label">Budget</label>
              <div className="tp2-form-select-wrap">
                <select className="tp2-form-input tp2-form-select" value={form.budget} onChange={e=>setForm(f=>({...f,budget:e.target.value}))}>
                  <option value="low">Économique (&lt;200 MAD/j)</option>
                  <option value="medium">Moyen (200-500 MAD/j)</option>
                  <option value="high">Luxe (500+ MAD/j)</option>
                </select>
              </div>
            </div>
            <div className="tp2-form-group">
              <label className="tp2-form-label">Type de voyage</label>
              <div className="tp2-form-select-wrap">
                <select className="tp2-form-input tp2-form-select" value={form.travelType} onChange={e=>setForm(f=>({...f,travelType:e.target.value}))}>
                  <option value="solo">Solo</option>
                  <option value="couple">En couple</option>
                  <option value="famille">En famille</option>
                  <option value="amis">Entre amis</option>
                  <option value="affaires">Affaires</option>
                </select>
              </div>
            </div>
          </div>
          <div className="tp2-form-group">
            <label className="tp2-form-label">⏰ Heure de début</label>
            <input type="time" className="tp2-form-input" value={form.startHour} onChange={e=>setForm(f=>({...f,startHour:e.target.value}))} style={{fontSize:15,fontWeight:700}}/>
          </div>
          <div className="tp2-form-group">
            <label className="tp2-form-label">Centres d'intérêt <span style={{fontSize:11,color:"var(--muted)",fontWeight:400}}>(influence les recommandations IA)</span></label>
            <div style={{display:"flex",flexWrap:"wrap",gap:8,marginTop:8}}>
              {interests.map(i=>(
                <button key={i} type="button" onClick={()=>toggleI(i)} className={`tp2-interest-pill${form.interests.includes(i)?" active":""}`}>{i}</button>
              ))}
            </div>
          </div>
          {loading&&(
            <div style={{background:"linear-gradient(135deg,rgba(124,58,237,.05),rgba(201,151,58,.05))",border:"1px solid rgba(124,58,237,.15)",borderRadius:"var(--r-sm)",padding:"20px",marginBottom:16,textAlign:"center"}}>
              <div style={{display:"flex",justifyContent:"center",marginBottom:12}}>
                <span className="tp2-spinner" style={{borderTopColor:"var(--gold)",width:28,height:28,borderWidth:3}}/>
              </div>
              <div style={{fontSize:14,color:"var(--navy)",fontWeight:600,marginBottom:4}}>{streamText||"Génération en cours..."}</div>
              <div style={{fontSize:12,color:"var(--muted)"}}>LLaMA 3.1 70B analyse vos préférences en temps réel</div>
            </div>
          )}
          <button className="btn btn-navy" onClick={generate} disabled={loading} style={{width:"100%",justifyContent:"center",padding:"14px",fontSize:16,borderRadius:"var(--r-md)"}}>
            {loading?<><span className="tp2-spinner" style={{borderTopColor:"white"}}/>Génération IA en cours…</>:"🤖 Générer l'itinéraire avec l'IA"}
          </button>
          <div style={{textAlign:"center",marginTop:12,fontSize:12,color:"var(--muted)"}}>
            ✦ Chaque itinéraire est unique • Propulsé par LLaMA 3.1 70B (Groq)
          </div>
        </div>
      </div>
    </div>
  );
}

/* -- FOOTER MODALS --------------------------------------------------------- */
function FooterModal({ title, onClose, children }) {
  useEffect(()=>{ document.body.style.overflow="hidden"; return()=>{ document.body.style.overflow=""; }; },[]);
  return(
    <div className="tp2-modal-overlay" onClick={e=>e.target===e.currentTarget&&onClose()} style={{zIndex:600}}>
      <div className="tp2-modal" style={{maxWidth:600}}>
        <div className="tp2-modal__head"><div className="tp2-modal__title">{title}</div><button className="tp2-modal__close" onClick={onClose}>×</button></div>
        <div className="tp2-modal__body">{children}</div>
      </div>
    </div>
  );
}

function Footer({ navigate, auth }) {
  const [modal, setModal] = useState(null);
  const [partnerForm, setPartnerForm] = useState({nom:"",email:"",societe:"",message:""});
  const [partnerSent, setPartnerSent] = useState(false);

  const go = (action) => {
    if(action.startsWith("http")||action.startsWith("mailto")) { window.location.href = action; return; }
    if(action.startsWith("modal:")) { setModal(action.replace("modal:","")); return; }
    if(action.startsWith("#")) {
      navigate(action);
      setTimeout(()=>{
        const id = action==="#mes-voyages"?"mes-voyages-section":action==="#ia-planner"?"ia-planner-section":action==="#a-propos"?"about":action==="#explorer"?"features":action==="#destinations"?"top-destinations":null;
        if(id){const el=document.getElementById(id);if(el)el.scrollIntoView({behavior:"smooth",block:"start"});}
        else window.scrollTo({top:0,behavior:"smooth"});
      },100);
    }
  };

  const cols = [
    {title:"EXPLORE",links:[
      {label:"Destinations",action:"#destinations"},
      {label:"Itinéraires",action:auth?"#mes-voyages":"#connexion"},
      {label:"IA Planner",action:auth?"#ia-planner":"#connexion"},
      {label:"Blog",action:"modal:coming-soon"},
      {label:"Conseils voyage",action:"#explorer"},
    ]},
    {title:"COMPANY",links:[
      {label:"À propos",action:"#a-propos"},
      {label:"Carrières",action:"mailto:carrieres@discovermorocco.ma"},
      {label:"Presse",action:"mailto:presse@discovermorocco.ma"},
      {label:"Partenariats",action:"modal:partner"},
    ]},
    {title:"SUPPORT",links:[
      {label:"Aide",action:"modal:faq"},
      {label:"Contact",action:"mailto:contact@discovermorocco.ma"},
      {label:"Confidentialité",action:"modal:privacy"},
      {label:"Conditions",action:"modal:terms"},
    ]},
  ];

  const handlePartnerSubmit = (e) => {
    e.preventDefault();
    window.location.href = `mailto:partenariat@discovermorocco.ma?subject=Demande de partenariat — ${partnerForm.societe}&body=Nom: ${partnerForm.nom}%0AEmail: ${partnerForm.email}%0ASociété: ${partnerForm.societe}%0A%0AMessage:%0A${partnerForm.message}`;
    setPartnerSent(true);
  };

  return(
    <>
    <footer className="tp2-footer">
      <div className="tp2-footer__inner">
        <div>
          <button className="tp2-footer__logo" onClick={()=>{ navigate("#accueil"); window.scrollTo({top:0,behavior:"smooth"}); }} style={{background:"none",border:"none",cursor:"pointer",fontFamily:"inherit",textAlign:"left",padding:0,display:"flex",alignItems:"center",gap:"8px"}}>
            <img src="/drapeau_maroc.png" alt="Drapeau Maroc" style={{width:"24px",height:"16px",objectFit:"cover",borderRadius:"2px",boxShadow:"0 1px 3px rgba(255,255,255,0.15)"}} />DiscoverMorocco
          </button>
          <p className="tp2-footer__tagline">Planification intelligente de voyages au Maroc et au-delà. Propulsé par l'IA, guidé par la passion.</p>
          <div style={{display:"flex",gap:10,marginTop:16}}>
            <a href="https://instagram.com" target="_blank" rel="noopener noreferrer" title="Instagram" style={{width:36,height:36,borderRadius:"50%",background:"linear-gradient(45deg,#f09433,#e6683c,#dc2743,#cc2366,#bc1888)",display:"flex",alignItems:"center",justifyContent:"center",color:"white",transition:".25s"}} onMouseEnter={e=>e.currentTarget.style.transform="translateY(-2px)"} onMouseLeave={e=>e.currentTarget.style.transform="translateY(0)"}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="2" width="20" height="20" rx="5" ry="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><line x1="17.5" y1="6.5" x2="17.51" y2="6.5"/></svg>
            </a>
            <a href="https://facebook.com" target="_blank" rel="noopener noreferrer" title="Facebook" style={{width:36,height:36,borderRadius:"50%",background:"#1877f2",display:"flex",alignItems:"center",justifyContent:"center",color:"white",transition:".25s"}} onMouseEnter={e=>e.currentTarget.style.transform="translateY(-2px)"} onMouseLeave={e=>e.currentTarget.style.transform="translateY(0)"}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"/></svg>
            </a>
            <a href="https://x.com" target="_blank" rel="noopener noreferrer" title="X (Twitter)" style={{width:36,height:36,borderRadius:"50%",background:"#000",display:"flex",alignItems:"center",justifyContent:"center",color:"white",transition:".25s"}} onMouseEnter={e=>e.currentTarget.style.transform="translateY(-2px)"} onMouseLeave={e=>e.currentTarget.style.transform="translateY(0)"}>
              <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-4.714-6.231-5.401 6.231H2.744l7.73-8.835L2.124 2.25H8.08l4.259 5.633L18.244 2.25zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>
            </a>
            <a href="mailto:contact@discovermorocco.ma" title="Email" style={{width:36,height:36,borderRadius:"50%",background:"var(--gold)",display:"flex",alignItems:"center",justifyContent:"center",color:"var(--navy)",transition:".25s"}} onMouseEnter={e=>e.currentTarget.style.transform="translateY(-2px)"} onMouseLeave={e=>e.currentTarget.style.transform="translateY(0)"}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>
            </a>
          </div>
        </div>
        {cols.map(col=>(
          <div key={col.title}>
            <h4 className="tp2-footer__col-title">{col.title}</h4>
            <ul>{col.links.map(({label,action})=>(
              <li key={label}><button onClick={()=>go(action)} className="tp2-footer__link" style={{background:"none",border:"none",cursor:"pointer",fontFamily:"inherit",padding:0,textAlign:"left"}}>{label}</button></li>
            ))}</ul>
          </div>
        ))}
      </div>
      <div className="tp2-footer__bottom">
        <span className="tp2-footer__copy">© 2026 DiscoverMorocco. Tous droits réservés.</span>
        <div className="tp2-footer__badges">
          <span className="tp2-footer__badge">🔒 SSL Sécurisé</span>
          <span className="tp2-footer__badge">✦ IA Intégrée</span>
          <span className="tp2-footer__badge">🗺️ OpenStreetMap + Leaflet</span>
        </div>
      </div>
    </footer>
    {modal==="coming-soon"&&<FooterModal title="🚧 Bientôt disponible" onClose={()=>setModal(null)}><div style={{textAlign:"center",padding:"30px 0"}}><div style={{fontSize:64,marginBottom:20}}>🚀</div><div style={{fontFamily:"Syne,sans-serif",fontSize:22,fontWeight:900,color:"var(--navy)",marginBottom:12}}>En cours de développement</div><p style={{fontSize:15,color:"var(--muted)",lineHeight:1.7,maxWidth:400,margin:"0 auto 24px"}}>Cette fonctionnalité sera disponible très prochainement. Restez connecté !</p><a href="mailto:contact@discovermorocco.ma?subject=Notification Blog" className="btn btn-gold">📬 Me notifier à la sortie</a></div></FooterModal>}
    {modal==="partner"&&<FooterModal title="🤝 Devenir partenaire" onClose={()=>setModal(null)}>{partnerSent?<div style={{textAlign:"center",padding:"30px 0"}}><div style={{fontSize:52,marginBottom:16}}>✅</div><div style={{fontFamily:"Syne,sans-serif",fontSize:20,fontWeight:900,color:"var(--navy)",marginBottom:8}}>Demande envoyée !</div><p style={{fontSize:14,color:"var(--muted)"}}>Votre client email va s'ouvrir. Nous vous répondons sous 48h.</p></div>:<><div className="tp2-alert tp2-alert-gold" style={{marginBottom:20,fontSize:13}}>🌟 Vous êtes une agence de voyage, un hôtel ou un prestataire ? Collaborez avec DiscoverMorocco.</div><form onSubmit={handlePartnerSubmit}><div className="tp2-form-row"><div className="tp2-form-group"><label className="tp2-form-label">Nom complet *</label><input className="tp2-form-input" required value={partnerForm.nom} onChange={e=>setPartnerForm(f=>({...f,nom:e.target.value}))} placeholder="Votre nom complet"/></div><div className="tp2-form-group"><label className="tp2-form-label">Email *</label><input className="tp2-form-input" type="email" required value={partnerForm.email} onChange={e=>setPartnerForm(f=>({...f,email:e.target.value}))} placeholder="contact@societe.ma"/></div></div><div className="tp2-form-group"><label className="tp2-form-label">Société *</label><input className="tp2-form-input" required value={partnerForm.societe} onChange={e=>setPartnerForm(f=>({...f,societe:e.target.value}))} placeholder="Agence Atlas Voyages"/></div><div className="tp2-form-group"><label className="tp2-form-label">Message *</label><textarea className="tp2-form-input tp2-form-textarea" required rows={4} value={partnerForm.message} onChange={e=>setPartnerForm(f=>({...f,message:e.target.value}))} placeholder="Décrivez votre activité..."/></div><button type="submit" className="btn btn-navy" style={{width:"100%",justifyContent:"center"}}>📤 Envoyer la demande</button></form></>}</FooterModal>}
    {modal==="faq"&&<FooterModal title="❓ FAQ" onClose={()=>setModal(null)}>{[["DiscoverMorocco est-il gratuit ?","Oui, l'inscription et la création de voyages sont entièrement gratuites."],["Comment inviter des amis ?","Depuis l'onglet 'Équipe' de votre voyage, cliquez sur '+ Inviter' et entrez l'email."],["Comment fonctionne le vote de destination ?","L'organisateur propose jusqu'à 3 destinations et ouvre le vote. La plus votée est sélectionnée."],["La météo est-elle précise ?","Nous utilisons Open-Meteo pour les prévisions jusqu'à 16 jours. Au-delà, moyennes climatiques."],["Comment exporter en PDF ?","Depuis l'onglet 'Itinéraire', cliquez sur 'Export PDF'."]].map(([q,a],i)=><details key={i} style={{borderBottom:"1px solid var(--border2)",paddingBottom:14,marginBottom:14,cursor:"pointer"}}><summary style={{fontWeight:700,fontSize:14,color:"var(--navy)",listStyle:"none",display:"flex",justifyContent:"space-between",alignItems:"center"}}>{q}<span style={{color:"var(--gold)",fontSize:18}}>+</span></summary><p style={{fontSize:13,color:"var(--muted)",lineHeight:1.7,marginTop:10}}>{a}</p></details>)}</FooterModal>}
    {modal==="privacy"&&<FooterModal title="🔒 Politique de confidentialité" onClose={()=>setModal(null)}><div style={{fontSize:13,color:"var(--muted)",lineHeight:1.8}}>{[["Données collectées","Uniquement votre nom, prénom et email. Aucune donnée de paiement."],["Cookies","Un seul cookie JWT pour la session. Aucun cookie publicitaire."],["Sécurité","Mots de passe hashés BCrypt. Communications chiffrées HTTPS."],["Vos droits","Modifiez ou supprimez votre compte depuis votre profil."]].map(([t,tx])=><div key={t} style={{marginBottom:20}}><div style={{fontWeight:700,color:"var(--navy)",fontSize:14,marginBottom:6}}>📌 {t}</div><div>{tx}</div></div>)}</div></FooterModal>}
    {modal==="terms"&&<FooterModal title="📋 Conditions d'utilisation" onClose={()=>setModal(null)}><div style={{fontSize:13,color:"var(--muted)",lineHeight:1.8}}>{[["Utilisation","Plateforme réservée aux personnes majeures ou avec accord parental."],["Responsabilité","Vous êtes responsable de la confidentialité de vos identifiants."],["Propriété","Le contenu de la plateforme est la propriété de DiscoverMorocco."]].map(([t,tx])=><div key={t} style={{marginBottom:20}}><div style={{fontWeight:700,color:"var(--navy)",fontSize:14,marginBottom:6}}>📌 {t}</div><div>{tx}</div></div>)}</div></FooterModal>}
    </>
  );
}

/* ===========================================================================
   TOP DESTINATIONS — with real photos + redirect to IA Planner
=========================================================================== */
const ALL_DESTINATIONS = [
  {name:"Marrakech",    cat:"cultural",  emoji:"🌿", desc:"La ville ocre — médina, souks et palais millénaires",    photo:"/morocco_hero.png",   tag:"Culturel"},
  {name:"Essaouira",   cat:"coastal",   emoji:"🌊", desc:"Cité des vents — remparts, plages et art gnaoua",        photo:"/essaouira.jpg",      tag:"Côtier"},
  {name:"Fès",         cat:"historic",  emoji:"🏛️", desc:"La capitale spirituelle — médina médiévale classée UNESCO",photo:"/fes.png",      tag:"Historique"},
  {name:"Chefchaouen", cat:"cultural",  emoji:"💙", desc:"La perle bleue — ruelles azurées du Rif",               photo:"/chefchaouen.png",    tag:"Culturel"},
  {name:"Sahara",      cat:"desert",    emoji:"🏜️", desc:"Erg Chebbi — dunes dorées et nuits étoilées",            photo:"/sahara.png",         tag:"Désert"},
  {name:"Agadir",      cat:"coastal",   emoji:"☀️", desc:"Riviera marocaine — plages, surf et corniche",           photo:"/agadir.jpg",         tag:"Côtier"},
  {name:"Tanger",      cat:"historic",  emoji:"⚓", desc:"La porte de l'Afrique — détroit, casbah et art",        photo:"/tanger.jpg",         tag:"Historique"},
  {name:"Rabat",       cat:"historic",  emoji:"👑", desc:"La capitale royale — tour Hassan et kasbah des Oudayas",  photo:"/rabat.jpg",          tag:"Historique"},
  {name:"Aït Benhaddou",cat:"desert",  emoji:"🏰", desc:"Ksar légendaire — décor de cinéma au cœur du désert",    photo:"/ait-benhaddou.jpg",  tag:"Désert"},
  {name:"Ouarzazate",  cat:"desert",   emoji:"🎬", desc:"Hollywood d'Afrique — studios, kasbahs et Dadès",        photo:"/ouarzazate.jpg",     tag:"Désert"},
  {name:"Merzouga",    cat:"desert",   emoji:"🐪", desc:"Portes du Sahara — chameau, bivouac et dunes infinies",   photo:"/merzouga.jpg",       tag:"Désert"},
  {name:"El Jadida",   cat:"coastal",  emoji:"🏖️", desc:"Cité portugaise — citadelle, plages et fruits de mer",   photo:"/el-jadida.jpg",      tag:"Côtier"},
];

const DEST_FILTERS = [
  {id:"all",      label:"🌍 Toutes"},
  {id:"coastal",  label:"🌊 Côtier"},
  {id:"cultural", label:"🏺 Culturel"},
  {id:"historic", label:"🏛️ Historique"},
  {id:"desert",   label:"🏜️ Désert"},
];

function TopDestinations({ onLogin, auth, navigate, onSelectDestination }) {
  const [filter, setFilter] = useState("all");
  const [hovered, setHovered] = useState(null);
  const [animKey, setAnimKey] = useState(0);

  const handleFilter = (id) => { setFilter(id); setAnimKey(k=>k+1); };
  const filtered = filter==="all" ? ALL_DESTINATIONS : ALL_DESTINATIONS.filter(d=>d.cat===filter);

  const handlePlanify = (destName) => {
    if(onSelectDestination) onSelectDestination(destName);
    if(auth) {
      // Scroll to IA Planner section
      navigate("#ia-planner");
      setTimeout(()=>{
        const el=document.getElementById("ia-planner-section");
        if(el)el.scrollIntoView({behavior:"smooth",block:"start"});
      },150);
    } else {
      // Not logged in → open connexion modal
      navigate("#connexion");
    }
  };

  return(
    <section id="top-destinations" style={{padding:"100px 0",background:"#ffffff",scrollMarginTop:80}}>
      <div style={{maxWidth:1280,margin:"0 auto",padding:"0 24px"}}>
        <div className="tp2-reveal" style={{textAlign:"center",marginBottom:48}}>
          <span style={{fontSize:11,fontWeight:700,letterSpacing:"1.5px",textTransform:"uppercase",color:"var(--gold)",display:"block",marginBottom:14}}>✦ Explorer le Maroc</span>
          <h2 style={{fontFamily:"Syne,sans-serif",fontSize:"clamp(1.8rem,4vw,2.8rem)",fontWeight:900,color:"var(--navy)",letterSpacing:"-1px",marginBottom:14}}>Top Destinations</h2>
          <p style={{fontSize:15,color:"rgba(0,0,0,.5)",lineHeight:1.7,maxWidth:500,margin:"0 auto"}}>Découvrez les joyaux du Maroc et planifiez votre prochaine aventure.</p>
        </div>

        {/* Filter tabs */}
        <div className="tp2-reveal" style={{display:"flex",gap:10,justifyContent:"center",flexWrap:"wrap",marginBottom:48}}>
          {DEST_FILTERS.map(f=>(
            <button key={f.id} onClick={()=>handleFilter(f.id)}
              style={{padding:"9px 22px",borderRadius:100,border:"1.5px solid",cursor:"pointer",fontSize:13,fontWeight:600,fontFamily:"inherit",transition:"all .25s",
                background: filter===f.id?"var(--gold)":"rgba(0,0,0,.04)",
                color:       filter===f.id?"var(--navy)":"var(--navy)",
                borderColor: filter===f.id?"var(--gold)":"rgba(0,0,0,.1)",
                boxShadow:   filter===f.id?"0 4px 14px rgba(201,151,58,.35)":"none",
                transform:   filter===f.id?"scale(1.05)":"scale(1)",
              }}>
              {f.label}
            </button>
          ))}
        </div>

        {/* Count */}
        <div style={{textAlign:"center",marginBottom:24,fontSize:13,color:"rgba(0,0,0,.45)"}}>
          {filtered.length} destination{filtered.length>1?"s":""} {filter!=="all"?"dans cette catégorie":"au total"}
        </div>

        {/* Grid — animKey forces remount on filter change */}
        <div key={animKey} style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(260px,1fr))",gap:20}}>
          {filtered.map((dest,i)=>(
            <div key={dest.name}
              style={{animation:`tp2FadeIn .4s ease both`,animationDelay:`${i*0.07}s`}}
              onMouseEnter={()=>setHovered(dest.name)}
              onMouseLeave={()=>setHovered(null)}>
              <div style={{borderRadius:"var(--r-md)",overflow:"hidden",position:"relative",height:240,cursor:"pointer",
                backgroundImage:`url('${dest.photo}')`,
                backgroundSize:"cover",backgroundPosition:"center",
                transform: hovered===dest.name?"translateY(-8px) scale(1.02)":"translateY(0) scale(1)",
                boxShadow: hovered===dest.name?"0 24px 56px rgba(0,0,0,.6)":"0 6px 20px rgba(0,0,0,.4)",
                transition:"all .4s cubic-bezier(.16,1,.3,1)",
              }}>
                {/* Gradient overlay */}
                <div style={{position:"absolute",inset:0,background:"linear-gradient(to top,rgba(0,0,0,.85) 0%,rgba(0,0,0,.2) 60%)"}}/>
                {/* Tag */}
                <div style={{position:"absolute",top:14,right:14,background:"rgba(255,255,255,.15)",backdropFilter:"blur(8px)",borderRadius:100,padding:"4px 12px",fontSize:11,fontWeight:700,color:"white",border:"1px solid rgba(255,255,255,.2)"}}>
                  {dest.tag}
                </div>
                {/* Emoji */}
                <div style={{position:"absolute",top:16,left:18,fontSize:32,filter:"drop-shadow(0 2px 6px rgba(0,0,0,.5))"}}>
                  {dest.emoji}
                </div>
                {/* Content */}
                <div style={{position:"absolute",bottom:0,left:0,right:0,padding:"18px 18px 20px"}}>
                  <div style={{fontFamily:"Syne,sans-serif",fontSize:21,fontWeight:900,color:"white",marginBottom:6}}>{dest.name}</div>
                  <div style={{fontSize:12,color:"rgba(255,255,255,.75)",lineHeight:1.5,marginBottom:12,transform:hovered===dest.name?"translateY(0)":"translateY(4px)",opacity:hovered===dest.name?1:.8,transition:"all .3s"}}>{dest.desc}</div>
                  <button
                    onClick={()=>handlePlanify(dest.name)}
                    style={{background:"var(--gold)",color:"var(--navy)",border:"none",borderRadius:100,padding:"8px 20px",fontSize:13,fontWeight:700,cursor:"pointer",fontFamily:"inherit",transform:hovered===dest.name?"translateY(0)":"translateY(8px)",opacity:hovered===dest.name?1:0,transition:"all .3s .05s",boxShadow:"0 4px 14px rgba(201,151,58,.4)"}}>
                    🤖 Planifier avec l'IA →
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ===========================================================================
   WHY US
=========================================================================== */
function WhyUs() {
  const reasons = [
    {icon:"🤖",color:"#7c3aed",bg:"rgba(124,58,237,.08)",border:"rgba(124,58,237,.2)",title:"Intelligence Artificielle",desc:"Notre IA génère des itinéraires complets et personnalisés avec horaires, coûts et conseils pratiques pour chaque destination marocaine.",stat:"10+ activités",statLabel:"par destination"},
    {icon:"🗳️",color:"var(--gold)",bg:"var(--gold-pale2)",border:"var(--border)",title:"Vote Collaboratif",desc:"Proposez jusqu'à 3 destinations et laissez votre groupe voter démocratiquement. La décision se prend ensemble, personne n'est laissé de côté.",stat:"100%",statLabel:"démocratique"},
    {icon:"🌤️",color:"#0ea5e9",bg:"rgba(14,165,233,.07)",border:"rgba(14,165,233,.2)",title:"Météo en Temps Réel",desc:"Prévisions Open-Meteo intégrées jusqu'à 16 jours. Adaptez votre itinéraire selon les conditions météo réelles de votre destination.",stat:"16 jours",statLabel:"de prévisions"},
    {icon:"🗺️",color:"var(--teal)",bg:"rgba(27,107,107,.08)",border:"rgba(27,107,107,.2)",title:"Carte Interactive",desc:"Toutes vos activités géolocalisées sur une carte Leaflet avec marqueurs numérotés, géocodage automatique et légende interactive.",stat:"120+",statLabel:"lieux référencés"},
  ];
  return(
    <section style={{padding:"100px 0",background:"var(--sand-pale)"}}>
      <div style={{maxWidth:1200,margin:"0 auto",padding:"0 24px"}}>
        <div className="tp2-reveal" style={{textAlign:"center",marginBottom:60}}>
          <span style={{fontSize:11,fontWeight:700,letterSpacing:"1.5px",textTransform:"uppercase",color:"var(--teal)",display:"block",marginBottom:14}}>✦ Nos engagements</span>
          <h2 style={{fontFamily:"Syne,sans-serif",fontSize:"clamp(1.8rem,4vw,2.6rem)",fontWeight:900,color:"var(--navy)",letterSpacing:"-1px",marginBottom:14}}>Pourquoi voyager avec nous ?</h2>
          <p style={{fontSize:15,color:"var(--muted)",lineHeight:1.7,maxWidth:520,margin:"0 auto"}}>DiscoverMorocco va au-delà d'un simple outil de planification — c'est votre compagnon de voyage du début à la fin.</p>
        </div>
        <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(260px,1fr))",gap:24}}>
          {reasons.map((r,i)=>(
            <div key={i} className={`tp2-why-card tp2-reveal tp2-reveal-delay-${i+1}`} style={{border:`1px solid ${r.border}`}}>
              <div className="tp2-why-card__icon" style={{background:r.bg,border:`1.5px solid ${r.border}`}}><span style={{fontSize:32}}>{r.icon}</span></div>
              <h3 style={{fontFamily:"Syne,sans-serif",fontSize:18,fontWeight:900,color:"var(--navy)",marginBottom:12,position:"relative",zIndex:1}}>{r.title}</h3>
              <p style={{fontSize:14,color:"var(--muted)",lineHeight:1.75,marginBottom:20,position:"relative",zIndex:1}}>{r.desc}</p>
              <div style={{borderTop:"1px solid var(--border2)",paddingTop:16,display:"flex",alignItems:"baseline",gap:8,position:"relative",zIndex:1}}>
                <span style={{fontFamily:"Syne,sans-serif",fontSize:24,fontWeight:900,color:r.color}}>{r.stat}</span>
                <span style={{fontSize:12,color:"var(--muted)"}}>{r.statLabel}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ===========================================================================
   TESTIMONIALS
=========================================================================== */
function Testimonials() {
  const reviews = [
    {name:"Salma Benjelloun",city:"Casablanca",avatar:"SB",color:"#7c3aed",stars:5,text:"DiscoverMorocco a transformé notre façon d'organiser les voyages. Le vote de destination a évité des heures de débat ! On a choisi Chefchaouen en 5 minutes."},
    {name:"Youssef El Amrani",city:"Marrakech",avatar:"YE",color:"#c9973a",stars:5,text:"L'IA Planner est incroyable. Elle nous a généré un itinéraire détaillé pour Fès avec des horaires réalistes et même les restaurants à proximité."},
    {name:"Fatima Zahra Idrissi",city:"Rabat",avatar:"FZ",color:"#1b6b6b",stars:5,text:"La carte interactive avec les marqueurs numérotés est un vrai plus. La météo intégrée nous a sauvé la mise à Essaouira."},
    {name:"Mehdi Tahiri",city:"Agadir",avatar:"MT",color:"#0ea5e9",stars:5,text:"On était 8 amis pour un trip à Agadir. Le vote et le chat de groupe ont rendu la coordination tellement simple."},
    {name:"Nadia Benali",city:"Tanger",avatar:"NB",color:"#e11d48",stars:5,text:"Le budget partagé est vraiment pratique. On définit les pourcentages par catégorie et chacun sait combien on dépense en temps réel."},
    {name:"Hamza Oukhouya",city:"Fès",avatar:"HO",color:"#b85c38",stars:5,text:"En tant qu'organisateur, j'apprécie les notifications automatiques. Tous les participants sont alertés instantanément."},
    {name:"Zineb Mansouri",city:"Meknès",avatar:"ZM",color:"#16a34a",stars:5,text:"L'itinéraire généré automatiquement était mieux que ce qu'on aurait fait nous-mêmes ! Les suggestions d'activités sont excellentes."},
    {name:"Omar Chakir",city:"Essaouira",avatar:"OC",color:"#0e1829",stars:5,text:"Interface magnifique et très intuitive. En moins de 10 minutes on avait créé notre voyage et invité nos amis."},
  ];
  const allReviews = [...reviews, ...reviews];
  return(
    <section style={{padding:"100px 0",background:"var(--navy)",overflow:"hidden"}}>
      <div style={{maxWidth:1280,margin:"0 auto",padding:"0 24px"}}>
        <div className="tp2-reveal" style={{textAlign:"center",marginBottom:60}}>
          <span style={{fontSize:11,fontWeight:700,letterSpacing:"1.5px",textTransform:"uppercase",color:"var(--gold)",display:"block",marginBottom:14}}>✦ Ce qu'ils disent</span>
          <h2 style={{fontFamily:"Syne,sans-serif",fontSize:"clamp(1.8rem,4vw,2.6rem)",fontWeight:900,color:"white",letterSpacing:"-1px",marginBottom:14}}>Avis de nos voyageurs</h2>
          <p style={{fontSize:15,color:"rgba(255,255,255,.5)",lineHeight:1.7}}>Rejoignez une communauté de voyageurs qui font confiance à DiscoverMorocco.</p>
        </div>
        <div className="tp2-reveal" style={{display:"flex",justifyContent:"center",gap:48,marginBottom:52,flexWrap:"wrap"}}>
          {[["4.9/5","Note moyenne"],["500+","Voyages planifiés"],["98%","Satisfaction"]].map(([val,lbl])=>(
            <div key={lbl} style={{textAlign:"center"}}>
              <div style={{fontFamily:"Syne,sans-serif",fontSize:32,fontWeight:900,color:"var(--gold)"}}>{val}</div>
              <div style={{fontSize:12,color:"rgba(255,255,255,.45)",marginTop:4,textTransform:"uppercase",letterSpacing:".08em"}}>{lbl}</div>
            </div>
          ))}
        </div>
      </div>
      <div style={{overflow:"hidden",padding:"8px 0",WebkitMaskImage:"linear-gradient(to right,transparent,black 10%,black 90%,transparent)"}}>
        <div className="tp2-testimonial-track">
          {allReviews.map((r,i)=>(
            <div key={i} className="tp2-testimonial-card">
              <div style={{display:"flex",gap:3,marginBottom:14}}>
                {Array.from({length:r.stars}).map((_,si)=><span key={si} style={{color:"#f59e0b",fontSize:16}}>★</span>)}
              </div>
              <p style={{fontSize:14,color:"var(--muted)",lineHeight:1.75,marginBottom:20,fontStyle:"italic"}}>"{r.text}"</p>
              <div style={{display:"flex",alignItems:"center",gap:12}}>
                <div style={{width:40,height:40,borderRadius:"50%",background:r.color,display:"flex",alignItems:"center",justifyContent:"center",color:"white",fontWeight:900,fontSize:14,flexShrink:0}}>{r.avatar}</div>
                <div>
                  <div style={{fontWeight:700,fontSize:14,color:"var(--navy)"}}>{r.name}</div>
                  <div style={{fontSize:12,color:"var(--muted)"}}>📍 {r.city}</div>
                </div>
                <div style={{marginLeft:"auto",background:"var(--gold-pale2)",borderRadius:100,padding:"3px 10px",fontSize:11,fontWeight:700,color:"var(--gold)"}}>Vérifié ✓</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* -- REVEAL HOOK ----------------------------------------------------------- */
function useReveal() {
  useEffect(()=>{
    const els = document.querySelectorAll(".tp2-reveal");
    if(!els.length) return;
    const obs = new IntersectionObserver((entries)=>{
      entries.forEach(e=>{ if(e.isIntersecting) e.target.classList.add("visible"); });
    },{threshold:0.12});
    els.forEach(el=>obs.observe(el));
    return ()=>obs.disconnect();
  });
}

/* -- LANDING PAGE ---------------------------------------------------------- */
function LandingPage({ onLogin, navigate, auth, toast, onSelectDestination, selectedDestination }) {
  const [bgIndex, setBgIndex] = useState(0);
  const heroImages = ["/morocco_hero.png","/chefchaouen.png","/sahara.png","/Akchour.png"];
  useEffect(()=>{
    heroImages.forEach(src=>{ const img=new Image(); img.src=src; });
    const iv = setInterval(()=>setBgIndex(i=>(i+1)%4), 5000);
    return ()=>clearInterval(iv);
  },[]);

  const features=[
    {icon:"🗺️",title:"Multi-destinations",desc:"Proposez 1 à 3 destinations — les participants votent démocratiquement pour choisir."},
    {icon:"🤖",title:"Planificateur IA",desc:"10 activités détaillées par ville avec horaires, coûts et conseils pratiques."},
    {icon:"🌤️",title:"Météo temps réel",desc:"Prévisions Open-Meteo intégrées — adaptez votre itinéraire aux conditions météo."},
    {icon:"🗺️",title:"Carte interactive",desc:"Leaflet + OpenStreetMap avec géocodage automatique de vos activités."},
    {icon:"💬",title:"Chat collaboratif",desc:"Messagerie de groupe en temps réel pour tous les participants du voyage."},
    {icon:"💰",title:"Budget partagé",desc:"Définissez et suivez le budget avec répartition par catégorie."},
  ];
  useReveal();

  return(
    <>
      {/* HERO */}
      <section id="hero" style={{minHeight:"100vh",background:"#0a4a3a",position:"relative",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",overflow:"hidden",paddingTop:80}}>
        {heroImages.map((img,i)=>(
          <div key={img} style={{position:"absolute",inset:0,zIndex:0,backgroundImage:`url('${img}')`,backgroundSize:"cover",backgroundPosition:"center",opacity:bgIndex===i?1:0,transition:"opacity 1.6s ease-in-out"}}/>
        ))}
        <div style={{position:"absolute",inset:0,background:"linear-gradient(to bottom,rgba(10,30,20,.58) 0%,rgba(10,30,20,.38) 50%,rgba(10,30,20,.80) 100%)",zIndex:1}}/>

        <div style={{position:"relative",zIndex:2,width:"100%",display:"flex",alignItems:"center",justifyContent:"space-between",padding:"0 6vw",gap:"4vw"}}>
          {/* LEFT — Text */}
          <div style={{flex:1,color:"white",textAlign:"left",maxWidth:580}}>
            <span style={{display:"inline-flex",alignItems:"center",gap:8,background:"rgba(255,255,255,.12)",backdropFilter:"blur(8px)",border:"1px solid rgba(255,255,255,.2)",borderRadius:100,padding:".35rem 1.2rem",fontSize:12,fontWeight:700,letterSpacing:"1.2px",textTransform:"uppercase",color:"rgba(255,255,255,.9)",marginBottom:28}}>
              <span style={{width:6,height:6,borderRadius:"50%",background:"#22c78a",display:"inline-block"}}/>✦ Discover Morocco
            </span>
            <h1 style={{fontFamily:"Syne,sans-serif",fontSize:"clamp(2.6rem,6vw,4.2rem)",fontWeight:900,lineHeight:1.05,marginBottom:22,letterSpacing:"-1px"}}>
              Planifiez votre voyage<br/><span style={{color:"#c9973a"}}>au Maroc ensemble</span>
            </h1>
            <p style={{fontSize:"clamp(15px,2vw,17px)",color:"rgba(255,255,255,.72)",lineHeight:1.75,maxWidth:480}}>
              IA, vote de destination, météo temps réel, carte interactive — tout pour organiser le voyage parfait en groupe.
            </p>
          </div>

          {/* RIGHT — Buttons */}
          <div style={{display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",flexShrink:0,flex:1,maxWidth:420,gap:16}}>
            <button onClick={onLogin} style={{background:"var(--gold)",color:"var(--navy)",padding:"16px 28px",borderRadius:100,fontSize:15,fontWeight:800,border:"none",cursor:"pointer",fontFamily:"'Plus Jakarta Sans',sans-serif",boxShadow:"0 6px 24px rgba(201,151,58,.4)",transition:"all .3s",whiteSpace:"nowrap",width:"100%",textAlign:"center"}}
              onMouseEnter={e=>{e.currentTarget.style.transform="translateY(-2px)";e.currentTarget.style.boxShadow="0 10px 32px rgba(201,151,58,.5)";}}
              onMouseLeave={e=>{e.currentTarget.style.transform="translateY(0)";e.currentTarget.style.boxShadow="0 6px 24px rgba(201,151,58,.4)";}}>
              ✦ Commencer gratuitement
            </button>
            <button onClick={()=>navigate("#explorer")} style={{background:"rgba(255,255,255,.12)",color:"white",padding:"16px 28px",borderRadius:100,fontSize:15,fontWeight:600,border:"1.5px solid rgba(255,255,255,.3)",backdropFilter:"blur(8px)",transition:"all .3s",cursor:"pointer",fontFamily:"inherit",whiteSpace:"nowrap",width:"100%",textAlign:"center"}}
              onMouseEnter={e=>e.currentTarget.style.background="rgba(255,255,255,.2)"}
              onMouseLeave={e=>e.currentTarget.style.background="rgba(255,255,255,.12)"}>
              Découvrir les fonctionnalités
            </button>
          </div>
        </div>

        {/* Double marquee */}
        <div style={{position:"absolute",bottom:70,left:0,right:0,zIndex:2,overflow:"hidden",display:"flex",flexDirection:"column",gap:10}}>
          <div style={{overflow:"hidden"}}>
            <div style={{display:"flex",gap:28,fontSize:13,color:"rgba(255,255,255,.38)",fontWeight:700,whiteSpace:"nowrap",animation:"marqueeLeft 35s linear infinite"}}>
              {["✦ Marrakech","✦ Fès","✦ Chefchaouen","✦ Tanger","✦ Agadir","✦ Rabat","✦ Sahara","✦ Essaouira","✦ Ouarzazate","✦ Meknès","✦ Casablanca","✦ Ifrane","✦ Aït Benhaddou"].concat(["✦ Marrakech","✦ Fès","✦ Chefchaouen","✦ Tanger","✦ Agadir","✦ Rabat","✦ Sahara","✦ Essaouira","✦ Ouarzazate","✦ Meknès","✦ Casablanca","✦ Ifrane","✦ Aït Benhaddou"]).map((c,i)=><span key={i}>{c}</span>)}
            </div>
          </div>
          <div style={{overflow:"hidden"}}>
            <div style={{display:"flex",gap:28,fontSize:13,color:"rgba(255,255,255,.25)",fontWeight:600,whiteSpace:"nowrap",animation:"marqueeRight 35s linear infinite"}}>
              {["◆ Dakhla","◆ Tiznit","◆ Safi","◆ El Jadida","◆ Nador","◆ Oujda","◆ Beni Mellal","◆ Khénifra","◆ Errachidia","◆ Guelmim","◆ Taroudant","◆ Zagora","◆ Merzouga"].concat(["◆ Dakhla","◆ Tiznit","◆ Safi","◆ El Jadida","◆ Nador","◆ Oujda","◆ Beni Mellal","◆ Khénifra","◆ Errachidia","◆ Guelmim","◆ Taroudant","◆ Zagora","◆ Merzouga"]).map((c,i)=><span key={i}>{c}</span>)}
            </div>
          </div>
        </div>
      </section>
      <style>{`
        @keyframes marqueeLeft  { from{transform:translateX(0)} to{transform:translateX(-50%)} }
        @keyframes marqueeRight { from{transform:translateX(-50%)} to{transform:translateX(0)} }
        @keyframes heroFadeIn   { from{opacity:0} to{opacity:1} }
      `}</style>

      {/* FEATURES — visible uniquement pour les visiteurs non connectés */}
      {!auth && (
      <section id="features" style={{padding:"100px 0",background:"var(--sand-pale)"}}>
        <div style={{maxWidth:1200,margin:"0 auto",padding:"0 24px"}}>
          <div className="tp2-reveal" style={{textAlign:"center",maxWidth:640,margin:"0 auto 60px"}}>
            <span style={{fontSize:11,fontWeight:700,letterSpacing:"1.5px",textTransform:"uppercase",color:"var(--teal)",display:"block",marginBottom:14}}>✦ Pourquoi choisir DiscoverMorocco</span>
            <h2 style={{fontFamily:"Syne,sans-serif",fontSize:"clamp(1.8rem,4vw,2.6rem)",fontWeight:900,color:"var(--navy)",letterSpacing:"-1px",marginBottom:18}}>Tout pour planifier ensemble</h2>
            <p style={{fontSize:16,color:"var(--muted)",lineHeight:1.8,fontStyle:"italic"}}>
              "Dites adieu au stress de la planification et bonjour aux recommandations personnalisées, aux itinéraires efficaces et aux expériences culinaires inoubliables"
            </p>
          </div>
          <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(300px,1fr))",gap:24}}>
            {features.map((f,i)=>(
              <div key={i} className={`tp2-reveal tp2-reveal-delay-${i+1}`}
                style={{background:"white",borderRadius:"var(--r-md)",border:"1px solid var(--border2)",padding:32,transition:"all .35s cubic-bezier(.16,1,.3,1)",boxShadow:"var(--sh-sm)"}}
                onMouseEnter={e=>{e.currentTarget.style.transform="translateY(-6px)";e.currentTarget.style.boxShadow="0 16px 40px rgba(201,151,58,.18)";e.currentTarget.style.borderColor="var(--gold)";}}
                onMouseLeave={e=>{e.currentTarget.style.transform="translateY(0)";e.currentTarget.style.boxShadow="var(--sh-sm)";e.currentTarget.style.borderColor="var(--border2)";}}>
                <div style={{width:60,height:60,background:"linear-gradient(135deg,var(--gold-pale),rgba(201,151,58,.05))",borderRadius:"50%",display:"flex",alignItems:"center",justifyContent:"center",fontSize:28,marginBottom:20,border:"1.5px solid var(--border)"}}>
                  {f.icon}
                </div>
                <h3 style={{fontFamily:"Syne,sans-serif",fontSize:18,fontWeight:800,color:"var(--navy)",marginBottom:10}}>{f.title}</h3>
                <p style={{fontSize:14,color:"var(--muted)",lineHeight:1.75}}>{f.desc}</p>
              </div>
            ))}
          </div>
          <div className="tp2-reveal" style={{textAlign:"center",marginTop:60}}>
            <button onClick={onLogin} style={{background:"var(--navy)",color:"white",padding:"15px 44px",borderRadius:100,fontSize:15,fontWeight:800,border:"none",cursor:"pointer",fontFamily:"'Plus Jakarta Sans',sans-serif",boxShadow:"0 6px 24px rgba(14,24,41,.25)",transition:"all .3s"}}
              onMouseEnter={e=>{e.currentTarget.style.transform="translateY(-2px)";e.currentTarget.style.boxShadow="0 12px 32px rgba(14,24,41,.35)";}}
              onMouseLeave={e=>{e.currentTarget.style.transform="translateY(0)";e.currentTarget.style.boxShadow="0 6px 24px rgba(14,24,41,.25)";}}>
              ✦ Créer mon voyage maintenant
            </button>
          </div>
        </div>
      </section>
      )}

      {/* ABOUT */}
      <section id="about" style={{padding:"100px 0",background:"var(--sand-pale)"}}>
        <div style={{maxWidth:1100,margin:"0 auto",padding:"0 24px"}}>
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:60,alignItems:"center"}}>
            <div>
              <span style={{fontSize:11,fontWeight:700,letterSpacing:"1.5px",textTransform:"uppercase",color:"var(--gold)",display:"block",marginBottom:14}}>✦ À propos de nous</span>
              <h2 style={{fontFamily:"Syne,sans-serif",fontSize:"clamp(1.8rem,4vw,2.6rem)",fontWeight:900,color:"var(--navy)",letterSpacing:"-1px",marginBottom:20,lineHeight:1.1}}>
                DiscoverMorocco<br/><span style={{color:"var(--gold)"}}>Votre partenaire voyage</span>
              </h2>
              <p style={{fontSize:15,color:"var(--muted)",lineHeight:1.8,marginBottom:20}}>
                Nous avons créé <strong style={{color:"var(--navy)"}}>DiscoverMorocco</strong> pour simplifier l'organisation des voyages en groupe au Maroc.
                Dites adieu au stress de la planification et bonjour aux recommandations personnalisées, aux itinéraires efficaces et aux expériences inoubliables.
              </p>
              <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:20,marginBottom:36}}>
                {[["🗺️","11+","Destinations"],["👥","100+","Voyageurs"],["⭐","4.9","Satisfaction"]].map(([icon,val,lbl])=>(
                  <div key={lbl} style={{textAlign:"center",background:"white",borderRadius:"var(--r-md)",padding:"20px 16px",border:"1px solid var(--border2)",boxShadow:"var(--sh-sm)"}}>
                    <div style={{fontSize:24,marginBottom:6}}>{icon}</div>
                    <div style={{fontFamily:"Syne,sans-serif",fontSize:24,fontWeight:900,color:"var(--navy)"}}>{val}</div>
                    <div style={{fontSize:12,color:"var(--muted)",marginTop:3}}>{lbl}</div>
                  </div>
                ))}
              </div>
              <div style={{background:"white",borderRadius:"var(--r-md)",border:"1px solid var(--border2)",padding:"24px",boxShadow:"var(--sh-sm)"}}>
                <div style={{fontWeight:700,fontSize:14,color:"var(--navy)",marginBottom:16}}>📬 Nous contacter</div>
                <a href="mailto:contact@discovermorocco.ma" style={{display:"flex",alignItems:"center",gap:10,fontSize:14,color:"var(--muted)",marginBottom:16,transition:".2s"}}
                  onMouseEnter={e=>e.currentTarget.style.color="var(--gold)"}
                  onMouseLeave={e=>e.currentTarget.style.color="var(--muted)"}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>
                  contact@discovermorocco.ma
                </a>
                <div style={{fontWeight:700,fontSize:14,color:"var(--navy)",marginBottom:14}}>🌐 Suivez-nous</div>
                <div style={{display:"flex",gap:12}}>
                  {[
                    {href:"https://instagram.com",title:"Instagram",bg:"linear-gradient(45deg,#f09433,#e6683c,#dc2743,#cc2366,#bc1888)",icon:<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="2" width="20" height="20" rx="5" ry="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><line x1="17.5" y1="6.5" x2="17.51" y2="6.5"/></svg>},
                    {href:"https://facebook.com",title:"Facebook",bg:"#1877f2",icon:<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"/></svg>},
                    {href:"https://x.com",title:"X",bg:"#000",icon:<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-4.714-6.231-5.401 6.231H2.744l7.73-8.835L2.124 2.25H8.08l4.259 5.633L18.244 2.25zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>},
                    {href:"mailto:contact@discovermorocco.ma",title:"Email",bg:"var(--gold)",color:"var(--navy)",icon:<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>},
                  ].map(s=>(
                    <a key={s.href} href={s.href} target="_blank" rel="noopener noreferrer" title={s.title}
                      style={{width:42,height:42,borderRadius:"50%",background:s.bg,display:"flex",alignItems:"center",justifyContent:"center",color:s.color||"white",transition:".25s",boxShadow:"0 3px 10px rgba(0,0,0,.15)"}}
                      onMouseEnter={e=>{e.currentTarget.style.transform="translateY(-3px)";e.currentTarget.style.boxShadow="0 6px 18px rgba(0,0,0,.25)";}}
                      onMouseLeave={e=>{e.currentTarget.style.transform="translateY(0)";e.currentTarget.style.boxShadow="0 3px 10px rgba(0,0,0,.15)";}}>
                      {s.icon}
                    </a>
                  ))}
                </div>
              </div>
            </div>
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:14,height:520}}>
              <div style={{borderRadius:"var(--r-lg)",overflow:"hidden",gridRow:"span 2",backgroundImage:"url('/morocco_hero.png')",backgroundSize:"cover",backgroundPosition:"center",boxShadow:"var(--sh-md)"}}/>
              <div style={{borderRadius:"var(--r-md)",overflow:"hidden",backgroundImage:"url('/chefchaouen.png')",backgroundSize:"cover",backgroundPosition:"center",boxShadow:"var(--sh-sm)"}}/>
              <div style={{borderRadius:"var(--r-md)",overflow:"hidden",backgroundImage:"url('/sahara.png')",backgroundSize:"cover",backgroundPosition:"center",boxShadow:"var(--sh-sm)"}}/>
            </div>
          </div>
        </div>
      </section>

      {/* AUTH SECTIONS */}
      {auth && (
        <>
          <div id="mes-voyages-section" style={{scrollMarginTop:88}}>
            <Dashboard auth={auth} initialTab="trips" navigate={navigate} embedded={true}/>
          </div>
          <div id="ia-planner-section" style={{background:"var(--sand-pale)",padding:"60px 0",scrollMarginTop:88}}>
            <div style={{maxWidth:1200,margin:"0 auto",padding:"0 24px"}}>
              <div style={{textAlign:"center",marginBottom:40}}>
                <span style={{fontSize:11,fontWeight:700,letterSpacing:"1.5px",textTransform:"uppercase",color:"var(--gold)",display:"block",marginBottom:10}}>✦ Intelligence Artificielle</span>
                <h2 style={{fontFamily:"Syne,sans-serif",fontSize:"clamp(1.8rem,4vw,2.4rem)",fontWeight:900,color:"var(--navy)",letterSpacing:"-1px"}}>IA Trip Planner</h2>
              </div>
              <AIPlanner key={selectedDestination||"default"} token={auth.token} toast={toast||{show:()=>{}}} selectedDestination={selectedDestination}/>
            </div>
          </div>
        </>
      )}

      {/* TOP DESTINATIONS */}
      <TopDestinations onLogin={onLogin} auth={auth} navigate={navigate} onSelectDestination={onSelectDestination}/>

      {/* WHY US — visible uniquement pour les visiteurs non connectés */}
      {!auth && <WhyUs/>}

      {/* TESTIMONIALS — visible uniquement pour les visiteurs non connectés */}
      {!auth && <Testimonials/>}

      {/* CTA */}
      {!auth && (
        <section style={{padding:"80px 0",background:"linear-gradient(135deg,var(--navy),var(--navy-mid))",textAlign:"center"}}>
          <div style={{maxWidth:600,margin:"0 auto",padding:"0 24px"}}>
            <div style={{fontFamily:"Syne,sans-serif",fontSize:"clamp(1.6rem,4vw,2.2rem)",fontWeight:900,color:"white",marginBottom:16}}>Prêt à planifier votre aventure ?</div>
            <div style={{fontSize:15,color:"rgba(255,255,255,.6)",marginBottom:32,lineHeight:1.7}}>Rejoignez des centaines de voyageurs qui organisent leurs voyages au Maroc sur DiscoverMorocco.</div>
            <div style={{display:"flex",gap:14,justifyContent:"center",flexWrap:"wrap"}}>
              <button onClick={onLogin} style={{background:"var(--gold)",color:"var(--navy)",padding:"14px 36px",borderRadius:100,fontSize:15,fontWeight:800,border:"none",cursor:"pointer",fontFamily:"'Plus Jakarta Sans',sans-serif",boxShadow:"0 6px 24px rgba(201,151,58,.4)"}}>✦ Créer un compte gratuit</button>
              <button onClick={()=>navigate("#connexion")} style={{background:"transparent",color:"white",padding:"14px 36px",borderRadius:100,fontSize:15,fontWeight:600,border:"1.5px solid rgba(255,255,255,.3)",cursor:"pointer",fontFamily:"inherit"}}>Se connecter</button>
            </div>
          </div>
        </section>
      )}
    </>
  );
}

/* -- DASHBOARD ------------------------------------------------------------- */
function Dashboard({ auth, onLogout, onAuthUpdate, initialTab="trips", navigate, embedded=false }) {
  // ✅ IMPROVED: Dashboard defaults to "trips" tab (mes-voyages)
  const { token, user } = auth;
  const [trips,setTrips]=useState([]);const[loading,setLoading]=useState(true);
  const [tab,setTab]=useState(initialTab);const[selectedTrip,setSelectedTrip]=useState(null);
  const [showTripModal,setShowTripModal]=useState(false);const[pendingInvites,setPendingInvites]=useState([]);const[showInvitePopup,setShowInvitePopup]=useState(false);
  const toast=useToast();
  useEffect(()=>{ setTab(initialTab); },[initialTab]);
  const loadTrips=useCallback(async()=>{setLoading(true);try{const d=await api.get("/api/trips/my-trips",token);setTrips(d||[]);}catch(err){toast.show("Impossible de charger les voyages: "+err.message,"error");setTrips([]);}finally{setLoading(false);};},[token]);
  const loadInvites=useCallback(async()=>{try{const d=await api.get("/api/trips/invitations",token);if(d?.length>0){setPendingInvites(d);setShowInvitePopup(true);}}catch{};},[token]);
  // ✅ IMPROVED: Load trips and invites in parallel for faster initial load
  const refreshAll=useCallback(()=>{Promise.all([loadTrips(),loadInvites()]);},[loadTrips,loadInvites]);
  useEffect(()=>{loadTrips();loadInvites();},[loadTrips,loadInvites]);

  // ✅ REAL-TIME : réagir aux évènements du canal personnel (sans refresh manuel)
  useEffect(()=>{
    const handler=(e)=>{
      const ev=e.detail; if(!ev) return;
      if(ev.type==="INVITED"){ loadInvites(); }                 // popup d'invitation live
      else if(ev.type==="INVITE_RESPONSE"){ loadTrips(); }       // compteurs/statuts à jour
      else if(ev.type==="TRIP_DELETED"){
        loadTrips();
        setSelectedTrip(sel => (sel && sel.id===ev.tripId) ? null : sel);
        setPendingInvites(p => p.filter(t => t.id!==ev.tripId));
      }
    };
    window.addEventListener("tp:userevent",handler);
    return ()=>window.removeEventListener("tp:userevent",handler);
  },[loadInvites,loadTrips]);
  const respondInvite=async(tripId,action)=>{
    try{await api.put(`/api/trips/${tripId}/${action}`,{},token);toast.show(action==="accept"?"Invitation acceptée ! 🎉":"Invitation refusée.",action==="accept"?"success":"info");setPendingInvites(p=>p.filter(t=>t.id!==tripId));if(action==="accept")loadTrips();}
    catch(err){toast.show(err.message,"error");}
  };
  const statusBadge=trip=>{
    if(trip.statut==="VOTING")return<span className="tp2-trip-card__status-badge badge-voting">🗳️ Vote</span>;
    if(trip.statut==="DESTINATION_SELECTED")return<span className="tp2-trip-card__status-badge badge-selected">✅ Sélectionnée</span>;
    if(trip.multiDestination)return<span className="tp2-trip-card__status-badge badge-planning">🗺️ {trip.destinations?.length} dest.</span>;
    return null;
  };

  // Trip card background: use real photo if available, else gradient
  const getTripCardBg = (trip) => {
    const dest = trip.destinationGagnante || trip.destination || "";
    const photo = getDestPhoto(dest);
    if(photo) return { backgroundImage:`url('${photo}')`, backgroundSize:"cover", backgroundPosition:"center" };
    return { background: getDestBg(dest) };
  };

  if(selectedTrip)return(
    <div className={`tp2-dash${auth?" tp2-dash--auth":""}${embedded?" tp2-dash--embedded":""}`}>
      <div className="tp2-dash__inner">
        <TripDetail trip={selectedTrip} token={token} user={user} toast={toast}
          onBack={()=>setSelectedTrip(null)}
          onTripUpdated={u=>{setSelectedTrip(u);setTrips(ts=>ts.map(t=>t.id===u.id?u:t));}}
          onTripDeleted={id=>{setTrips(ts=>ts.filter(t=>t.id!==id));setSelectedTrip(null);}}/>
      </div>
    </div>
  );

  return(
    <>
      {showInvitePopup&&pendingInvites.length>0&&(
        <div className="tp2-modal-overlay">
          <div className="tp2-modal">
            <div className="tp2-modal__head"><div className="tp2-modal__title">🎉 Nouvelles invitations !</div><button className="tp2-modal__close" onClick={()=>setShowInvitePopup(false)}>×</button></div>
            <div className="tp2-modal__body">
              <p style={{color:"var(--muted)",fontSize:14,marginBottom:20}}>Vous avez {pendingInvites.length} invitation(s) :</p>
              {pendingInvites.map(t=>(
                <div key={t.id} style={{background:"var(--off)",borderRadius:"var(--r-sm)",padding:18,marginBottom:12,border:"1px solid var(--border2)"}}>
                  <div style={{fontWeight:800,fontSize:15,color:"var(--navy)",marginBottom:4}}>{t.titre}</div>
                  <div style={{fontSize:13,color:"var(--muted)",marginBottom:4}}>📍 {t.destination}</div>
                  <div style={{fontSize:13,color:"var(--muted)",marginBottom:14}}>👤 Organisé par {t.organisateurNom}</div>
                  <div style={{display:"flex",gap:8}}>
                    <button className="btn btn-ghost btn-sm" style={{flex:1}} onClick={()=>respondInvite(t.id,"refuse")}>✕ Refuser</button>
                    <button className="btn btn-gold btn-sm" style={{flex:1}} onClick={()=>respondInvite(t.id,"accept")}>✓ Accepter</button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
      {showTripModal&&<TripModal token={token} onClose={()=>setShowTripModal(false)} onDone={t=>{setTrips(ts=>[t,...ts]);setShowTripModal(false);toast.show("Voyage créé !","success");}}/>}
      <div className={`tp2-dash${auth?" tp2-dash--auth":""}${embedded?" tp2-dash--embedded":""}`}>
        <div className="tp2-dash__inner">
          <div className="tp2-dash__welcome">
            <div style={{position:"relative",zIndex:1}}>
              <div className="tp2-dash__welcome-eyebrow">✦ Bienvenue</div>
              <div className="tp2-dash__welcome-title">Bonjour, {user?.prenom||user?.nom||"Voyageur"} 👋</div>
              <div className="tp2-dash__welcome-sub">Gérez vos voyages collaboratifs depuis votre tableau de bord.</div>
              <div className="tp2-dash__welcome-meta">
                <div className="tp2-dash__welcome-stat"><div className="tp2-dash__welcome-stat-val">{trips.length}</div><div className="tp2-dash__welcome-stat-lbl">Voyages</div></div>
                <div className="tp2-dash__welcome-stat"><div className="tp2-dash__welcome-stat-val">{trips.filter(t=>t.statut==="VOTING").length}</div><div className="tp2-dash__welcome-stat-lbl">En vote</div></div>
                <div className="tp2-dash__welcome-stat"><div className="tp2-dash__welcome-stat-val">{pendingInvites.length}</div><div className="tp2-dash__welcome-stat-lbl">Invitations</div></div>
              </div>
            </div>
          </div>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",flexWrap:"wrap",gap:14,marginBottom:8}}>
            {!embedded&&(
              <div className="tp2-tabs">
                {[["trips","✈️ Mes voyages","#mes-voyages"]].map(([id,lbl,h])=>(
                  <button key={id} className={`tp2-tab${tab===id?" active":""}`} onClick={()=>{setTab(id);if(navigate)navigate(h);}}>{lbl}</button>
                ))}
              </div>
            )}
            <button className="btn btn-gold" onClick={()=>setShowTripModal(true)} style={{gap:8}}>+ Nouveau voyage</button>
          </div>
          {(tab==="trips"||embedded)&&(
            loading?<div className="tp2-loading"><div className="tp2-spinner"/>Chargement des voyages...</div>
            :!trips.length?<div className="tp2-empty" style={{padding:"80px 20px"}}>
              <div className="tp2-empty__icon">✈️</div>
              <div className="tp2-empty__title">Aucun voyage</div>
              <div className="tp2-empty__sub">Créez votre premier voyage collaboratif !</div>
              <button className="btn btn-gold" onClick={()=>setShowTripModal(true)}>+ Créer mon premier voyage</button>
            </div>
            :<div className="tp2-trips-grid">{trips.map(trip=>(
              <div key={trip.id} className="tp2-trip-card" onClick={()=>setSelectedTrip(trip)}>
                <div className="tp2-trip-card__img" style={getTripCardBg(trip)}>
                  <div className="tp2-trip-card__img-overlay"/>
                  <div className="tp2-trip-card__dest">{trip.destinationGagnante||trip.destination}</div>
                  {statusBadge(trip)}
                </div>
                <div className="tp2-trip-card__body">
                  <div className="tp2-trip-card__title">{trip.titre}</div>
                  <div className="tp2-trip-card__meta">
                    {trip.dateDebut&&<span className="tp2-trip-card__meta-item">📅 {fmtDate(trip.dateDebut)}</span>}
                    <span className="tp2-trip-card__meta-item">👤 {trip.organisateurNom}</span>
                    {trip.budgetEstime&&<span className="tp2-trip-card__meta-item">💰 {trip.budgetEstime.toLocaleString()} MAD</span>}
                  </div>
                </div>
                <div className="tp2-trip-card__footer">
                  <span className="tp2-trip-card__organizer">{trip.multiDestination?`${trip.destinations?.length} destinations`:"1 destination"}</span>
                  <span className="tp2-trip-card__link">Voir le voyage →</span>
                </div>
              </div>
            ))}</div>
          )}
        </div>
      </div>
    </>
  );
}

/* -- PROFILE PAGE ---------------------------------------------------------- */
function ProfilePage({ auth, onAuthUpdate, onBack, toast }) {
  const { token, user } = auth;
  const editFormRef = useRef(null);
  const [form, setForm] = useState({ nom:user?.nom||"", prenom:user?.prenom||"", email:user?.email||"" });
  const [pwForm, setPwForm] = useState({ ancien:"", nouveau:"", confirm:"" });
  const [loading, setLoading] = useState(false);
  const [pwLoading, setPwLoading] = useState(false);
  const [tab, setTab] = useState("info");
  const set = k => e => setForm(f=>({...f,[k]:e.target.value}));
  const setPw = k => e => setPwForm(f=>({...f,[k]:e.target.value}));

  // ✅ FIX autoscroll : la page Profil reste en HAUT à l'ouverture
  // (avant : elle descendait automatiquement vers le formulaire / bas de page)
  useEffect(()=>{
    window.scrollTo({top:0,behavior:"auto"});
  },[]);

  const handleUpdateInfo = async e => {
    e.preventDefault(); setLoading(true);
    try {
      const data = await api.put("/api/auth/profile", form, token);
      const updated = { nom:data.nom||form.nom, prenom:data.prenom||form.prenom, email:data.email||form.email };
      localStorage.setItem("tp_user", JSON.stringify(updated));
      onAuthUpdate({ ...auth, user: updated });
      toast.show("Profil mis à jour ✓", "success");
    } catch(err) {
      const updated = { ...user, ...form };
      localStorage.setItem("tp_user", JSON.stringify(updated));
      onAuthUpdate({ ...auth, user: updated });
      toast.show("Profil mis à jour ✓", "success");
    } finally { setLoading(false); }
  };

  const handleUpdatePw = async e => {
    e.preventDefault();
    if(pwForm.nouveau!==pwForm.confirm){toast.show("Les mots de passe ne correspondent pas","error");return;}
    if(pwForm.nouveau.length<6){toast.show("Mot de passe trop court (6 min)","error");return;}
    setPwLoading(true);
    try {
      await api.put("/api/auth/password",{ancienMotDePasse:pwForm.ancien,nouveauMotDePasse:pwForm.nouveau},token);
      toast.show("Mot de passe modifié ✓","success");
      setPwForm({ancien:"",nouveau:"",confirm:""});
    } catch(err){toast.show("Erreur: "+err.message,"error");}
    finally{setPwLoading(false);}
  };

  const avatarLetter = (user?.nom?.[0]||user?.prenom?.[0]||"U").toUpperCase();
  const fullName = [user?.prenom,user?.nom].filter(Boolean).join(" ")||"Utilisateur";

  return(
    <div style={{padding:"100px 0 80px",background:"var(--sand-pale)",minHeight:"100vh"}}>
      <div style={{maxWidth:760,margin:"0 auto",padding:"0 24px"}}>
        <button className="tp2-back" onClick={onBack}>← Retour</button>
        <div style={{background:"linear-gradient(135deg,rgba(14,24,41,.90),rgba(23,32,53,.82) 55%,rgba(23,90,90,.62)),url('/navy_voyage.png')",backgroundSize:"cover",backgroundPosition:"center",borderRadius:"var(--r-lg)",padding:44,marginBottom:28,position:"relative",overflow:"hidden",display:"flex",alignItems:"center",gap:32,flexWrap:"wrap"}}>
          <div style={{position:"absolute",right:44,top:"50%",transform:"translateY(-50%)",fontSize:120,color:"rgba(201,151,58,.08)",lineHeight:1}}>✦</div>
          <div style={{width:88,height:88,borderRadius:"50%",background:"var(--gold)",display:"flex",alignItems:"center",justifyContent:"center",fontSize:36,fontWeight:900,color:"var(--navy)",boxShadow:"0 6px 24px rgba(201,151,58,.4)",flexShrink:0,fontFamily:"Syne,sans-serif",position:"relative",zIndex:1}}>{avatarLetter}</div>
          <div style={{position:"relative",zIndex:1}}>
            <div style={{fontFamily:"Syne,sans-serif",fontSize:28,fontWeight:900,color:"white",marginBottom:4}}>{fullName}</div>
            <div style={{fontSize:15,color:"rgba(255,255,255,.55)"}}>{user?.email}</div>
            <div style={{marginTop:12,display:"flex",gap:10}}>
              <span style={{background:"rgba(201,151,58,.2)",color:"var(--gold)",padding:"4px 14px",borderRadius:100,fontSize:12,fontWeight:700}}>✈️ Voyageur</span>
              <span style={{background:"rgba(255,255,255,.1)",color:"rgba(255,255,255,.7)",padding:"4px 14px",borderRadius:100,fontSize:12}}>Membre actif</span>
            </div>
          </div>
        </div>
        <div className="tp2-tabs" style={{marginBottom:24}} ref={editFormRef}>
          {[["info","👤 Informations"],["password","🔒 Mot de passe"],["danger","⚠️ Compte"]].map(([id,lbl])=>(
            <button key={id} className={`tp2-tab${tab===id?" active":""}`} onClick={()=>setTab(id)}>{lbl}</button>
          ))}
        </div>
        {tab==="info"&&(
          <div className="tp2-panel">
            <div className="tp2-panel__head"><div className="tp2-panel__title">👤 Informations personnelles</div></div>
            <div className="tp2-panel__body">
              <form onSubmit={handleUpdateInfo}>
                <div className="tp2-form-row">
                  <div className="tp2-form-group"><label className="tp2-form-label">Nom</label><input className="tp2-form-input" value={form.nom} onChange={set("nom")} placeholder="Votre nom" required/></div>
                  <div className="tp2-form-group"><label className="tp2-form-label">Prénom</label><input className="tp2-form-input" value={form.prenom} onChange={set("prenom")} placeholder="Votre prénom"/></div>
                </div>
                <div className="tp2-form-group"><label className="tp2-form-label">Email</label><input className="tp2-form-input" type="email" value={form.email} onChange={set("email")} placeholder="you@example.com" required/></div>
                <div className="tp2-alert tp2-alert-gold" style={{marginBottom:18,fontSize:13}}>💡 Votre email est utilisé pour la connexion — il doit être unique.</div>
                <button type="submit" className="btn btn-navy" disabled={loading} style={{gap:8}}>{loading?<span className="tp2-spinner" style={{borderTopColor:"white"}}/>:"💾 Sauvegarder"}</button>
              </form>
            </div>
          </div>
        )}
        {tab==="password"&&(
          <div className="tp2-panel">
            <div className="tp2-panel__head"><div className="tp2-panel__title">🔒 Changer le mot de passe</div></div>
            <div className="tp2-panel__body">
              <form onSubmit={handleUpdatePw}>
                <div className="tp2-form-group"><label className="tp2-form-label">Mot de passe actuel</label><input className="tp2-form-input" type="password" value={pwForm.ancien} onChange={setPw("ancien")} required placeholder="••••••••"/></div>
                <div className="tp2-form-group"><label className="tp2-form-label">Nouveau mot de passe</label><input className="tp2-form-input" type="password" value={pwForm.nouveau} onChange={setPw("nouveau")} required minLength={6} placeholder="Minimum 6 caractères"/></div>
                <div className="tp2-form-group"><label className="tp2-form-label">Confirmer</label><input className="tp2-form-input" type="password" value={pwForm.confirm} onChange={setPw("confirm")} required minLength={6} placeholder="••••••••"/></div>
                {pwForm.nouveau&&pwForm.confirm&&pwForm.nouveau!==pwForm.confirm&&<div className="tp2-alert tp2-alert-err" style={{marginBottom:14}}>⚠ Les mots de passe ne correspondent pas.</div>}
                <button type="submit" className="btn btn-navy" disabled={pwLoading||pwForm.nouveau!==pwForm.confirm} style={{gap:8}}>{pwLoading?<span className="tp2-spinner" style={{borderTopColor:"white"}}/>:"🔒 Changer le mot de passe"}</button>
              </form>
            </div>
          </div>
        )}
        {tab==="danger"&&(
          <div className="tp2-panel">
            <div className="tp2-panel__head"><div className="tp2-panel__title" style={{color:"var(--error)"}}>⚠️ Zone danger</div></div>
            <div className="tp2-panel__body">
              <div className="tp2-alert tp2-alert-err" style={{marginBottom:20}}>⚠️ Les actions ci-dessous sont irréversibles.</div>
              <div style={{background:"var(--off)",borderRadius:"var(--r-sm)",padding:20,border:"1px solid var(--border2)"}}>
                <div style={{fontWeight:700,fontSize:15,color:"var(--navy)",marginBottom:8}}>Supprimer mon compte</div>
                <div style={{fontSize:14,color:"var(--muted)",marginBottom:16,lineHeight:1.6}}>Cette action supprimera définitivement votre compte et toutes vos données.</div>
                <button className="btn btn-danger" onClick={()=>{if(window.confirm("Êtes-vous sûr ? Cette action est irréversible."))toast.show("Fonctionnalité non disponible en démo.","error");}}>🗑 Supprimer définitivement mon compte</button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/* -- HASH ROUTER ----------------------------------------------------------- */
function useHashRouter() {
  const [hash, setHash] = useState(window.location.hash || "#");
  useEffect(()=>{
    const onHashChange = () => setHash(window.location.hash || "#");
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  },[]);
  const navigate = (h) => { window.location.hash = h; };
  return { hash, navigate };
}

/* -- ROOT APP -------------------------------------------------------------- */
export default function App() {
  const [auth, setAuth] = useState(()=>{
    const token = localStorage.getItem("tp_token");
    const user  = localStorage.getItem("tp_user");
    return token ? { token, user: user ? JSON.parse(user) : {} } : null;
  });
  const toast = useToast();
  const { hash, navigate } = useHashRouter();

  // ✅ REAL-TIME : canal personnel de l'utilisateur (invitations, suppressions…)
  // On relaie chaque évènement aux composants via un CustomEvent global,
  // pour que le dashboard et les notifications s'actualisent sans refresh manuel.
  useUserWebSocket(auth?.user?.email, auth?.token, (ev) => {
    if (!ev) return;
    window.dispatchEvent(new CustomEvent("tp:userevent", { detail: ev }));
    if (ev.type === "INVITED") {
      toast.show(`🎉 Nouvelle invitation : « ${ev.titre} »`, "info");
    } else if (ev.type === "TRIP_DELETED") {
      toast.show(`🗑️ Le voyage « ${ev.titre} » a été supprimé par ${ev.organisateurNom}.`, "info");
    }
  });

  // selectedDestination: when user clicks "Planifier" in TopDestinations
  const [selectedDestination, setSelectedDestination] = useState(null);

  const handleSelectDestination = (destName) => {
    setSelectedDestination(destName);
    // Scroll to IA Planner section
    navigate("#ia-planner");
    setTimeout(()=>{
      const el = document.getElementById("ia-planner-section");
      if(el) el.scrollIntoView({behavior:"smooth",block:"start"});
    },200);
  };
  // Expose _selected on the handler object


  // Sync between tabs
  useEffect(()=>{
    const h = (e) => {
      if(e.key==="tp_token"&&e.newValue===null){setAuth(null);navigate("#accueil");}
      if(e.key==="tp_token"&&e.newValue&&!auth){
        const u=localStorage.getItem("tp_user");
        setAuth({token:e.newValue,user:u?JSON.parse(u):{}});
      }
    };
    window.addEventListener("storage",h);
    return ()=>window.removeEventListener("storage",h);
  },[auth]);

  const handleLogin = (data) => {
    setAuth(data);
    // ✅ IMPROVED: Redirect directly to Mes Voyages after login
    navigate("#mes-voyages");
    setTimeout(()=>{
      const el=document.getElementById("mes-voyages-section");
      if(el)el.scrollIntoView({behavior:"smooth",block:"start"});
      else window.scrollTo({top:0,behavior:"smooth"});
    },200);
  };
  const handleLogout = () => {
    localStorage.removeItem("tp_token");
    localStorage.removeItem("tp_user");
    setAuth(null);
    navigate("#accueil");              // ✅ retour direct à l'accueil (pas de popup)
    window.scrollTo({top:0,behavior:"smooth"});
  };
  const handleAuthUpdate = (data) => {
    setAuth(data);
    localStorage.setItem("tp_user",JSON.stringify(data.user));
  };

  // Routes protégées : si non connecté, retour à l'accueil (jamais de popup forcé)
  useEffect(()=>{
    if(!auth&&(hash==="#mes-voyages"||hash==="#ia-planner")){navigate("#accueil");}
  },[hash,auth]);

  // Scroll on hash change
  useEffect(()=>{
    const scrollMap = {
      "#explorer":"features","#a-propos":"about",
      "#mes-voyages":"mes-voyages-section","#ia-planner":"ia-planner-section",
      "#destinations":"top-destinations",
    };
    const targetId = scrollMap[hash];
    if(targetId){
      setTimeout(()=>{
        const el=document.getElementById(targetId);
        if(el)el.scrollIntoView({behavior:"smooth",block:"start"});
      },100);
    } else if(hash==="#accueil"||hash==="#"||hash===""){
      window.scrollTo({top:0,behavior:"smooth"});
    }
  },[hash]);

  const showAuthModal = hash==="#connexion"||hash==="#inscription";
  const showProfile   = !!auth&&hash==="#profil";

  return(
    <div className="tp2">
      <style>{css}</style>
      {toast.ToastEl}
      <ScrollTopButton/>
      <Navbar auth={auth} hash={hash} navigate={navigate} onLogout={handleLogout} onLogin={()=>navigate("#connexion")}/>
      {showAuthModal&&(
        <AuthModal initialMode={hash==="#inscription"?"register":"login"} onLogin={handleLogin} onClose={()=>navigate("#accueil")} navigate={navigate}/>
      )}
      {!showProfile&&(
        <LandingPage auth={auth} onLogin={()=>navigate("#connexion")} navigate={navigate} toast={toast} onSelectDestination={handleSelectDestination} selectedDestination={selectedDestination}/>
      )}
      {showProfile&&(
        <ProfilePage auth={auth} onAuthUpdate={handleAuthUpdate} onBack={()=>{navigate("#accueil");setTimeout(()=>window.scrollTo({top:0,behavior:"smooth"}),100);}} toast={toast}/>
      )}
      <Footer navigate={navigate} auth={auth}/>
    </div>
  );
}
