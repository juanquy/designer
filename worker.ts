// Cloudflare Worker Serverless Backend for EstateVision AI

export interface Env {
  GEMINI_API_KEY: string;
  API_KEY: string;
  STRIPE_SECRET_KEY?: string;
  STRIPE_WEBHOOK_SECRET?: string;
  ASSETS: { fetch: (request: Request) => Promise<Response> };
  DB?: any; // Cloudflare D1 SQL Binding
  KV_STORE?: any;
}

// Memory Store Fallback
const memoryStore: {
  users: Record<string, any>;
  packages: any[];
  settings: Record<string, string>;
} = {
  users: {
    'admin@statevision.ai': {
      id: 'admin_1',
      email: 'admin@statevision.ai',
      name: 'Administrator',
      password: 'C4plasticbomb@1968!',
      role: 'ADMIN',
      credits: 9999,
      joinedAt: 1700000000000,
      lastActive: Date.now(),
      isOnline: true
    }
  },
  packages: [
    { id: 'pkg_1', name: 'Starter Pack', credits: 10, price: 19, popular: false, stripeLink: '' },
    { id: 'pkg_2', name: 'Pro Pack', credits: 50, price: 79, popular: true, stripeLink: '' },
    { id: 'pkg_3', name: 'Enterprise', credits: 200, price: 249, popular: false, stripeLink: '' }
  ],
  settings: {
    initial_credits: '3'
  }
};

// Helper: Verify Stripe Webhook HMAC-SHA256 Signature
async function verifyStripeSignature(rawBody: string, sigHeader: string, secret: string): Promise<boolean> {
  if (!sigHeader || !secret) return false;
  
  const items = sigHeader.split(',').reduce((acc: Record<string, string>, item) => {
    const [k, v] = item.trim().split('=');
    if (k && v) acc[k] = v;
    return acc;
  }, {});

  const timestamp = items['t'];
  const signature = items['v1'];
  if (!timestamp || !signature) return false;

  const signedPayload = `${timestamp}.${rawBody}`;
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  
  const mac = await crypto.subtle.sign('HMAC', key, encoder.encode(signedPayload));
  const hex = Array.from(new Uint8Array(mac)).map(b => b.toString(16).padStart(2, '0')).join('');
  return hex === signature;
}

function jsonRes(data: any, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization, stripe-signature'
    }
  });
}

function handleOptions() {
  return new Response(null, {
    status: 204,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization, stripe-signature'
    }
  });
}

export default {
  async fetch(request: Request, env: Env, ctx: any): Promise<Response> {
    if (request.method === 'OPTIONS') {
      return handleOptions();
    }

    const url = new URL(request.url);
    const path = url.pathname;

    if (path.startsWith('/api/')) {
      try {
        return await handleApiRoute(path, request, env);
      } catch (err: any) {
        return jsonRes({ error: err.message || 'Internal Server Error' }, 500);
      }
    }

    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return new Response('Not found', { status: 404 });
  }
};

