#!/bin/bash

# ==========================================
# ESTATE VISION AI - LXC DEPLOYMENT SCRIPT
# For Ubuntu 24.04 (Proxmox LXC)
# ==========================================

# CONFIGURATION
# -----------------------------
APP_NAME="estatevision"
DB_NAME="estatevision"
DB_USER="estate_user"
DB_PASS="SecurePass123!" # CHANGE THIS AFTER DEPLOY!
NODE_PORT=3001
AI_PORT=8000
DOMAIN="stage.estatevision.ai"
CONTACT_EMAIL="admin@estatevision.ai"

# Ensure script is run as root
if [ "$EUID" -ne 0 ]; then 
  echo "❌ Please run as root (sudo bash deploy.txt)"
  exit
fi

echo "🚀 Starting Deployment for $APP_NAME..."

# 1. SYSTEM UPDATE & UTILITIES
# -----------------------------
echo "📦 Updating system & installing basics..."
apt update && apt upgrade -y
# Added Python & Computer Vision System Dependencies for V2.0 AI Engine (OpenCV requires libgl1)
apt install -y curl git build-essential nginx certbot python3-certbot-nginx unzip sudo ufw acl \
    python3-full python3-pip python3-venv libgl1 libglib2.0-0 libsm6 libxext6 libxrender-dev

# 2. CONFIGURE FIREWALL (UFW)
# -----------------------------
echo "🛡 Configuring Firewall..."
ufw allow OpenSSH
ufw allow 'Nginx Full'
echo "y" | ufw enable

# 3. PREPARE SCRIPTS (Rename txt to proper extensions)
# -----------------------------
if [ -f "ai_server.txt" ]; then
    echo "   Renaming AI Server script..."
    mv ai_server.txt ai_server.py
fi

# 4. INSTALL NODE.JS 22 (LTS)
# -----------------------------
echo "🟢 Installing Node.js 22 (LTS)..."
# Remove old versions to ensure clean install
apt remove -y nodejs npm 2>/dev/null
curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
apt install -y nodejs

# 5. INSTALL POSTGRESQL
# -----------------------------
echo "🐘 Installing PostgreSQL..."
apt install -y postgresql postgresql-contrib
systemctl start postgresql
systemctl enable postgresql

# 6. CONFIGURE DATABASE (FIXED PERMISSIONS)
# -----------------------------
echo "🛠 Configuring Database..."
# Create User
sudo -u postgres psql -c "CREATE USER $DB_USER WITH ENCRYPTED PASSWORD '$DB_PASS';" || echo "   User exists..."
# Create DB owned by user
sudo -u postgres psql -c "CREATE DATABASE $DB_NAME OWNER $DB_USER;" || echo "   DB exists..."
# Grant Database Privileges
sudo -u postgres psql -c "GRANT ALL PRIVILEGES ON DATABASE $DB_NAME TO $DB_USER;"
# CRITICAL FIX: Grant Public Schema Access (Required for Postgres 15+)
sudo -u postgres psql -d $DB_NAME -c "GRANT ALL ON SCHEMA public TO $DB_USER;"

# 7. APP DIRECTORY PREP
# -----------------------------
echo "📂 Preparing directory..."
APP_DIR=$(pwd)

# 8. CREATE ENVIRONMENT FILE
# -----------------------------
# We backup the old key if it exists
OLD_KEY=""
if [ -f .env ]; then
  OLD_KEY=$(grep GEMINI_API_KEY .env | cut -d '=' -f2)
fi

echo "🔐 Regenerating .env file (Enforcing relative API URL)..."
cat > .env <<EOF
PORT=$NODE_PORT
AI_SERVICE_URL=http://localhost:$AI_PORT
GEMINI_API_KEY=${OLD_KEY:-YOUR_GEMINI_API_KEY_HERE}
VITE_API_URL=/api
DB_USER=$DB_USER
DB_HOST=localhost
DB_NAME=$DB_NAME
DB_PASSWORD=$DB_PASS
DB_PORT=5432
EOF

# 9. INSTALL & BUILD NODE APPLICATION
# -----------------------------
echo "🏗  Installing Node dependencies & Building..."
npm install
npm install -g typescript

echo "   Compiling React Frontend..."
# CLEAN BUILD ARTIFACTS TO PREVENT CACHING ISSUES
rm -rf dist

# Rebuild is required to bake in the new VITE_API_URL
npm run build

if [ ! -d "dist" ]; then
    echo "❌ Build failed! Directory 'dist' not found."
    exit 1
fi

# 10. SETUP PYTHON AI ENVIRONMENT (V2.0)
# -----------------------------
echo "🐍 Setting up Python AI Environment..."
VENV_DIR="$APP_DIR/venv"

