# ARPIARES Ecommerce Frontend (v2.0.0)

This is a plain HTML, CSS, and JavaScript frontend (`frontend/`) served directly by the Track B Express backend (`backend/src/server.js`) and integrated with **ArpiBot AI** and **ARPIARES Care**.

## 1. Start the backend (serves both API & Frontend)

In your terminal:

```bash
cd backend
npm install
npm start
```

Your backend and storefront are available together at `http://localhost:5055`.

## 2. CORS & Track A Proxy

- **CORS is already enabled** in `backend/src/server.js` via `app.use(cors())` — no manual CORS edits are required.
- Storefront routes (`/api/auth/*`, `/api/products*`, `/api/categories*`, `/api/cart*`, `/api/orders*`, `/api/feedback*`, `/uploads/*`) are automatically proxied by `backend/src/server.js` to the Track A Render service, while AI routes (`/api/chat`, `/api/chat-feedback`, `/api/history`, `/api/parse-input`, `/api/usage`, `/api/health`) run directly on Track B.

## 3. Open the frontend

- **Recommended:** Visit `http://localhost:5055` directly in your browser (served statically by Express).
- **Optional (Live Server on port 5500):** `frontend/js/arpibot.js` and `frontend/js/chat.js` automatically route `/api/chat` requests to `http://localhost:5055/api/chat` when running locally.

## 4. Key Frontend Pages & AI Scripts

- `frontend/index.html` — Storefront home with floating ArpiBot mascot widget (`js/arpibot.js`)
- `frontend/care.html` — Generative AI **ARPIARES Care** page (`js/chat.js`)
- `frontend/categories.html`, `frontend/wishlist.html`, `frontend/profile.html`, `frontend/feedback.html`, `frontend/admin.html` — Full storefront & Admin Control Room views

## 5. Backend Endpoints Used

- `GET /api/health` — Health check (`status: "ok"`, `milestonesCompleted: 29`)
- `POST /api/chat` — ArpiBot & ARPIARES Care grounded AI endpoint (`message`, `history`, `sessionId`)
- `GET /api/history` — Saved user chat history (requires JWT)
- `POST /api/chat-feedback` & `GET /api/chat-feedback` — Persistent chat feedback for Admin Dashboard
- `POST /api/auth/signup`, `POST /api/auth/login`, `GET /api/auth/profile` — Proxied to Track A
- `GET /api/products`, `GET /api/categories`, `POST /api/cart/add`, `GET /api/cart`, `POST /api/orders/checkout` — Proxied to Track A

## 6. Quick Verification Sequence

1. Confirm `GET http://localhost:5055/api/health` returns `{"status":"ok","milestonesCompleted":29,...}`.
2. Open `http://localhost:5055` in your browser.
3. Click the floating ArpiBot mascot or open `care.html` to test product search, store policy, order tracking, and general questions.
4. Sign in or create a customer account to test live order tracking and persistent MongoDB chat history.
