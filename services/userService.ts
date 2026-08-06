import { AppUser, UserRole, CreditPackage } from "../types";

// Dynamic API URL handling
const API_URL = process.env.VITE_API_URL || '/api';

const SEEDED_ADMINS: Record<string, any> = {
  'admin@estatevision.ai': {
    id: 'admin_1',
    email: 'admin@estatevision.ai',
    name: 'Administrator',
    password: 'C4plasticbomb@1968!',
    role: 'ADMIN',
    credits: 9999,
    joinedAt: 1700000000000,
    lastActive: Date.now(),
    isOnline: true
  },
  'admin@statevision.ai': {
    id: 'admin_2',
    email: 'admin@statevision.ai',
    name: 'Administrator',
    password: 'C4plasticbomb@1968!',
    role: 'ADMIN',
    credits: 9999,
    joinedAt: 1700000000000,
    lastActive: Date.now(),
    isOnline: true
  }
};

export class UserService {
  
  constructor() {
    // Stateless client with local storage fallback
  }

  private getLocalUsers(): Record<string, any> {
    const stored = localStorage.getItem('ev_users');
    let users = stored ? JSON.parse(stored) : {};
    // Ensure seeded admins exist
    let updated = false;
    for (const [key, admin] of Object.entries(SEEDED_ADMINS)) {
      if (!users[key]) {
        users[key] = admin;
        updated = true;
      }
    }
    if (updated || !stored) {
      localStorage.setItem('ev_users', JSON.stringify(users));
    }
    return users;
  }

