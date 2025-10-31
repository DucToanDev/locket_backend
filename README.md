# Locket Backend API

Backend service for Locket Uploader application.

## 🚀 Quick Deploy

### Deploy to Render.com (Recommended - Free tier available)

1. Go to https://render.com
2. Create new account or sign in
3. Click "New +" → "Web Service"
4. Connect your GitHub repository: `DucToanDev/locket_backend`
5. Configure:
   - **Name**: locket-backend
   - **Environment**: Node
   - **Build Command**: `npm install`
   - **Start Command**: `npm start`
   - **Region**: Singapore (closest to Vietnam)
   - **Branch**: main
6. Add Environment Variables:
   - Copy from `.env.development`
   - Example:
     ```
     PORT=5001
     NODE_ENV=production
     LOCKET_API_ENDPOINT=https://api.locket.com/api/v3
     LOCKET_API_KEY=your_api_key_here
     ```
7. Click "Create Web Service"
8. Wait for deployment (first time ~5-10 minutes)
9. Your backend URL: `https://locket-backend.onrender.com` (or similar)

### Deploy to Railway.app (Alternative - Free tier)

1. Go to https://railway.app
2. Sign in with GitHub
3. Click "New Project" → "Deploy from GitHub repo"
4. Select `DucToanDev/locket_backend`
5. Railway auto-detects Node.js
6. Add Environment Variables from `.env.development`
7. Deploy! Your URL: `https://xxx.up.railway.app`

### Deploy to Heroku (Legacy - No more free tier)

1. Install Heroku CLI
2. Login: `heroku login`
3. Create app: `heroku create locket-backend`
4. Set config vars: `heroku config:set NODE_ENV=production ...`
5. Deploy: `git push heroku main`

---

## 🔧 Local Development

### Prerequisites

- Node.js 18+ 
- npm or yarn

### Install Dependencies

```bash
npm install
```

### Run Development Server

```bash
npm start
```

Server will run on: `http://localhost:5001`

### Environment Variables

Copy `.env.development` to `.env.local` and update values:

```env
PORT=5001
NODE_ENV=development
LOCKET_API_ENDPOINT=https://api.locket.com/api/v3
LOCKET_API_KEY=your_api_key_here
```

---

## 📡 Ngrok Integration

### For Local Testing (Expose to Internet)

1. **Install Ngrok**: https://ngrok.com/download

2. **Start Backend**:
   ```bash
   npm start
   ```

3. **In another terminal, start ngrok**:
   ```bash
   ngrok http 5001
   ```

4. **Copy ngrok URL** (e.g., `https://abc123.ngrok-free.app`)

5. **Update Frontend** `config.js`:
   ```javascript
   return 'https://abc123.ngrok-free.app';
   ```

6. **Update Backend CORS** in `main.js`:
   ```javascript
   origin: [
     "http://localhost:8000",
     "https://abc123.ngrok-free.app"  // Your ngrok URL
   ]
   ```

7. **Restart Backend**

### Ngrok Warning Page Fix

Backend includes `ngrok-skip-browser-warning` header to bypass Ngrok's warning page.

---

## 🛠️ API Endpoints

### Authentication
- `POST /locket/login` - Login with Firebase token

### Upload Media
- `POST /locket/upload-media` - Upload photo/video to Locket

### Friends & Moments
- `GET /locket/get-allFriends` - Get friend list
- `GET /locket/get-moments` - Get moments feed
- `GET /locket/get-user-info` - Get user info
- `POST /locket/react-to-moment` - React to moment

### Refresh Token
- `POST /locket/refresh-token` - Refresh Firebase token

---

## 📁 Project Structure

```
locket_backend/
├── main.js                      # Entry point
├── package.json                 # Dependencies
├── .env.development             # Dev environment variables
├── .env.production              # Prod environment variables
├── .gitignore                   # Git ignore rules
├── src/
│   ├── controllers/
│   │   └── locket.controller.js # Request handlers
│   ├── routes/
│   │   ├── index.js            # Route setup
│   │   └── locket.route.js     # Locket routes
│   ├── services/
│   │   └── locket/
│   │       ├── locket-service.js    # Main service logic
│   │       ├── security-service.js  # Security utilities
│   │       ├── video-service.js     # Video processing
│   │       └── constants.js         # Constants
│   ├── helpers/
│   │   ├── error-handler.js    # Error handling
│   │   ├── log-events.js       # Logging utilities
│   │   └── utils.js            # General utilities
│   └── middlewares/
│       └── multipart-upload-support.middleware.js
└── scripts/
    └── kill-port.js             # Utility scripts
```

---

## 🔒 Security Features

- Firebase token validation
- Request rate limiting
- Secure file upload validation
- CORS configuration
- Input sanitization

---

## 📝 Scripts

```bash
npm start           # Start server
npm run dev         # Start with nodemon (hot reload)
npm run kill-port   # Kill process on port 5001
```

---

## 🌐 CORS Configuration

Backend allows requests from:
- `http://localhost:8000` (local frontend)
- `http://127.0.0.1:8000` (local frontend)
- Custom ngrok/cloud URLs (need to add to `main.js`)

---

## 📞 Support

- GitHub: https://github.com/DucToanDev/locket_backend
- Developer: DucToanDev

---

## 📄 License

MIT License

Made with ❤️ by DucToanDev
