
import { Capacitor } from "@capacitor/core";
import {
  CapacitorSQLite,
  SQLiteConnection
} from "@capacitor-community/sqlite";

const DATABASE_NAME = "rex_accounting";
const DATABASE_VERSION = 1;

let sqlite = null;
let database = null;

const DATABASE_SCHEMA = `
  CREATE TABLE IF NOT EXISTS accounts (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    category TEXT NOT NULL,
    normal_balance TEXT NOT NULL,
    is_active INTEGER NOT NULL DEFAULT 1
  );

  CREATE TABLE IF NOT EXISTS journal_entries (
    id TEXT PRIMARY KEY,
    entry_number INTEGER NOT NULL,
    entry_type TEXT NOT NULL,
    operation_type TEXT NOT NULL,
    entry_date TEXT NOT NULL,
    description TEXT,
    status TEXT NOT NULL DEFAULT 'posted',
    correction_of_entry_id TEXT,
    correction_reason TEXT,
    created_at TEXT NOT NULL,
    posted_at TEXT
  );

  CREATE TABLE IF NOT EXISTS journal_lines (
    id TEXT PRIMARY KEY,
    entry_id TEXT NOT NULL,
    account_id TEXT NOT NULL,
    debit REAL NOT NULL DEFAULT 0,
    credit REAL NOT NULL DEFAULT 0,
    description TEXT,
    FOREIGN KEY (entry_id)
      REFERENCES journal_entries(id),
    FOREIGN KEY (account_id)
      REFERENCES accounts(id),
    CHECK (debit >= 0 AND credit >= 0),
    CHECK (NOT (debit > 0 AND credit > 0))
  );

  CREATE TABLE IF NOT EXISTS saved_problems (
    id TEXT PRIMARY KEY,
    problem_number INTEGER NOT NULL,
    saved_at TEXT NOT NULL,
    stage TEXT NOT NULL,
    snapshot TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS app_settings (
    setting_key TEXT PRIMARY KEY,
    setting_value TEXT NOT NULL
  );
`;

export async function initializeDatabase() {
  if (database) return database;

  if (!Capacitor.isNativePlatform()) {
    throw new Error(
      "SQLite initialization requires the Android application."
    );
  }

  try {
    sqlite = new SQLiteConnection(CapacitorSQLite);

    database = await sqlite.createConnection(
      DATABASE_NAME,
      false,
      "no-encryption",
      DATABASE_VERSION,
      false
    );

    await database.open();

    await database.execute("PRAGMA foreign_keys = ON;");

    await database.execute(DATABASE_SCHEMA);

    return database;
  } catch (error) {
    database = null;
    console.error("REX database initialization failed:", error);
    throw error;
  }
}

export function getDatabase() {
  if (!database) {
    throw new Error("Database has not been initialized.");
  }

  return database;
}

export async function executeSQL(statement) {
  return await getDatabase().execute(statement);
}

export async function runSQL(statement, values = []) {
  return await getDatabase().run(statement, values);
}

export async function querySQL(statement, values = []) {
  return await getDatabase().query(statement, values);
}

export async function closeDatabase() {
  if (!database || !sqlite) return;

  await sqlite.closeConnection(DATABASE_NAME, false);

  database = null;
}
