import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';

const CONFIGURED_DB_PATH = process.env.CATALYST_DB_PATH || path.join(process.cwd(), 'data', 'catalyst.db');

// On Vercel, the deployment bundle (including this file's data/*.db) is
// read-only at runtime -- only /tmp is writable. Copy the bundled db there
// on cold start so better-sqlite3 can still open it read-write and set WAL
// mode. This is read-only-workload friendly (e.g. a demo/sandbox deploy);
// it does not make ingestion writes persist across cold starts or new
// deployments -- see README's Deployment section for the real fix (Postgres).
function resolveDbPath(): string {
  if (!process.env.VERCEL) return CONFIGURED_DB_PATH;
  const tmpPath = path.join('/tmp', path.basename(CONFIGURED_DB_PATH));
  if (!fs.existsSync(tmpPath) && fs.existsSync(CONFIGURED_DB_PATH)) {
    fs.copyFileSync(CONFIGURED_DB_PATH, tmpPath);
  }
  return tmpPath;
}

const DB_PATH = resolveDbPath();

let db: Database.Database | null = null;

export function getDb(): Database.Database {
  if (db) return db;

  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
  db = new Database(DB_PATH);
  db.pragma('journal_mode = WAL');

  const schema = fs.readFileSync(path.join(process.cwd(), 'db', 'schema.sql'), 'utf-8');
  db.exec(schema);

  return db;
}

export function closeDb(): void {
  db?.close();
  db = null;
}
