# 🇲🇦 DiscoverMorocco — PFE Trip Planner v2 IMPROVED

## ✅ Améliorations implémentées

### 1. 🤖 Vrai AI Planner (Groq + LLaMA 3.1 70B)
- API gratuite, sans carte bancaire, 14 400 req/jour
- Génération dynamique et personnalisée selon budget, centres d'intérêt, type de voyage
- Chaque itinéraire est UNIQUE — aucune donnée hardcodée

### 2. ⚡ Synchronisation Temps Réel (WebSocket STOMP/SockJS)
- Messages, votes, activités — synchronisés en temps réel
- Plus aucun besoin de rafraîchir manuellement la page

### 3. 🔀 UX Login
- Après connexion → redirige directement vers "Mes Voyages"

### 4. 👤 Page Profil
- Scroll automatique vers le formulaire d'édition

### 5. 🗺️ Carte du Maroc
- Centre géographique correct : [31.7917, -7.0926] avec zoom approprié

### 6. ⚡ Performance
- Appels API parallèles avec Promise.all
- Timeout AbortController (15s)
- Meilleure gestion d'erreurs

---

## 🚀 Installation et démarrage

### Étape 1 — Obtenir la clé Groq (AI gratuite)
1. Allez sur https://console.groq.com/keys
2. Créez un compte avec juste votre email (gratuit, pas de CB)
3. Générez une clé API

### Étape 2 — Configurer le backend
Ouvrez `backend/src/main/resources/application.properties` :
```properties
groq.api.key=VOTRE_CLE_GROQ_ICI
```

### Étape 3 — Lancer le backend
```bash
cd backend
./mvnw spring-boot:run
```

### Étape 4 — Installer et lancer le frontend
```bash
cd frontend
npm install
npm run dev
```

### Étape 5 — Accéder à l'application
Ouvrez http://localhost:5173

---

## 📁 Nouveaux fichiers créés

### Backend
- `config/WebSocketConfig.java` — Configuration STOMP/SockJS
- `service/WebSocketEventService.java` — Service de broadcast temps réel
- `controller/AIPlannerController.java` — Endpoint POST /api/ai/plan
- `service/AIPlannerService.java` — Service IA Groq (LLaMA 3.1 70B)

### Backend modifiés
- `config/SecurityConfig.java` — Autorise les endpoints WebSocket
- `service/MessageService.java` — Broadcast WS à l'envoi de message
- `service/VoteService.java` — Broadcast WS à chaque vote
- `service/TripService.java` — Broadcast WS pour activités

### Frontend (TripPlannerApp.jsx)
- Hook `useTripWebSocket` — Connexion STOMP/SockJS temps réel
- `AIPlanner` component — Remplacé par vraie IA (Groq API)
- `handleLogin` — Redirige vers #mes-voyages après connexion
- `ProfilePage` — Auto-scroll vers formulaire d'édition
- Carte Leaflet — Centre géographique Maroc corrigé
- API layer — AbortController + meilleure gestion erreurs

---

## 🔌 Architecture WebSocket

```
Frontend                     Backend
   |                            |
   |-- SockJS Connect --------> |
   |                            |
   |-- Subscribe /topic/trip/1/messages --> |
   |-- Subscribe /topic/trip/1/votes    --> |
   |-- Subscribe /topic/trip/1/activities-> |
   |                            |
   |-- POST /api/messages/send --> MessageService
   |                            |   └── save to DB
   |                            |   └── broadcast /topic/trip/1/messages
   |<-- WebSocket message ----  |
   |                            |
   |-- POST /api/votes --> VoteService
   |                            |   └── save to DB
   |                            |   └── broadcast /topic/trip/1/votes
   |<-- WebSocket vote update - |
```

---

## 🤖 Architecture AI Planner

```
Frontend (AIPlanner component)
   |
   |-- POST /api/ai/plan { destination, days, budget, interests, ... }
   |                            |
   |                   AIPlannerController
   |                            |
   |                   AIPlannerService
   |                            |
   |                   Groq API (LLaMA 3.1 70B)
   |                            |
   |                   Response JSON (itinéraire dynamique)
   |                            |
   |<-- Itinéraire personnalisé |
```

---

## 📝 Pour la soutenance

L'IA génère des itinéraires DYNAMIQUES — chaque requête avec des paramètres différents produit un résultat différent car LLaMA 3.1 analyse et génère en temps réel.

**Vous pouvez démontrer cela en :**
1. Générant un itinéraire pour Marrakech, budget économique, culture
2. Générant un itinéraire pour Marrakech, budget luxe, gastronomie
→ Les deux itinéraires seront différents, prouvant l'intelligence réelle de l'IA.
