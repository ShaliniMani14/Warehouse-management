# ============================================================
# WAREHOUSE MANAGEMENT SYSTEM — DEPLOYMENT GUIDE
# Vercel (Frontend) + Railway (Backend + MySQL) + Railway/Render (ML)
# ============================================================

## QUICK START (Local Dev)

### 1. Clone and set up environment
```bash
cp backend/.env.example backend/.env       # fill in your values
cp frontend/.env.example frontend/.env     # fill in your values
```

### 2. Set up MySQL database
```bash
mysql -u root -p < backend/config/schema.sql
```

### 3. Start Backend
```bash
cd backend && npm install && npm run dev
```

### 4. Start ML Service
```bash
cd ml-service
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

### 5. Start Frontend
```bash
cd frontend && npm install && npm start
```

---

## PRODUCTION DEPLOYMENT

### 🚂 Railway — Backend (Node.js)
1. Push your `backend/` folder to a GitHub repo
2. Go to https://railway.app → New Project → Deploy from GitHub
3. Set environment variables from `.env.example`
4. Railway auto-detects Node.js and runs `npm start`

### 🗄️ Railway — MySQL Database
1. In Railway → Add Plugin → MySQL
2. Copy the connection credentials to your backend env vars
3. Run the schema: Connect to Railway MySQL and paste `schema.sql`

### 🐍 Railway/Render — ML Service (Python FastAPI)
**Railway:**
1. Push `ml-service/` to GitHub
2. New Railway project → Deploy from repo
3. Set start command: `uvicorn main:app --host 0.0.0.0 --port $PORT`

**Render (alternative):**
1. New Web Service → connect GitHub repo (ml-service folder)
2. Build command: `pip install -r requirements.txt`
3. Start command: `uvicorn main:app --host 0.0.0.0 --port $PORT`
4. Set ML_SERVICE_URL in your backend env to the Render URL

### ▲ Vercel — Frontend (React)
1. Push `frontend/` to GitHub
2. Go to https://vercel.com → New Project → Import repo
3. Set:
   - Framework: Create React App
   - Root directory: `frontend`
4. Environment variables:
   - `REACT_APP_API_URL` = https://your-backend.railway.app/api
   - `REACT_APP_SOCKET_URL` = https://your-backend.railway.app
5. Deploy!

---

## ENVIRONMENT VARIABLES REFERENCE

### Backend (.env)
| Variable | Description |
|---|---|
| DB_HOST | Railway MySQL host |
| DB_USER | MySQL username |
| DB_PASSWORD | MySQL password |
| DB_NAME | Database name (warehouse_db) |
| JWT_SECRET | Secret for JWT signing (use a long random string) |
| FRONTEND_URL | Your Vercel URL (for CORS) |
| ML_SERVICE_URL | Your Railway/Render ML service URL |
| GEMINI_API_KEY | Get from https://aistudio.google.com |

### Frontend (.env)
| Variable | Description |
|---|---|
| REACT_APP_API_URL | Backend API URL + /api |
| REACT_APP_SOCKET_URL | Backend URL (without /api) |

---

## DEFAULT LOGIN
- Email: admin@warehouse.com  
- Password: Admin@123  
⚠️ Change this immediately after first login!

---

## FEATURES OVERVIEW
- ✅ Full inventory management (CRUD, stock adjustments)
- ✅ Real-time alerts via WebSocket
- ✅ Auto-reorder purchase order generation
- ✅ Demand forecasting (Prophet / Moving Average fallback)
- ✅ Anomaly detection (Z-score statistical analysis)
- ✅ AI chatbot powered by Gemini with live warehouse context
- ✅ Purchase order workflow (draft → approved → received)
- ✅ Multi-warehouse support
- ✅ Role-based access (admin / manager / staff / viewer)
- ✅ Complete audit trail (all movements logged)
- ✅ Analytics dashboard with charts
- ✅ Scheduled low-stock checks (every 30 min)
