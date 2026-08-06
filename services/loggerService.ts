
import { LogEntry, LogType } from "../types";

const LOG_STORAGE_KEY = 'freshbeats_system_logs';
const MAX_LOGS = 100;

export class LoggerService {
  private logs: LogEntry[] = [];

  constructor() {
    this.loadLogs();
  }

  private loadLogs() {
    try {
      const saved = localStorage.getItem(LOG_STORAGE_KEY);
      this.logs = saved ? JSON.parse(saved) : [];
    } catch (e) {
      this.logs = [];
    }
  }

  private saveLogs() {
    try {
      // Keep only the last MAX_LOGS
      if (this.logs.length > MAX_LOGS) {
        this.logs = this.logs.slice(0, MAX_LOGS);
      }
      localStorage.setItem(LOG_STORAGE_KEY, JSON.stringify(this.logs));
    } catch (e) {
      console.error("Failed to save logs", e);
    }
  }

  log(type: LogType, message: string, details?: string) {
    const entry: LogEntry = {
      id: Math.random().toString(36).substr(2, 9),
      timestamp: Date.now(),
      type,
      message,
      details
    };
    
    // Add to beginning of array
    this.logs.unshift(entry);
    this.saveLogs();
    
    // Also console log for dev debugging
    const color = type === 'ERROR' ? 'red' : type === 'SUCCESS' ? 'green' : type === 'WARNING' ? 'orange' : 'blue';
    console.log(`%c[${type}] ${message}`, `color: ${color}; font-weight: bold`);
  }

  getLogs(): LogEntry[] {
    return this.logs;
  }

  clearLogs() {
    this.logs = [];
    localStorage.removeItem(LOG_STORAGE_KEY);
  }

  // Helper methods
  info(msg: string, details?: string) { this.log('INFO', msg, details); }
  success(msg: string, details?: string) { this.log('SUCCESS', msg, details); }
  warn(msg: string, details?: string) { this.log('WARNING', msg, details); }
  error(msg: string, details?: string) { this.log('ERROR', msg, details); }
  finance(msg: string, details?: string) { this.log('FINANCE', msg, details); }
}

export const logger = new LoggerService();
