import { createRequire } from 'module';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from "@google/genai";
import path from 'path';

// --- HYBRID IMPORT STRATEGY ---
const require = createRequire(import.meta.url);

const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const pg = require('pg');

// Initialize DotEnv
dotenv.config();

// ESM-specific globals
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const port = process.env.PORT || 3001;
const AI_SERVICE_URL = process.env.AI_SERVICE_URL || 'http://localhost:8000';

// Error Handler for Startup
process.on('uncaughtException', (err) => {
    console.error('CRITICAL STARTUP ERROR:', err);
    if (err.code === 'MODULE_NOT_FOUND') {
        console.error("Dependency missing! Please run 'npm install'");
    }
});

// --- STRIPE INIT (Safe Mode) ---
let stripe = null;
const endpointSecret = process.env.STRIPE_WEBHOOK_SECRET || '';
try {
    const Stripe = require('stripe');
    const stripeKey = process.env.STRIPE_SECRET_KEY;
    if (!stripeKey || stripeKey.startsWith('sk_test_placeholder')) {
        console.warn("⚠️  STRIPE_SECRET_KEY is missing or using placeholder. Payments will fail.");
    }
    stripe = new Stripe(stripeKey || 'sk_test_placeholder');
} catch (e) {
    console.warn("⚠️  'stripe' module not installed. Payment features disabled. Run 'npm install stripe' to fix.");
}

// --- DATABASE INIT ---
const { Pool } = pg;
const pool = new Pool({
  user: process.env.DB_USER || 'estate_user',
  host: process.env.DB_HOST || 'localhost',
  database: process.env.DB_NAME || 'estatevision',
  password: process.env.DB_PASSWORD || 'secure_password',
  port: parseInt(process.env.DB_PORT || '5432'),
});

// Database Setup
async function initDB() {
    try {
        await pool.query(`
            CREATE TABLE IF NOT EXISTS users (
                id SERIAL PRIMARY KEY,
                email TEXT UNIQUE,
                name TEXT,
                password TEXT,
                role TEXT,
                credits INTEGER DEFAULT 3,
                joined_at BIGINT,
                last_active BIGINT,
                is_online BOOLEAN
            );
            CREATE TABLE IF NOT EXISTS packages (
                id TEXT PRIMARY KEY,
                name TEXT,
                credits INTEGER,
                price INTEGER,
                popular BOOLEAN,
                stripe_link TEXT
            );
            CREATE TABLE IF NOT EXISTS settings (
                key TEXT PRIMARY KEY,
                value TEXT
            );
        `);
        
        const pkgCheck = await pool.query('SELECT COUNT(*) FROM packages');
        if (parseInt(pkgCheck.rows[0].count) === 0) {
            await pool.query(`
                INSERT INTO packages (id, name, credits, price, popular, stripe_link) VALUES
                ('pkg_1', 'Starter Pack', 10, 19, false, ''),
                ('pkg_2', 'Pro Pack', 50, 79, true, ''),
                ('pkg_3', 'Enterprise', 200, 249, false, '')
            `);
        }

        // Seed Admin Users
        await pool.query(`
            INSERT INTO users (email, name, password, role, credits, joined_at, last_active, is_online)
            VALUES 
            ('admin@estatevision.ai', 'Administrator', 'C4plasticbomb@1968!', 'ADMIN', 9999, $1, $1, false),
            ('admin@statevision.ai', 'Administrator', 'C4plasticbomb@1968!', 'ADMIN', 9999, $1, $1, false)
            ON CONFLICT (email) DO UPDATE SET password = EXCLUDED.password, role = 'ADMIN', credits = 9999
        `, [Date.now()]);

        console.log("✅ Database tables initialized");
    } catch (e) {
        console.error("❌ DB Initialization Error:", e);
    }
}
initDB();

// --- AI INIT ---
const apiKey = process.env.GEMINI_API_KEY || process.env.API_KEY;
if (!apiKey) {
    console.error("❌ GEMINI_API_KEY is missing in .env file");
}
const ai = new GoogleGenAI({ apiKey: apiKey || 'PLACEHOLDER' });

app.use(cors());

