import fs from 'node:fs';
import path from 'node:path';
import { createInitialSeedDatabase, type RailSaathiDatabase } from './seedData.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'railsaathi-db.json');

class RailSaathiStore {
  private db: RailSaathiDatabase;
  private listeners = new Map<string, Set<(payload: unknown) => void>>();

  constructor() {
    this.db = this.loadFromDisk();
  }

  private loadFromDisk(): RailSaathiDatabase {
    try {
      if (fs.existsSync(DB_FILE)) {
        const raw = fs.readFileSync(DB_FILE, 'utf-8');
        const parsed = JSON.parse(raw) as RailSaathiDatabase;
        if (parsed && Array.isArray(parsed.passengers) && parsed.passengers.length >= 10) {
          return parsed;
        }
      }
    } catch {
      // Fallback to fresh seed if corrupted
    }
    const seed = createInitialSeedDatabase();
    this.saveToDisk(seed);
    return seed;
  }

  private saveToDisk(data: RailSaathiDatabase): void {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const tmpFile = `${DB_FILE}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(data, null, 2), 'utf-8');
    fs.renameSync(tmpFile, DB_FILE);
  }

  public getSnapshot(): RailSaathiDatabase {
    return this.db;
  }

  /**
   * Simulates Java @Transactional atomic execution with full rollback on error.
   */
  public runTransaction<T>(fn: (draft: RailSaathiDatabase) => T): T {
    const backup: RailSaathiDatabase = structuredClone(this.db);
    try {
      const result = fn(this.db);
      this.saveToDisk(this.db);
      return result;
    } catch (err) {
      this.db = backup;
      throw err;
    }
  }

  public resetToSeed(): RailSaathiDatabase {
    const seed = createInitialSeedDatabase();
    this.db = seed;
    this.saveToDisk(seed);
    return seed;
  }

  public subscribeNotifications(passengerId: string, cb: (payload: unknown) => void): () => void {
    if (!this.listeners.has(passengerId)) {
      this.listeners.set(passengerId, new Set());
    }
    this.listeners.get(passengerId)!.add(cb);
    return () => {
      this.listeners.get(passengerId)?.delete(cb);
    };
  }

  public emitNotification(passengerId: string, payload: unknown): void {
    const set = this.listeners.get(passengerId);
    if (!set) return;
    for (const cb of set) {
      try {
        cb(payload);
      } catch {
        // ignore closed listener
      }
    }
  }
}

export const store = new RailSaathiStore();
