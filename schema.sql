-- Cloudflare D1 Database Schema for EstateVision AI

CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT UNIQUE NOT NULL,
    name TEXT,
    password TEXT,
    role TEXT DEFAULT 'USER',
    credits INTEGER DEFAULT 3,
    joined_at BIGINT,
    last_active BIGINT,
    is_online INTEGER DEFAULT 0
);

CREATE TABLE IF NOT EXISTS packages (
    id TEXT PRIMARY KEY,
    name TEXT,
    credits INTEGER,
    price INTEGER,
    popular INTEGER DEFAULT 0,
    stripe_link TEXT
);

CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT
);

-- Seed Sole Master Admin
INSERT INTO users (id, email, name, password, role, credits, joined_at, last_active, is_online)
VALUES ('admin_1', 'admin@statevision.ai', 'Administrator', 'C4plasticbomb@1968!', 'ADMIN', 9999, 1700000000000, 1700000000000, 1)
ON CONFLICT (email) DO UPDATE SET password = EXCLUDED.password, role = 'ADMIN', credits = 9999;

-- Seed Default Credit Packages
INSERT INTO packages (id, name, credits, price, popular, stripe_link) VALUES
('pkg_1', 'Starter Pack', 10, 19, 0, ''),
('pkg_2', 'Pro Pack', 50, 79, 1, ''),
('pkg_3', 'Enterprise', 200, 249, 0, '')
ON CONFLICT (id) DO NOTHING;

-- Seed Default App Settings
INSERT INTO settings (key, value) VALUES ('initial_credits', '3')
ON CONFLICT (key) DO NOTHING;
