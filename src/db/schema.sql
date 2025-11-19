-- Documents table for tracking uploaded files
CREATE TABLE IF NOT EXISTS documents (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  file_name TEXT NOT NULL,
  original_name TEXT NOT NULL,
  owner TEXT NOT NULL,
  folder TEXT DEFAULT 'root',
  mime_type TEXT,
  file_size INTEGER,
  gemini_file_uri TEXT,
  gemini_file_name TEXT,
  upload_date DATETIME DEFAULT CURRENT_TIMESTAMP,
  metadata TEXT
);

-- Chat history table
CREATE TABLE IF NOT EXISTS chat_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id TEXT NOT NULL,
  role TEXT NOT NULL,
  content TEXT NOT NULL,
  timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_documents_owner ON documents(owner);
CREATE INDEX IF NOT EXISTS idx_documents_folder ON documents(folder);
CREATE INDEX IF NOT EXISTS idx_chat_session ON chat_history(session_id);