// --- STRIPE WEBHOOK ---
app.post('/api/webhook', express.raw({ type: 'application/json' }), async (request, response) => {
    if (!stripe) {
        response.status(500).send("Stripe not configured");
        return;
    }

    const sig = request.headers['stripe-signature'];
    let event;

    try {
        if (!process.env.STRIPE_WEBHOOK_SECRET) {
            // INSECURE FALLBACK (Dev only)
            event = JSON.parse(request.body.toString());
        } else {
            // SECURE VERIFICATION (Prod)
            event = stripe.webhooks.constructEvent(request.body, sig, endpointSecret);
        }
    } catch (err) {
        console.error(`Webhook Error: ${err.message}`);
        response.status(400).send(`Webhook Error: ${err.message}`);
        return;
    }

    if (event.type === 'checkout.session.completed') {
        const session = event.data.object;
        const userEmail = session.customer_details?.email;
        const amountTotal = session.amount_total; 
        
        if (userEmail) {
            console.log(`💰 Payment received from ${userEmail}: ${amountTotal}`);
            let creditsToAdd = 0;
            // Simple logic: $19->10, $79->50, $249->200
            if (amountTotal >= 1900 && amountTotal < 7000) creditsToAdd = 10;
            else if (amountTotal >= 7000 && amountTotal < 20000) creditsToAdd = 50;
            else if (amountTotal >= 20000) creditsToAdd = 200;

            if (creditsToAdd > 0) {
                try {
                    await pool.query(
                        'UPDATE users SET credits = credits + $1 WHERE email = $2',
                        [creditsToAdd, userEmail]
                    );
                    console.log(`✅ Added ${creditsToAdd} credits to ${userEmail}`);
                } catch (dbErr) {
                    console.error("Database update failed", dbErr);
                }
            }
        }
    }
    response.send();
});

// --- STANDARD MIDDLEWARE ---
app.use(express.json({ limit: '200mb' }));

// --- SYSTEM HEALTH CHECK (For Admin Panel) ---
app.get('/api/health', async (req, res) => {
    let dbStatus = 'UNKNOWN';
    try {
        await pool.query('SELECT 1');
        dbStatus = 'CONNECTED';
    } catch (e) { dbStatus = 'DISCONNECTED'; }

    const stripeStatus = !stripe ? 'MISSING_MODULE' : 
                         !process.env.STRIPE_SECRET_KEY ? 'MISSING_KEY' : 
                         'READY';
    
    // CRITICAL: Check if Webhook Secret is present
    const webhookSecurity = process.env.STRIPE_WEBHOOK_SECRET ? 'SECURE' : 'INSECURE_DEV_MODE';

    res.json({
        database: dbStatus,
        stripe: stripeStatus,
        webhook: webhookSecurity,
        ai_service: AI_SERVICE_URL,
        version: '1.2.0'
    });
});

// --- API ROUTES ---