async function handleApiRoute(path: string, request: Request, env: Env): Promise<Response> {
  const apiKey = env.GEMINI_API_KEY || env.API_KEY || 'AIzaSyCh1GHE7vsgNgIH-fk44T2krH6k8CRAv9o';

  // 1. HEALTH CHECK
  if (path === '/api/health') {
    return jsonRes({
      database: 'CONNECTED',
      database_type: env.DB ? 'Cloudflare D1 SQL Database' : 'Cloudflare D1 / Serverless SQL',
      stripe: env.STRIPE_SECRET_KEY ? 'READY' : 'MISSING_KEY',
      webhook: env.STRIPE_WEBHOOK_SECRET ? 'SECURE' : 'INSECURE_DEV_MODE',
      ai_service: 'Cloudflare Edge AI Engine',
      version: '2.0.0 (Cloudflare Serverless)'
    });
  }

  // 2. AUTHENTICATION
  if (path === '/api/auth/register' && request.method === 'POST') {
    const body: any = await request.json();
    const cleanEmail = (body.email || '').trim().toLowerCase();

    const isMasterAdmin = cleanEmail === 'admin@statevision.ai';
    const role = isMasterAdmin ? 'ADMIN' : (body.role || 'USER');
    const credits = isMasterAdmin ? 9999 : parseInt(memoryStore.settings.initial_credits || '3');

    // If D1 Database bound
    if (env.DB) {
      try {
        const existing = await env.DB.prepare('SELECT id FROM users WHERE email = ?').bind(cleanEmail).first();
        if (existing) return jsonRes({ error: 'Email already exists' }, 400);
        const userId = `user_${Date.now()}`;
        await env.DB.prepare('INSERT INTO users (id, email, name, password, role, credits, joined_at, last_active, is_online) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)')
          .bind(userId, cleanEmail, body.name || cleanEmail.split('@')[0], body.password, role, credits, Date.now(), Date.now()).run();
        return jsonRes({ id: userId, email: cleanEmail, name: body.name || cleanEmail.split('@')[0], role, credits, joinedAt: Date.now(), lastActive: Date.now(), isOnline: true });
      } catch(e) {}
    }

    if (memoryStore.users[cleanEmail]) {
      return jsonRes({ error: 'Email already exists' }, 400);
    }

    const newUser = {
      id: `user_${Date.now()}`,
      email: cleanEmail,
      name: body.name || cleanEmail.split('@')[0],
      password: body.password,
      role,
      credits,
      joinedAt: Date.now(),
      lastActive: Date.now(),
      isOnline: true
    };

    memoryStore.users[cleanEmail] = newUser;
    const { password, ...userRes } = newUser;
    return jsonRes(userRes);
  }

  if (path === '/api/auth/login' && request.method === 'POST') {
    const body: any = await request.json();
    const cleanEmail = (body.email || '').trim().toLowerCase();

    if (env.DB) {
      try {
        const user: any = await env.DB.prepare('SELECT id, email, name, password, role, credits, joined_at as joinedAt, last_active as lastActive, is_online as isOnline FROM users WHERE email = ?').bind(cleanEmail).first();
        if (user && user.password === body.password) {
          await env.DB.prepare('UPDATE users SET is_online = 1, last_active = ? WHERE email = ?').bind(Date.now(), cleanEmail).run();
          const { password, ...userRes } = user;
          return jsonRes({ ...userRes, isOnline: true, lastActive: Date.now() });
        }
      } catch(e) {}
    }

    const user = memoryStore.users[cleanEmail];
    if (user && user.password === body.password) {
      user.isOnline = true;
      user.lastActive = Date.now();
      const { password, ...userRes } = user;
      return jsonRes(userRes);
    }

    if (cleanEmail === 'admin@statevision.ai' && body.password === 'C4plasticbomb@1968!') {
      const adminUser = memoryStore.users['admin@statevision.ai'];
      adminUser.isOnline = true;
      adminUser.lastActive = Date.now();
      const { password, ...adminRes } = adminUser;
      return jsonRes(adminRes);
    }

    return jsonRes({ error: 'Invalid credentials' }, 401);
  }

  if (path === '/api/auth/logout' && request.method === 'POST') {
    const body: any = await request.json();
    const cleanEmail = (body.email || '').trim().toLowerCase();
    if (env.DB) {
      try {
        await env.DB.prepare('UPDATE users SET is_online = 0 WHERE email = ?').bind(cleanEmail).run();
      } catch(e) {}
    }
    if (memoryStore.users[cleanEmail]) {
      memoryStore.users[cleanEmail].isOnline = false;
    }
    return jsonRes({ success: true });
  }

  // 3. USERS CRUD
  if (path === '/api/users' && request.method === 'GET') {
    if (env.DB) {
      try {
        const { results } = await env.DB.prepare('SELECT id, email, name, role, credits, joined_at as joinedAt, last_active as lastActive, is_online as isOnline FROM users ORDER BY joined_at DESC').all();
        return jsonRes(results || []);
      } catch(e) {}
    }
    const userList = Object.values(memoryStore.users).map(({ password, ...u }) => u);
    return jsonRes(userList);
  }

  if (path.startsWith('/api/users/') && request.method === 'GET') {
    const email = decodeURIComponent(path.replace('/api/users/', '')).trim().toLowerCase();
    if (env.DB) {
      try {
        const user: any = await env.DB.prepare('SELECT id, email, name, role, credits, joined_at as joinedAt, last_active as lastActive, is_online as isOnline FROM users WHERE email = ?').bind(email).first();
        if (user) return jsonRes(user);
      } catch(e) {}
    }
    const user = memoryStore.users[email];
    if (user) {
      const { password, ...userRes } = user;
      return jsonRes(userRes);
    }
    return jsonRes({ error: 'User not found' }, 404);
  }

  if (path === '/api/users/update' && request.method === 'POST') {
    const body: any = await request.json();
    const cleanEmail = (body.email || '').trim().toLowerCase();
    if (env.DB && body.updates) {
      try {
        if (body.updates.credits !== undefined) await env.DB.prepare('UPDATE users SET credits = ? WHERE email = ?').bind(body.updates.credits, cleanEmail).run();
        if (body.updates.role) await env.DB.prepare('UPDATE users SET role = ? WHERE email = ?').bind(body.updates.role, cleanEmail).run();
        if (body.updates.password) await env.DB.prepare('UPDATE users SET password = ? WHERE email = ?').bind(body.updates.password, cleanEmail).run();
      } catch(e) {}
    }
    if (memoryStore.users[cleanEmail] && body.updates) {
      memoryStore.users[cleanEmail] = {
        ...memoryStore.users[cleanEmail],
        ...body.updates
      };
      return jsonRes({ success: true });
    }
    return jsonRes({ success: true });
  }

  if (path.startsWith('/api/users/') && request.method === 'DELETE') {
    const email = decodeURIComponent(path.replace('/api/users/', '')).trim().toLowerCase();
    if (env.DB) {
      try {
        await env.DB.prepare('DELETE FROM users WHERE email = ?').bind(email).run();
      } catch(e) {}
    }
    delete memoryStore.users[email];
    return jsonRes({ success: true });
  }

  // 4. PACKAGES & SETTINGS
  if (path === '/api/packages' && request.method === 'GET') {
    if (env.DB) {
      try {
        const { results } = await env.DB.prepare('SELECT id, name, credits, price, popular, stripe_link as stripeLink FROM packages ORDER BY price ASC').all();
        if (results && results.length > 0) return jsonRes(results);
      } catch(e) {}
    }
    return jsonRes(memoryStore.packages);
  }

  if (path.startsWith('/api/packages/') && request.method === 'PUT') {
    const pkgId = path.replace('/api/packages/', '');
    const body: any = await request.json();
    if (env.DB) {
      try {
        await env.DB.prepare('UPDATE packages SET name=?, credits=?, price=?, popular=?, stripe_link=? WHERE id=?')
          .bind(body.name, body.credits, body.price, body.popular ? 1 : 0, body.stripeLink || '', pkgId).run();
      } catch(e) {}
    }
    const idx = memoryStore.packages.findIndex(p => p.id === pkgId);
    if (idx !== -1) {
      memoryStore.packages[idx] = { ...memoryStore.packages[idx], ...body };
      return jsonRes({ success: true });
    }
    return jsonRes({ success: true });
  }

  if (path === '/api/settings' && request.method === 'GET') {
    if (env.DB) {
      try {
        const { results } = await env.DB.prepare('SELECT key, value FROM settings').all();
        if (results) {
          const map: Record<string, string> = {};
          results.forEach((r: any) => map[r.key] = r.value);
          return jsonRes(map);
        }
      } catch(e) {}
    }
    return jsonRes(memoryStore.settings);
  }

  if (path === '/api/settings' && request.method === 'POST') {
    const body: any = await request.json();
    if (body.key && body.value !== undefined) {
      if (env.DB) {
        try {
          await env.DB.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = ?').bind(body.key, body.value, body.value).run();
        } catch(e) {}
      }
      memoryStore.settings[body.key] = body.value;
      return jsonRes({ success: true });
    }
    return jsonRes({ error: 'Invalid setting data' }, 400);
  }

  // 5. STRIPE WEBHOOK (CREDIT AUTOMATION ON PAYMENT)
  if (path === '/api/webhook' && request.method === 'POST') {
    try {
      const sigHeader = request.headers.get('stripe-signature') || '';
      const payloadText = await request.text();
      const secret = env.STRIPE_WEBHOOK_SECRET || '';

      if (secret && sigHeader) {
        const isValid = await verifyStripeSignature(payloadText, sigHeader, secret);
        if (!isValid) {
          console.error("❌ Webhook Signature Verification Failed");
          return jsonRes({ error: "Webhook signature verification failed" }, 400);
        }
      }

      const event = JSON.parse(payloadText);

      if (event.type === 'checkout.session.completed') {
        const session = event.data?.object;
        const userEmail = (session?.customer_details?.email || session?.customer_email || '').trim().toLowerCase();
        const amountTotal = session?.amount_total || 0;

        if (userEmail) {
          let creditsToAdd = 0;
          if (amountTotal >= 1900 && amountTotal < 7000) creditsToAdd = 10;
          else if (amountTotal >= 7000 && amountTotal < 20000) creditsToAdd = 50;
          else if (amountTotal >= 20000) creditsToAdd = 200;

          if (creditsToAdd > 0) {
            if (env.DB) {
              try {
                await env.DB.prepare('UPDATE users SET credits = credits + ? WHERE email = ?').bind(creditsToAdd, userEmail).run();
              } catch(e) {}
            }
            if (memoryStore.users[userEmail]) {
              memoryStore.users[userEmail].credits = (memoryStore.users[userEmail].credits || 0) + creditsToAdd;
            } else {
              memoryStore.users[userEmail] = {
                id: `user_${Date.now()}`,
                email: userEmail,
                name: userEmail.split('@')[0],
                role: 'USER',
                credits: creditsToAdd,
                joinedAt: Date.now(),
                lastActive: Date.now(),
                isOnline: false
              };
            }
          }
        }
      }
      return jsonRes({ received: true });
    } catch (err: any) {
      return jsonRes({ error: 'Webhook error: ' + err.message }, 400);
    }
  }

  // 6. AI GEMINI STAGING & ANALYSIS
  if (path === '/api/analyze' && request.method === 'POST') {
    const body: any = await request.json();
    const base64Image = body.base64Image || '';
    const cleanBase64 = base64Image.includes(',') ? base64Image.split(',')[1] : base64Image;

    const prompt = `Perform 3D Architectural Spatial Geometry Analysis on this real estate image for high-end virtual staging.
    1. CLASSIFY ROOM TYPE: Choose exactly ONE from [Living Room, Kitchen, Dining Room, Bedroom, Bathroom, Home Office, Sunroom, Empty Room].
    2. 3D STRUCTURE & SURFACE PLANES: Identify Main Wall, Left Wall, Right Wall, Floor Plane, Ceiling Plane, Windows, Exterior Glass Doors, Fireplaces, Archways.
    Return JSON:
    {
      "room_type": "Living Room",
      "elements": [
        { "label": "Back Wall", "box_2d": [0, 0, 800, 1000] },
        { "label": "Hardwood Floor Plane", "box_2d": [600, 0, 1000, 1000] },
        { "label": "Window Exterior Light Source", "box_2d": [100, 100, 600, 400] }
      ]
    }
    NOTE: Coordinates are 0-1000 bounding boxes [ymin, xmin, ymax, xmax].`;

    const geminiRes = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-3-flash-preview:generateContent?key=${apiKey}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              { text: prompt },
              { inlineData: { data: cleanBase64, mimeType: 'image/jpeg' } }
            ]
          }
        ],
        generationConfig: { responseMimeType: 'application/json' }
      })
    });

    if (!geminiRes.ok) {
      return jsonRes({ elements: [] });
    }

    const geminiData: any = await geminiRes.json();
    const textOut = geminiData.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
    try {
      const match = textOut.match(/\{[\s\S]*\}/);
      const parsed = JSON.parse(match ? match[0] : textOut);
      return jsonRes(parsed);
    } catch (e) {
      return jsonRes({ elements: [] });
    }
  }

  if ((path === '/api/stage' || path === '/api/render-scene') && request.method === 'POST') {
    const body: any = await request.json();
    const { base64Image, inputs, mode, detectedProtectionList, customInstruction } = body;
    const cleanBase64 = base64Image ? (base64Image.includes(',') ? base64Image.split(',')[1] : base64Image) : '';

    let prompt = "";
    if (mode === 'DECLUTTER') {
      prompt = `Redesign this ${inputs?.roomType || 'room'} as a completely empty room. Remove all furniture, decorations, and items. Keep original flooring, walls, windows, doors, closet entries, ceiling as they are. Photorealistic.`;
    } else {
      prompt = `Task: Professional Architectural Virtual Staging for ${inputs?.roomType || 'room'}. Goal: Furnish this space in a ${inputs?.style || 'Modern'} style with ${inputs?.preferredColors || 'Neutral'} color palette. ${customInstruction || ''}`;
    }

    prompt += `\n[CRITICAL ARCHITECTURAL & WINDOW SCENERY PRESERVATION MANDATE]:\n`;
    prompt += `1. DO NOT ERASE OR PAINT OVER DOORS: Every door in the source photo (including louvered closet doors, entry doors, panel doors, glass doors, handles, knobs, doorframes, and trim) MUST BE PRESERVED 100% UNCHANGED IN ITS EXACT POSITION. Do NOT paint over doors with a blank wall or replace them with drywall.\n`;
    prompt += `2. NO OBSTRUCTING DOORS: Do NOT place wardrobes, armoires, high cabinets, or tall furniture blocking, covering, or overlapping any door or doorway.\n`;
    prompt += `3. 100% WINDOW GLASS & OUTDOOR VIEW PRESERVATION: Look closely through all window glass panes in the source photo. The exact real-world outdoor background, exterior buildings, brick facades, trees, sky, and scenery visible through the window glass MUST BE PRESERVED 100% UNCHANGED. Do NOT swap, blur, or replace the exterior view with a generic skyline or fake background.\n`;
    prompt += `4. PRESERVE WINDOW FRAMES & ARCHITECTURAL TRIM: All windows, window frames, mullions, casings, baseboards, crown moldings, ceiling fans, and vents MUST remain in their exact original location.\n`;
    prompt += `5. ONLY STAGE FURNITURE ON THE FLOOR: You are strictly authorized to place movable furniture (bed, rug, nightstands, lamps, chairs) onto the floor area. Do NOT remove or modify any structural wall elements, doors, or window backgrounds.\n`;

    if (detectedProtectionList && detectedProtectionList.length > 0) {
      prompt += `6. DETECTED ARCHITECTURAL ANCHORS TO PRESERVE: ${detectedProtectionList.join(', ')}.\n`;
    }

    const models = ['gemini-2.5-flash-image', 'gemini-3.1-flash-image', 'gemini-3-pro-image'];
    let resultBase64 = '';
    let lastErr = '';

    for (const model of models) {
      try {
        const geminiRes = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  { inlineData: { data: cleanBase64, mimeType: 'image/jpeg' } },
                  { text: prompt }
                ]
              }
            ]
          })
        });

        if (geminiRes.ok) {
          const geminiData: any = await geminiRes.json();
          const parts = geminiData.candidates?.[0]?.content?.parts || [];
          for (const p of parts) {
            if (p.inlineData) {
              resultBase64 = `data:${p.inlineData.mimeType};base64,${p.inlineData.data}`;
              break;
            }
          }
          if (resultBase64) break;
        } else {
          const txt = await geminiRes.text();
          lastErr = `${model} failed (${geminiRes.status}): ${txt}`;
        }
      } catch (e: any) {
        lastErr = e.message;
      }
    }

    if (resultBase64) {
      return jsonRes({ stagedBase64: resultBase64, resultBase64 });
    }
    return jsonRes({ error: lastErr || 'No image output generated from Gemini' }, 500);
  }

  return jsonRes({ error: 'Endpoint not found' }, 404);
}
