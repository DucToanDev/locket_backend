# 🚀 Hướng dẫn Deploy Backend Lên Cloud

## ⚡ Option 1: Render.com (KHUYÊN DÙNG - Free)

### Bước 1: Tạo tài khoản
1. Vào: https://render.com
2. Click "Get Started for Free"
3. Sign up với GitHub account

### Bước 2: Deploy
1. Click "New +" → "Web Service"
2. Kết nối GitHub: Chọn `DucToanDev/locket_backend`
3. Cấu hình:
   - **Name**: `locket-backend`
   - **Environment**: `Node`
   - **Build Command**: `npm install`
   - **Start Command**: `npm start`
   - **Region**: `Singapore` (gần VN nhất)
   - **Branch**: `main`
4. Click "Create Web Service"
5. Chờ deploy (~5-10 phút lần đầu)

### Bước 3: Config Environment Variables
1. Vào tab "Environment"
2. Thêm các biến từ file `.env.development`:
   ```
   PORT=5001
   NODE_ENV=production
   LOCKET_API_ENDPOINT=https://api.locket.com/api/v3
   LOCKET_API_KEY=your_api_key_here
   ```
3. Click "Save Changes"
4. Backend sẽ tự động rebuild

### Bước 4: Lấy URL
- Backend URL: `https://locket-backend.onrender.com` (hoặc tương tự)
- Copy URL này

### Bước 5: Update Frontend
1. Mở `public/js/config.js`
2. Thay dòng 3:
   ```javascript
   return 'https://locket-backend.onrender.com';
   ```
3. Save và test

---

## 🔥 Option 2: Railway.app (Alternative)

### Bước 1: Sign up
1. Vào: https://railway.app
2. Sign in với GitHub

### Bước 2: Deploy
1. Click "New Project" → "Deploy from GitHub repo"
2. Chọn `DucToanDev/locket_backend`
3. Railway tự động detect Node.js
4. Click "Deploy"

### Bước 3: Config Environment
1. Click vào service → "Variables" tab
2. Thêm env vars từ `.env.development`
3. Lấy URL: `https://xxx.up.railway.app`

---

## ⚙️ Option 3: Ngrok (Local Development)

### Deploy Backend Local + Ngrok

```bash
# Terminal 1: Start Backend
cd F:\LocketUploader_BE-main\LocketUploader_BE-main
npm start

# Terminal 2: Start Ngrok
ngrok http 5001

# Copy ngrok URL
# VD: https://abc123.ngrok-free.app
```

### Update Config:
1. **Frontend** `config.js`:
   ```javascript
   return 'https://abc123.ngrok-free.app';
   ```

2. **Backend** `main.js` CORS:
   ```javascript
   origin: [
     "http://localhost:8000",
     "https://abc123.ngrok-free.app"
   ]
   ```

3. Restart Backend

---

## 📝 Next Steps

Sau khi deploy xong:

1. ✅ Copy Backend URL
2. ✅ Update `public/js/config.js` với Backend URL
3. ✅ Update `main.js` CORS với Backend URL (nếu cần)
4. ✅ Test trên localhost
5. ✅ Test trên ngrok

---

## ⚠️ Lưu ý

### Render.com
- **Free tier**: Sleep sau 15 phút không dùng
- **Warm-up**: Request đầu tiên mất 30 giây
- **Đủ dùng cho**: Demo, testing, small projects
- **Không đủ cho**: Production lớn

### Railway.app
- **Free tier**: $5 credits/tháng
- **Fast deploy**: Không sleep
- **Tốt cho**: Production nhỏ

### Ngrok
- **Free tier**: Chỉ 1 tunnel, URL thay đổi
- **Ngrok Paid**: URL cố định, nhiều tunnels
- **Tốt cho**: Development, testing nhanh

---

## 🎯 Khuyến nghị

**Cho Development:**
- Ngrok local (nhanh, dễ debug)

**Cho Demo/Testing:**
- Render.com (free, đủ dùng)

**Cho Production:**
- Railway.app hoặc Render.com Paid

---

## 📞 Cần giúp?

→ Xem README.md
→ Tạo issue trên GitHub

Made with ❤️ by DucToanDev

