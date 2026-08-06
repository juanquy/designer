import { AppUser, UserRole, CreditPackage } from "../types";

// Dynamic API URL handling
const API_URL = process.env.VITE_API_URL || '/api';

export class UserService {
  
  // NOTE: In the Async version, we don't cache users in the service class.
  // We fetch them on demand or let the App component handle state.

  constructor() {
    // No initialization needed for stateless API client
  }

  /**
   * Register a new user via Backend API
   */
  async registerUser(email: string, password: string, name: string, role: UserRole = 'USER'): Promise<AppUser> {
    const response = await fetch(`${API_URL}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, name, role })
    });

    if (!response.ok) {
        const err = await response.json();
        throw new Error(err.error || 'Registration failed');
    }

    return await response.json();
  }

  /**
   * Authenticate via Backend API
   */
  async authenticate(email: string, password: string): Promise<AppUser | null> {
    try {
        const response = await fetch(`${API_URL}/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password })
        });

        if (response.ok) {
            return await response.json();
        }
        return null;
    } catch (e) {
        console.error("Auth error", e);
        return null;
    }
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
   * Gets user details from API
   */
  async getUser(email: string): Promise<AppUser | undefined> {
    try {
        const response = await fetch(`${API_URL}/users/${encodeURIComponent(email)}`);
        if (response.ok) return await response.json();
        return undefined;
    } catch (e) { return undefined; }
  }

  /**
   * Admin: Get all users
   */
  async getAllUsers(): Promise<AppUser[]> {
    try {
        const response = await fetch(`${API_URL}/users`);
        if (response.ok) return await response.json();
        return [];
    } catch (e) { return []; }
  }

  /**
   * Admin: Update Credits (Can be negative to subtract)
   */
  async addCredits(email: string, amount: number) {
    // First get current balance to calculate new balance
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
    await fetch(`${API_URL}/users/update`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, updates })
    });
  }

  async deleteUser(email: string) {
    await fetch(`${API_URL}/users/${encodeURIComponent(email)}`, {
        method: 'DELETE'
    });
  }

  // --- PACKAGE MANAGEMENT ---

  async getPackages(): Promise<CreditPackage[]> {
      try {
          const response = await fetch(`${API_URL}/packages`);
          if (response.ok) return await response.json();
          return [];
      } catch (e) { return []; }
  }

  async updatePackage(pkg: CreditPackage) {
      await fetch(`${API_URL}/packages/${pkg.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(pkg)
      });
  }

  // --- SETTINGS MANAGEMENT ---
  async getSettings(): Promise<Record<string, string>> {
      try {
          const response = await fetch(`${API_URL}/settings`);
          if (response.ok) return await response.json();
          return {};
      } catch (e) { return {}; }
  }

  async updateSetting(key: string, value: string) {
      await fetch(`${API_URL}/settings`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ key, value })
      });
  }
}

export const userService = new UserService();