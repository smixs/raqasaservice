import Database from 'better-sqlite3';
import * as fs from 'fs';
import * as path from 'path';

const DB_PATH = process.env.DATABASE_PATH || './data/raqasa.db';
const DATA_DIR = path.dirname(DB_PATH);

// Ensure data directory exists
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

// Initialize database
export function initDatabase() {
  const db = new Database(DB_PATH);

  const schema = fs.readFileSync(
    path.join(__dirname, 'schema.sql'),
    'utf-8'
  );

  db.exec(schema);
  console.log('Database initialized successfully');

  return db;
}

// Run if called directly
if (require.main === module) {
  initDatabase();
}
