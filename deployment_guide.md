# EstateVision AI - Deployment Guide

This guide details how to deploy the EstateVision application to a fresh **Ubuntu 24.04** server (or LXD Container).

## Prerequisites
1. **Ubuntu 24.04 LTS** server (Physical, VM, or LXD).
2. **Root access** (sudo).
3. A valid **Gemini API Key**.

---

## Step 1: Upload Files
Upload the project files to your server (e.g., `/root/estatevision` or `/home/ubuntu/estatevision`).
Ensure you have the following files:
- `package.json`
- `vite.config.ts`
- `server.js`
- `ai_server.txt`  **(Important: Upload as .txt)**
- `deploy.txt`     **(Important: Upload as .txt)**
- `requirements.txt`
- `tsconfig.json`
- `index.html`
- `metadata.json`
- `services/` (folder)
- `App.tsx` & `index.tsx` & `types.ts`

---

## Step 2: Prepare Scripts
Because some files were uploaded with `.txt` extensions to bypass filters, we must rename them and make them executable.

Run the following commands on the server inside your project folder:

```bash
# 1. Rename the AI Engine
mv ai_server.txt ai_server.py

# 2. Rename the Deployment Script
mv deploy.txt deploy.sh

# 3. Make the Deployment Script Executable
chmod +x deploy.sh
```

---

## Step 3: Run Deployment
Execute the automated deployment script. This script will:
1. Update the system and install Node.js, Python, Nginx, and PostgreSQL.
2. Configure the database and users.
3. Build the frontend.
4. Set up the Systemd services for both the Node app and the Python AI engine.

```bash
sudo ./deploy.sh
```

---

## Step 4: Configure API Key
The deployment script creates a `.env` file. You must edit this file to add your actual Google Gemini API key.

1. Open the `.env` file:
   ```bash
   nano .env
   ```
2. Find the line:
   ```
   GEMINI_API_KEY=YOUR_GEMINI_API_KEY_HERE
   ```
3. Replace `YOUR_GEMINI_API_KEY_HERE` with your actual key (starting with `AIza...`).
4. Save and exit (`Ctrl+X`, then `Y`, then `Enter`).

---

## Step 5: Restart Services
Apply the changes by restarting the services:

```bash
systemctl restart estatevision
systemctl restart estatevision-ai
```

---

## Step 6: Verify Deployment
1. **Check Status:**
   ```bash
   systemctl status estatevision
   systemctl status estatevision-ai
   ```
   Both should be active (green).

2. **Access App:**
   Open your browser and navigate to your server's IP address (e.g., `http://192.168.1.50`).

3. **Login:**
   Use the default Administrator credentials:
   - **Email:** `admin@estatevision.ai`
   - **Password:** `admin123`

---

## Troubleshooting

**Database Connection Failed:**
- Check if PostgreSQL is running: `systemctl status postgresql`
- Check `.env` DB credentials match what is in `deploy.sh`.

**AI Features (Segmentation) Not Working:**
- Check Python logs: `journalctl -u estatevision-ai -f`
- Ensure `ai_server.py` exists (did you rename `ai_server.txt`?).
- Ensure `requirements.txt` packages were installed successfully.

**Nginx 502 Bad Gateway:**
- This usually means Node.js is not running. Check `journalctl -u estatevision -f`.
