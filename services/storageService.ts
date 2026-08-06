
import { StagedImage } from "../types";

const DB_NAME = 'FreshbeatsDB';
const STORE_NAME = 'images';
const DB_VERSION = 1;

export class StorageService {
  private db: IDBDatabase | null = null;

  async init(): Promise<void> {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onerror = () => reject(request.error);
      
      request.onsuccess = () => {
        this.db = request.result;
        resolve();
      };

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        }
      };
    });
  }

  async saveImages(images: StagedImage[]): Promise<void> {
    if (!this.db) await this.init();
    
    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([STORE_NAME], 'readwrite');
      const store = transaction.objectStore(STORE_NAME);
      
      // Clear current state and replace with new state (simple sync)
      // For a production app, you might want more granular updates
      const clearRequest = store.clear();
      
      clearRequest.onsuccess = () => {
        let completed = 0;
        if (images.length === 0) {
            resolve();
            return;
        }

        images.forEach(img => {
          const request = store.add(img);
          request.onsuccess = () => {
            completed++;
            if (completed === images.length) resolve();
          };
          request.onerror = () => reject(request.error);
        });
      };
      
      clearRequest.onerror = () => reject(clearRequest.error);
    });
  }

  async loadImages(): Promise<StagedImage[]> {
    if (!this.db) await this.init();

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([STORE_NAME], 'readonly');
      const store = transaction.objectStore(STORE_NAME);
      const request = store.getAll();

      request.onsuccess = () => {
        resolve(request.result as StagedImage[]);
      };

      request.onerror = () => reject(request.error);
    });
  }

  async clearAll(): Promise<void> {
    try {
      if (!this.db) await this.init();
      
      return new Promise((resolve, reject) => {
          // Robust check: Ensure store exists before trying to clear it
          if (!this.db || !this.db.objectStoreNames.contains(STORE_NAME)) {
             resolve();
             return;
          }

          const transaction = this.db.transaction([STORE_NAME], 'readwrite');
          const store = transaction.objectStore(STORE_NAME);
          const request = store.clear();
          
          transaction.oncomplete = () => resolve();
          transaction.onerror = () => reject(transaction.error);
          request.onerror = () => reject(request.error);
      });
    } catch (e) {
      console.warn("Storage clearAll failed gracefully:", e);
      return Promise.resolve(); // Fail safe to not block logout
    }
  }
}

export const storageService = new StorageService();
