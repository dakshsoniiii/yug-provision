# Yug Provision Jobat — 100% Free Live Deployment Guide (Render + Turso + Cloudinary)

Your codebase is now **cloud-ready**! Locally it runs on SQLite + `uploads/`, and in production it automatically connects to **Turso (Cloud SQLite)** + **Cloudinary (Cloud Image CDN)**.

---

## Step 1: Turso Free Database Setup (Permanent SQLite — Never Expires)
1. Go to [https://turso.tech](https://turso.tech) and sign in with GitHub (Free tier = 5 GB storage, 500M reads/mo).
2. Create a new database named **`yug-provision`** (choose closest region, e.g. `aws-ap-south-1` Mumbai if available).
3. Copy your credentials:
   - **`TURSO_DATABASE_URL`** (looks like `libsql://yug-provision-yourname.turso.io`)
   - **`TURSO_AUTH_TOKEN`** (click **Create Token** -> Read & Write -> copy token)

> Note: On first server start on Render, your app automatically creates all 13 tables and seeds all 50 Jobat kirana products, 10 categories, 7 wards, coupons, and welcome offers into Turso!

---

## Step 2: Cloudinary Free Image Storage Setup
1. Go to [https://cloudinary.com](https://cloudinary.com) and create a free account (25 GB free).
2. On the Cloudinary Dashboard, copy these 3 keys:
   - **`CLOUDINARY_CLOUD_NAME`**
   - **`CLOUDINARY_API_KEY`**
   - **`CLOUDINARY_API_SECRET`**

> All Admin product photos, customer profile pictures, Kirana Parchhi uploads, Ctrl+V pasted images, and Broadcast posters will automatically upload to Cloudinary CDN.

---

## Step 3: Push Code to GitHub
Run these commands inside `Yug Provision` folder (`.gitignore` already excludes `node_modules/`, `data/`, `uploads/`, `dist/`, `.env`):
```bash
git init
git add .
git commit -m "Yug Provision Jobat - Production Cloud Ready"
git branch -M main
git remote add origin https://github.com/<your-username>/yug-provision.git
git push -u origin main
```

---

## Step 4: Deploy Free on Render
1. Go to [https://render.com](https://render.com) and sign in with GitHub.
2. Click **New +** -> **Web Service** (or **Blueprint** to auto-read `render.yaml`) and select your `yug-provision` repository.
3. Verify settings (already configured in `render.yaml`):
   - **Runtime**: `Node`
   - **Build Command**: `npm install && npm run build`
   - **Start Command**: `npm start`
   - **Plan**: `Free`
   - **Health Check Path**: `/api/health`
4. Add these **5 Environment Variables** in Render:
   - `NODE_VERSION` = `22`
   - `TURSO_DATABASE_URL` = *(from Step 1)*
   - `TURSO_AUTH_TOKEN` = *(from Step 1)*
   - `CLOUDINARY_CLOUD_NAME` = *(from Step 2)*
   - `CLOUDINARY_API_KEY` = *(from Step 2)*
   - `CLOUDINARY_API_SECRET` = *(from Step 2)*
5. Click **Deploy Web Service**.

Once deployed, test:
- Storefront: `https://<your-app>.onrender.com`
- Private Admin Panel: `https://<your-app>.onrender.com/admin` (Default PIN `1234` — change PIN inside Admin -> Settings!)
- Health Check: `https://<your-app>.onrender.com/api/health` -> should show `"db": "turso", "media": "cloudinary"`.

---

## Bonus: Free Zero-Sleep Tip (Keep Render Awake!)
Render Free spins down after 15 mins of no traffic. Create a free monitor on [https://uptimerobot.com](https://uptimerobot.com) to ping `https://<your-app>.onrender.com/api/health` every **5–10 minutes** for fast instant loading!