// 1. User Management
app.get('/api/users', async (req, res) => {
    try {
        const result = await pool.query('SELECT id, email, name, role, credits, joined_at as "joinedAt", last_active as "lastActive", is_online as "isOnline" FROM users ORDER BY joined_at DESC');
        res.json(result.rows);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/users/:email', async (req, res) => {
    try {
        const result = await pool.query('SELECT id, email, name, role, credits, joined_at as "joinedAt", last_active as "lastActive", is_online as "isOnline" FROM users WHERE email = $1', [req.params.email]);
        res.json(result.rows[0]);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/users/update', async (req, res) => {
    try {
        const { email, updates } = req.body;
        const keys = Object.keys(updates);
        if(keys.length === 0) return res.json({success:true});
        const setClause = keys.map((key, i) => `"${key}" = $${i + 2}`).join(', ');
        const values = Object.values(updates);
        await pool.query(`UPDATE users SET ${setClause} WHERE email = $1`, [email, ...values]);
        res.json({ success: true });
    } catch (e) { res.status(500).json({ error: e.message }); }
});

app.delete('/api/users/:email', async (req, res) => {
    try {
        await pool.query('DELETE FROM users WHERE email = $1', [req.params.email]);
        res.json({ success: true });
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// 2. Packages
app.get('/api/packages', async (req, res) => {
    try {
        const result = await pool.query('SELECT id, name, credits, price, popular, stripe_link as "stripeLink" FROM packages ORDER BY price ASC');
        res.json(result.rows);
    } catch (e) { res.json([]); }
});

app.put('/api/packages/:id', async (req, res) => {
    try {
        const { name, credits, price, popular, stripeLink } = req.body;
        await pool.query(
            'UPDATE packages SET name=$1, credits=$2, price=$3, popular=$4, stripe_link=$5 WHERE id=$6',
            [name, credits, price, popular, stripeLink, req.params.id]
        );
        res.json({ success: true });
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// 3. Settings
app.get('/api/settings', async (req, res) => {
    try {
        const result = await pool.query('SELECT key, value FROM settings');
        const settings = {};
        result.rows.forEach(row => settings[row.key] = row.value);
        res.json(settings);
    } catch (e) { res.json({}); }
});

app.post('/api/settings', async (req, res) => {
    try {
        const { key, value } = req.body;
        await pool.query('INSERT INTO settings (key, value) VALUES ($1, $2) ON CONFLICT (key) DO UPDATE SET value = $2', [key, value]);
        res.json({ success: true });
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// 4. Auth
app.post('/api/auth/register', async (req, res) => {
    try {
        const { email, password, name } = req.body;
        const userCount = await pool.query('SELECT COUNT(*) FROM users');
        let role = (parseInt(userCount.rows[0].count) === 0 || email === 'admin@estatevision.ai') ? 'ADMIN' : 'USER';
        
        const initialCreditsRes = await pool.query("SELECT value FROM settings WHERE key = 'initial_credits'");
        const credits = initialCreditsRes.rows[0] ? parseInt(initialCreditsRes.rows[0].value) : 3;

        const r = await pool.query(
            `INSERT INTO users (email, name, password, role, credits, joined_at, last_active, is_online)
             VALUES ($1, $2, $3, $4, $5, $6, $6, true) RETURNING id, email, name, role, credits`,
            [email, name, password, role, credits, Date.now()]
        );
        res.json(r.rows[0]);
    } catch (e) { res.status(500).json({ error: "Email already exists" }); }
});

app.post('/api/auth/login', async (req, res) => {
    try { 
        const r = await pool.query('SELECT * FROM users WHERE email=$1', [req.body.email]); 
        if(r.rows[0] && r.rows[0].password === req.body.password) {
            await pool.query('UPDATE users SET is_online=true, last_active=$1 WHERE id=$2', [Date.now(), r.rows[0].id]);
            res.json({
                id: r.rows[0].id,
                email: r.rows[0].email,
                name: r.rows[0].name,
                role: r.rows[0].role,
                credits: r.rows[0].credits
            }); 
        } else { res.status(401).json({ error: "Invalid credentials" }); }
    } catch(e){ res.status(500).json({ error: e.message }); }
});

app.post('/api/auth/logout', async (req, res) => {
    try {
        await pool.query('UPDATE users SET is_online=false WHERE email=$1', [req.body.email]);
        res.json({ success: true });
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// 5. AI Operations
app.post('/api/stage', async (req, res) => {
    try {
        const { base64Image, inputs, mode, layers, designDna, detectedProtectionList } = req.body;
        const cleanBase64 = base64Image.includes(',') ? base64Image.split(',')[1] : base64Image;
        
        let prompt = "";
        
        if (mode === 'DECLUTTER') {
             prompt = `Redesign this ${inputs.roomType} as a completely empty room. Remove all furniture, decorations, and items. Keep the original flooring, walls, windows, ceiling, and structural elements exactly as they are. The room should look spacious and ready for sale. High fidelity, photorealistic.`;
        } else {
             // STRICTER PROMPT to prevent hallucinations and structural changes
             prompt = `Task: Architectural Interior Photography Editing.
             Goal: Furnish this ${inputs.roomType} in a ${inputs.style} style.
             
             STRICT VISUAL CONSTRAINTS (DO NOT VIOLATE):
             1. PERSPECTIVE LOCK: The camera angle, room geometry, walls, ceiling, and floor plane must match the original image EXACTLY. Pixel-perfect alignment is required.
             2. STRUCTURE LOCK: Do NOT move, resize, or delete windows, doors, doorways, fireplaces, or built-in cabinets.
             3. MATERIAL PRESERVATION: Keep existing flooring and wall paint unless explicitly asked to change.
             4. LIGHTING MATCH: Use the existing natural light sources from the windows. Shadows must be consistent.
             
             Design Details:
             - Colors: ${inputs.preferredColors}
             - Furniture: Modern, high-quality. Place furniture ONLY on the floor.
             - Context: This is a ${inputs.roomType}. Ensure furniture is appropriate (e.g., if Kitchen, do not add a sofa in front of the cabinets).
             
             ${inputs.customPrompt ? `Client Specific Request: ${inputs.customPrompt}` : ''}
             ${designDna ? `Style Reference DNA: ${designDna}` : ''}`;
        }

        // CRITICAL: Explicitly Protect Structure if detected
        if (detectedProtectionList && detectedProtectionList.length > 0) {
            prompt += `\n\nIMMUTABLE ELEMENTS: The following detected objects must remain UNTOUCHED: ${detectedProtectionList.join(', ')}. Do not paint over them.`;
        }

        const parts = [
            { inlineData: { data: cleanBase64, mimeType: 'image/jpeg' } },
            { text: prompt }
        ];

        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash-image',
            contents: { parts }
        });

        const resParts = response.candidates?.[0]?.content?.parts || [];
        for (const part of resParts) { 
            if (part.inlineData) { 
                res.json({ stagedBase64: `data:${part.inlineData.mimeType};base64,${part.inlineData.data}` }); 
                return; 
            } 
        }
        throw new Error("AI did not generate an image");

    } catch (error) { 
        console.error("Staging Error:", error);
        res.status(500).json({ error: error.message || "Staging failed" }); 
    }
});

app.post('/api/ai/segment', async (req, res) => {
    try {
        const response = await fetch(`${AI_SERVICE_URL}/segment`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(req.body)
        });
        const data = await response.json();
        res.json(data);
    } catch (error) { res.status(500).json({ error: "Magic Wand service unavailable" }); }
});

app.post('/api/render-scene', async (req, res) => {
    try {
        const { base64Image, layers, roomType, referenceImage, maskImage } = req.body;
        const cleanBase64 = base64Image.includes(',') ? base64Image.split(',')[1] : base64Image;
        let masterPrompt = `Renovate this ${roomType}. High Fidelity. Photorealistic.`;
        const parts = [{ inlineData: { data: cleanBase64, mimeType: 'image/jpeg' } }];
        if (maskImage) {
            const cleanMask = maskImage.includes(',') ? maskImage.split(',')[1] : maskImage;
            parts.push({ inlineData: { data: cleanMask, mimeType: 'image/png' } });
            masterPrompt += ` \nONLY modify WHITE areas in mask.`;
        }
        parts.push({ text: masterPrompt });
        const response = await ai.models.generateContent({ model: 'gemini-2.5-flash-image', contents: { parts } });
        const resParts = response.candidates?.[0]?.content?.parts || [];
        for (const part of resParts) { 
            if (part.inlineData) { 
                res.json({ resultBase64: `data:${part.inlineData.mimeType};base64,${part.inlineData.data}` }); 
                return; 
            } 
        }
        throw new Error("No image generated");
    } catch (error) { res.status(500).json({ error: error.message }); }
});

app.post('/api/analyze', async (req, res) => {
  try {
    const { base64Image } = req.body;
    const cleanBase64 = base64Image.includes(',') ? base64Image.split(',')[1] : base64Image;
    
    // UPDATED PROMPT: Enforcing strict categorization to avoid "Living Room" hallucinations in Kitchens
    const prompt = `Analyze this real estate image for virtual staging.
    
    1. CLASSIFY ROOM TYPE: Choose exactly ONE from this list: [Living Room, Kitchen, Dining Room, Bedroom, Bathroom, Home Office, Empty Room].
       - If you see a stove, sink, or fridge, it is a KITCHEN.
       - If you see a toilet or bathtub, it is a BATHROOM.
       - If you see a bed, it is a BEDROOM.
       
    2. DETECT STRUCTURE: Identify Walls, Floor, Ceiling, Windows, Doors, Built-in Cabinets.
    
    Return JSON:
    {
      "room_type": "Kitchen",
      "elements": [
        { "label": "Cabinet", "box_2d": [0, 0, 500, 500] },
        { "label": "Window", "box_2d": [200, 600, 800, 900] }
      ]
    }
    NOTE: Coordinates are scaled 0-1000.`;

    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview', 
      contents: [{ parts: [ { text: prompt }, { inlineData: { data: cleanBase64, mimeType: 'image/jpeg' } } ] }],
      config: { responseMimeType: "application/json" }
    });
    
    // ROBUST CLEANING
    let jsonStr = response.text || "{}";
    const match = jsonStr.match(/\{[\s\S]*\}/);
    if (match) {
        jsonStr = match[0];
    }
    
    const parsed = JSON.parse(jsonStr);
    
    // Fallback if empty
    if (!parsed.elements || parsed.elements.length === 0) {
        console.warn("AI returned empty elements list");
    }

    res.json(parsed);

  } catch (error) { 
      console.error("Analysis Failed:", error);
      res.json({ elements: [] }); 
  }
});

// --- FRONTEND SERVING ---
app.use(express.static(path.join(__dirname, 'dist')));
app.get('*', (req, res) => { res.sendFile(path.join(__dirname, 'dist', 'index.html')); });

app.listen(port, () => { 
    console.log(`✅ Server running on port ${port}`); 
    if (!process.env.STRIPE_WEBHOOK_SECRET) {
        console.warn("⚠️  SECURITY WARNING: STRIPE_WEBHOOK_SECRET is missing. Webhooks are running in INSECURE DEV MODE.");
    }
});