# Create Virtual Env
if [ ! -d "$VENV_DIR" ]; then
    python3 -m venv "$VENV_DIR"
    echo "   Virtual Environment Created."
else
    echo "   Virtual Environment exists."
fi

# Upgrade pip inside venv and INSTALL SETUPTOOLS/WHEEL
$VENV_DIR/bin/pip install --upgrade pip setuptools wheel

# Note: requirements.txt is required for the AI Engine
if [ -f "requirements.txt" ]; then
    echo "   Installing Python Requirements..."
    $VENV_DIR/bin/pip install -r requirements.txt
else
    echo "⚠️  WARNING: requirements.txt not found. AI Engine might fail."
fi

# 11. SETUP SYSTEMD SERVICE (NODEJS)
# -----------------------------
echo "⚙️  Configuring Systemd Service (Node.js)..."
SERVICE_FILE="/etc/systemd/system/$APP_NAME.service"
NODE_BIN=$(which node) || NODE_BIN="/usr/bin/node"

cat > $SERVICE_FILE <<EOF
[Unit]
Description=EstateVision AI Node Application
After=network.target postgresql.service

[Service]
User=root
WorkingDirectory=$APP_DIR
ExecStart=$NODE_BIN server.js
Restart=always
Environment=NODE_ENV=production

[Install]
WantedBy=multi-user.target
EOF

# 12. SETUP SYSTEMD SERVICE (PYTHON AI)
# -----------------------------
# Configures the service for the Python AI Engine.
echo "⚙️  Configuring Systemd Service (Python AI)..."
AI_SERVICE_FILE="/etc/systemd/system/${APP_NAME}-ai.service"

cat > $AI_SERVICE_FILE <<EOF
[Unit]
Description=EstateVision AI Engine (Python)
After=network.target

[Service]
User=root
WorkingDirectory=$APP_DIR
# Executes the FastAPI server
ExecStart=$VENV_DIR/bin/python ai_server.py
Restart=always
Environment=PYTHONUNBUFFERED=1
Environment=PORT=$AI_PORT
Environment=GEMINI_API_KEY=${OLD_KEY:-YOUR_GEMINI_API_KEY_HERE}

[Install]
WantedBy=multi-user.target
EOF

systemctl daemon-reload
systemctl enable $APP_NAME
systemctl enable ${APP_NAME}-ai

# Restart both
systemctl restart $APP_NAME
if [ -f "ai_server.py" ]; then
    systemctl restart ${APP_NAME}-ai
fi

# 13. SETUP NGINX REVERSE PROXY
# -----------------------------
echo "🌐 Configuring Nginx..."
NGINX_CONF="/etc/nginx/sites-available/$APP_NAME"

cat > $NGINX_CONF <<EOF
server {
    listen 80;
    server_name $DOMAIN www.$DOMAIN _;

    gzip on;
    gzip_types text/plain text/css application/json application/javascript;
    
    # INCREASED LIMIT FOR HIGH-RES IMAGE UPLOADS
    client_max_body_size 200M;
    
    # INCREASED TIMEOUT FOR AI ANALYSIS (5 Minutes)
    proxy_read_timeout 300;
    proxy_connect_timeout 300;
    proxy_send_timeout 300;

    # Frontend & API Proxy
    location / {
        proxy_pass http://localhost:$NODE_PORT;
        proxy_http_version 1.1;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host \$host;
        proxy_cache_bypass \$http_upgrade;
    }
    
    # Python AI Engine Direct Proxy (Internal use or specific endpoints)
    location /ai/ {
        rewrite ^/ai/(.*) /\$1 break;
        proxy_pass http://localhost:$AI_PORT;
        proxy_http_version 1.1;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host \$host;
        proxy_cache_bypass \$http_upgrade;
    }
}
EOF

ln -sf $NGINX_CONF /etc/nginx/sites-enabled/
rm -f /etc/nginx/sites-enabled/default
nginx -t && systemctl restart nginx

echo "=========================================="
echo "✅ DEPLOYMENT COMPLETE: ESTATEVISION AI"
echo "=========================================="
if [ -z "$OLD_KEY" ] || [ "$OLD_KEY" == "YOUR_GEMINI_API_KEY_HERE" ]; then
    echo "⚠️  PLEASE UPDATE YOUR API KEY IN .env:"
    echo "   nano .env"
    echo "   systemctl restart $APP_NAME"
    echo "   systemctl restart ${APP_NAME}-ai"
else
    echo "🔑 Preserved existing API Key."
fi
echo "=========================================="