import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';

export function openDb(file) {
  if (file !== ':memory:') fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;');
  db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT NOT NULL UNIQUE COLLATE NOCASE,
    name TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS profiles (
    user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    sex TEXT, birth_year INTEGER, height_cm REAL, weight_kg REAL, target_weight_kg REAL,
    level TEXT, goal TEXT, activity TEXT DEFAULT 'moderate',
    diet TEXT DEFAULT 'none', allergens TEXT DEFAULT '[]',
    days_per_week INTEGER DEFAULT 3, equipment TEXT DEFAULT '["barbell","dumbbell","machine","cable","bodyweight"]',
    injuries TEXT DEFAULT '[]', units TEXT DEFAULT 'metric',
    active_program TEXT, onboarded INTEGER DEFAULT 0,
    settings TEXT DEFAULT '{}',
    xp INTEGER DEFAULT 0
  );
  CREATE TABLE IF NOT EXISTS templates (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name TEXT NOT NULL, exercises TEXT NOT NULL, source TEXT DEFAULT 'custom',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS planned (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    date TEXT NOT NULL, name TEXT NOT NULL, exercises TEXT NOT NULL,
    program_id TEXT, day_key TEXT, workout_id INTEGER
  );
  CREATE INDEX IF NOT EXISTS planned_user_date ON planned(user_id, date);
  CREATE TABLE IF NOT EXISTS workouts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name TEXT NOT NULL, date TEXT NOT NULL,
    started_at INTEGER NOT NULL, completed_at INTEGER, duration_sec INTEGER,
    status TEXT NOT NULL DEFAULT 'active', plan TEXT NOT NULL DEFAULT '[]',
    planned_id INTEGER, notes TEXT, volume REAL DEFAULT 0, xp INTEGER DEFAULT 0
  );
  CREATE INDEX IF NOT EXISTS workouts_user_date ON workouts(user_id, date);
  CREATE TABLE IF NOT EXISTS sets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    workout_id INTEGER NOT NULL REFERENCES workouts(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    exercise_id TEXT NOT NULL, set_index INTEGER NOT NULL,
    reps INTEGER NOT NULL, weight REAL NOT NULL DEFAULT 0, rpe REAL,
    is_pr INTEGER DEFAULT 0, created_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS sets_user_ex ON sets(user_id, exercise_id);
  CREATE TABLE IF NOT EXISTS body_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    date TEXT NOT NULL, weight REAL, body_fat REAL, chest REAL, waist REAL, arms REAL, thighs REAL, hips REAL
  );
  CREATE INDEX IF NOT EXISTS body_user_date ON body_logs(user_id, date);
  CREATE TABLE IF NOT EXISTS photos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    date TEXT NOT NULL, pose TEXT NOT NULL, mime TEXT NOT NULL, file TEXT NOT NULL, note TEXT, weight REAL
  );
  CREATE TABLE IF NOT EXISTS food_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    date TEXT NOT NULL, meal TEXT NOT NULL, name TEXT NOT NULL, food_id TEXT, recipe_id TEXT,
    grams REAL, kcal REAL NOT NULL, p REAL NOT NULL, c REAL NOT NULL, f REAL NOT NULL,
    created_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS food_user_date ON food_logs(user_id, date);
  CREATE TABLE IF NOT EXISTS custom_foods (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name TEXT NOT NULL, kcal REAL NOT NULL, p REAL NOT NULL, c REAL NOT NULL, f REAL NOT NULL, serving REAL DEFAULT 100
  );
  CREATE TABLE IF NOT EXISTS water_logs (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    date TEXT NOT NULL, ml INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (user_id, date)
  );
  CREATE TABLE IF NOT EXISTS meal_plans (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    date TEXT NOT NULL, meal TEXT NOT NULL, recipe_id TEXT NOT NULL, servings REAL NOT NULL DEFAULT 1,
    UNIQUE(user_id, date, meal)
  );
  CREATE TABLE IF NOT EXISTS checkins (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    date TEXT NOT NULL, sleep_hours REAL, sleep_quality INTEGER, soreness INTEGER, energy INTEGER, stress INTEGER, score INTEGER,
    PRIMARY KEY (user_id, date)
  );
  CREATE TABLE IF NOT EXISTS lessons_done (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    lesson_id TEXT NOT NULL, done_at TEXT NOT NULL DEFAULT (datetime('now')),
    PRIMARY KEY (user_id, lesson_id)
  );
  CREATE TABLE IF NOT EXISTS achievements (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    badge_id TEXT NOT NULL, earned_at TEXT NOT NULL DEFAULT (datetime('now')),
    PRIMARY KEY (user_id, badge_id)
  );
  CREATE TABLE IF NOT EXISTS challenge_claims (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    challenge_id TEXT NOT NULL, period TEXT NOT NULL, claimed_at TEXT NOT NULL DEFAULT (datetime('now')),
    PRIMARY KEY (user_id, challenge_id, period)
  );
  CREATE TABLE IF NOT EXISTS xp_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    amount INTEGER NOT NULL, reason TEXT NOT NULL, ref TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE UNIQUE INDEX IF NOT EXISTS xp_unique_ref ON xp_events(user_id, reason, ref) WHERE ref IS NOT NULL;
  CREATE TABLE IF NOT EXISTS ai_messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role TEXT NOT NULL, content TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  `);
  return db;
}

// Run fn inside a transaction.
export function tx(db, fn) {
  db.exec('BEGIN');
  try { const r = fn(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; }
}