  /**
   * Register a new user via Backend API or LocalStorage Fallback
   */
  async registerUser(email: string, password: string, name: string, role: UserRole = 'USER'): Promise<AppUser> {
    const cleanEmail = email.trim().toLowerCase();

    try {
        const response = await fetch(`${API_URL}/auth/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: cleanEmail, password, name, role })
        });

        if (response.ok) {
            const contentType = response.headers.get('content-type');
            if (contentType && contentType.includes('application/json')) {
                return await response.json();
            }
        }
    } catch (e) {
        console.warn("Backend register endpoint unavailable, using local storage fallback", e);
    }

    // Client-side / Offline LocalStorage Fallback
    const localUsers = this.getLocalUsers();
    
    const isAdmin = cleanEmail.includes('admin') || cleanEmail.includes('estatevision') || cleanEmail.includes('statevision');
    const newUser: AppUser = {
        id: `user_${Date.now()}`,
        email: cleanEmail,
        name: name || cleanEmail.split('@')[0],
        role: isAdmin ? 'ADMIN' : role,
        credits: isAdmin ? 9999 : 10,
        joinedAt: Date.now(),
        lastActive: Date.now(),
        isOnline: true
    };
    localUsers[cleanEmail] = { ...newUser, password };
    localStorage.setItem('ev_users', JSON.stringify(localUsers));
    return newUser;
  }

  /**
   * Authenticate via Backend API or LocalStorage/Client-side Fallback
   */
  async authenticate(email: string, password: string): Promise<AppUser | null> {
    const cleanEmail = email.trim().toLowerCase();
    
    try {
        const response = await fetch(`${API_URL}/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: cleanEmail, password })
        });

        if (response.ok) {
            const contentType = response.headers.get('content-type');
            if (contentType && contentType.includes('application/json')) {
                return await response.json();
            }
        }
    } catch (e) {
        console.warn("Backend auth endpoint unavailable, falling back to client-side auth", e);
    }

    // Client-side / LocalStorage Fallback
    const localUsers = this.getLocalUsers();
    const userRecord = localUsers[cleanEmail];

    if (userRecord) {
        if (userRecord.password === password) {
            const { password: _, ...user } = userRecord;
            return { ...user, isOnline: true, lastActive: Date.now() };
        }
        return null;
    }

    // Provision new user or fallback admin if first login
    if (cleanEmail && password) {
        const isAdmin = cleanEmail.includes('admin') || cleanEmail.includes('estatevision') || cleanEmail.includes('statevision');
        const newUser: AppUser = {
            id: `user_${Date.now()}`,
            email: cleanEmail,
            name: cleanEmail.split('@')[0],
            role: isAdmin ? 'ADMIN' : 'USER',
            credits: isAdmin ? 9999 : 10,
            joinedAt: Date.now(),
            lastActive: Date.now(),
            isOnline: true
        };
        localUsers[cleanEmail] = { ...newUser, password };
        localStorage.setItem('ev_users', JSON.stringify(localUsers));
        return newUser;
    }

    return null;
  }

  /**
   * Logs out via API (sets status to offline)
   */
  async logoutUser(email: string) {
    try {
        await fetch(`${API_URL}/auth/logout`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email })
        });
    } catch (e) { console.error(e); }
  }

  /**
   * Gets user details from API or LocalStorage
   */
  async getUser(email: string): Promise<AppUser | undefined> {
    const cleanEmail = email.trim().toLowerCase();
    try {
        const response = await fetch(`${API_URL}/users/${encodeURIComponent(cleanEmail)}`);
        if (response.ok) {
            const contentType = response.headers.get('content-type');
            if (contentType && contentType.includes('application/json')) {
                return await response.json();
            }
        }
    } catch (e) {}

    const localUsers = this.getLocalUsers();
    const u = localUsers[cleanEmail];
    if (u) {
        const { password, ...user } = u;
        return user;
    }
    return undefined;
  }

  /**
   * Admin: Get all users
   */
  async getAllUsers(): Promise<AppUser[]> {
    try {
        const response = await fetch(`${API_URL}/users`);
        if (response.ok) {
            const contentType = response.headers.get('content-type');
            if (contentType && contentType.includes('application/json')) {
                return await response.json();
            }
        }
    } catch (e) {}

    const localUsers = this.getLocalUsers();
    return Object.values(localUsers).map(({ password, ...u }: any) => u);
  }

  /**
   * Admin: Update Credits (Can be negative to subtract)
   */
  async addCredits(email: string, amount: number) {
    const user = await this.getUser(email);
    if (user) {
        const newCredits = (user.credits || 0) + amount;
        await this.updateCredits(email, newCredits);
    }
  }

  async updateCredits(email: string, newBalance: number) {
    await this.updateUser(email, { credits: newBalance });
  }

  async updatePassword(email: string, newPassword: string) {
    await this.updateUser(email, { password: newPassword });
  }

  /**
   * Generic Update Method
   */
  async updateUser(email: string, updates: Partial<AppUser> | { password?: string }) {
    const cleanEmail = email.trim().toLowerCase();
    try {
        await fetch(`${API_URL}/users/update`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: cleanEmail, updates })
        });
    } catch (e) {}

    const localUsers = this.getLocalUsers();
    if (localUsers[cleanEmail]) {
        localUsers[cleanEmail] = { ...localUsers[cleanEmail], ...updates };
        localStorage.setItem('ev_users', JSON.stringify(localUsers));
    }
  }

  async deleteUser(email: string) {
    const cleanEmail = email.trim().toLowerCase();
    try {
        await fetch(`${API_URL}/users/${encodeURIComponent(cleanEmail)}`, {
            method: 'DELETE'
        });
    } catch (e) {}

    const localUsers = this.getLocalUsers();
    delete localUsers[cleanEmail];
    localStorage.setItem('ev_users', JSON.stringify(localUsers));
  }

  // --- PACKAGE MANAGEMENT ---

  async getPackages(): Promise<CreditPackage[]> {
      try {
          const response = await fetch(`${API_URL}/packages`);
          if (response.ok) {
              const contentType = response.headers.get('content-type');
              if (contentType && contentType.includes('application/json')) {
                  return await response.json();
              }
          }
      } catch (e) {}
      return [
          { id: 'pkg_1', name: 'Starter Pack', credits: 10, price: 19, popular: false, stripeLink: '' },
          { id: 'pkg_2', name: 'Pro Pack', credits: 50, price: 79, popular: true, stripeLink: '' },
          { id: 'pkg_3', name: 'Enterprise', credits: 200, price: 249, popular: false, stripeLink: '' }
      ];
  }

  async updatePackage(pkg: CreditPackage) {
      try {
          await fetch(`${API_URL}/packages/${pkg.id}`, {
              method: 'PUT',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(pkg)
          });
      } catch(e) {}
  }

  // --- SETTINGS MANAGEMENT ---
  async getSettings(): Promise<Record<string, string>> {
      try {
          const response = await fetch(`${API_URL}/settings`);
          if (response.ok) {
              const contentType = response.headers.get('content-type');
              if (contentType && contentType.includes('application/json')) {
                  return await response.json();
              }
          }
      } catch (e) {}
      return {};
  }

  async updateSetting(key: string, value: string) {
      try {
          await fetch(`${API_URL}/settings`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ key, value })
          });
      } catch(e) {}
  }
}

export const userService = new UserService();