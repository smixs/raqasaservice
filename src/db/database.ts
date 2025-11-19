import Database from 'better-sqlite3';
import { initDatabase } from './init';

let db: Database.Database | null = null;

export function getDb(): Database.Database {
  if (!db) {
    db = initDatabase();
  }
  return db;
}

export interface Document {
  id?: number;
  file_name: string;
  original_name: string;
  owner: string;
  folder: string;
  mime_type?: string;
  file_size?: number;
  gemini_file_uri?: string;
  gemini_file_name?: string;
  upload_date?: string;
  metadata?: string;
}

export interface ChatMessage {
  id?: number;
  session_id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp?: string;
}

export class DocumentRepository {
  private db: Database.Database;

  constructor() {
    this.db = getDb();
  }

  create(doc: Omit<Document, 'id' | 'upload_date'>): number {
    const stmt = this.db.prepare(`
      INSERT INTO documents (file_name, original_name, owner, folder, mime_type, file_size, gemini_file_uri, gemini_file_name, metadata)
      VALUES (@file_name, @original_name, @owner, @folder, @mime_type, @file_size, @gemini_file_uri, @gemini_file_name, @metadata)
    `);

    const result = stmt.run(doc);
    return result.lastInsertRowid as number;
  }

  findAll(owner?: string, folder?: string): Document[] {
    let query = 'SELECT * FROM documents WHERE 1=1';
    const params: any = {};

    if (owner) {
      query += ' AND owner = @owner';
      params.owner = owner;
    }

    if (folder) {
      query += ' AND folder = @folder';
      params.folder = folder;
    }

    query += ' ORDER BY upload_date DESC';

    const stmt = this.db.prepare(query);
    return stmt.all(params) as Document[];
  }

  findById(id: number): Document | undefined {
    const stmt = this.db.prepare('SELECT * FROM documents WHERE id = ?');
    return stmt.get(id) as Document | undefined;
  }

  delete(id: number): boolean {
    const stmt = this.db.prepare('DELETE FROM documents WHERE id = ?');
    const result = stmt.run(id);
    return result.changes > 0;
  }
}

export class ChatRepository {
  private db: Database.Database;

  constructor() {
    this.db = getDb();
  }

  create(message: Omit<ChatMessage, 'id' | 'timestamp'>): number {
    const stmt = this.db.prepare(`
      INSERT INTO chat_history (session_id, role, content)
      VALUES (@session_id, @role, @content)
    `);

    const result = stmt.run(message);
    return result.lastInsertRowid as number;
  }

  findBySession(sessionId: string): ChatMessage[] {
    const stmt = this.db.prepare(
      'SELECT * FROM chat_history WHERE session_id = ? ORDER BY timestamp ASC'
    );
    return stmt.all(sessionId) as ChatMessage[];
  }
}
