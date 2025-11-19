import express, { Request, Response } from 'express';
import cors from 'cors';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import dotenv from 'dotenv';
import { DocumentRepository, ChatRepository } from './db/database';
import { geminiService } from './services/gemini';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;
const UPLOAD_DIR = process.env.UPLOAD_DIR || './uploads';

// Ensure upload directory exists
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, UPLOAD_DIR);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    cb(null, uniqueSuffix + '-' + file.originalname);
  },
});

const upload = multer({
  storage,
  limits: {
    fileSize: 50 * 1024 * 1024, // 50MB limit
  },
});

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// Repositories
const docRepo = new DocumentRepository();
const chatRepo = new ChatRepository();

// Health check
app.get('/api/health', (req: Request, res: Response) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Upload document
app.post('/api/documents/upload', upload.single('file'), async (req: Request, res: Response) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    const { owner = 'default', folder = 'root' } = req.body;

    // Upload to Gemini
    const geminiFile = await geminiService.uploadFile(
      req.file.path,
      req.file.mimetype,
      req.file.originalname
    );

    // Save to database
    const docId = docRepo.create({
      file_name: req.file.filename,
      original_name: req.file.originalname,
      owner,
      folder,
      mime_type: req.file.mimetype,
      file_size: req.file.size,
      gemini_file_uri: geminiFile.uri,
      gemini_file_name: geminiFile.name,
      metadata: JSON.stringify({
        displayName: geminiFile.displayName,
      }),
    });

    res.json({
      success: true,
      document: {
        id: docId,
        originalName: req.file.originalname,
        geminiUri: geminiFile.uri,
      },
    });
  } catch (error: any) {
    console.error('Upload error:', error);
    res.status(500).json({ error: error.message || 'Failed to upload document' });
  }
});

// List documents
app.get('/api/documents', (req: Request, res: Response) => {
  try {
    const { owner, folder } = req.query;
    const documents = docRepo.findAll(
      owner as string | undefined,
      folder as string | undefined
    );
    res.json({ documents });
  } catch (error: any) {
    console.error('List documents error:', error);
    res.status(500).json({ error: error.message || 'Failed to list documents' });
  }
});

// Get single document
app.get('/api/documents/:id', (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id);
    const document = docRepo.findById(id);

    if (!document) {
      return res.status(404).json({ error: 'Document not found' });
    }

    res.json({ document });
  } catch (error: any) {
    console.error('Get document error:', error);
    res.status(500).json({ error: error.message || 'Failed to get document' });
  }
});

// Delete document
app.delete('/api/documents/:id', async (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id);
    const document = docRepo.findById(id);

    if (!document) {
      return res.status(404).json({ error: 'Document not found' });
    }

    // Delete from Gemini
    if (document.gemini_file_name) {
      try {
        await geminiService.deleteFile(document.gemini_file_name);
      } catch (error) {
        console.error('Error deleting from Gemini:', error);
      }
    }

    // Delete local file
    const filePath = path.join(UPLOAD_DIR, document.file_name);
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }

    // Delete from database
    docRepo.delete(id);

    res.json({ success: true });
  } catch (error: any) {
    console.error('Delete document error:', error);
    res.status(500).json({ error: error.message || 'Failed to delete document' });
  }
});

// Chat with documents
app.post('/api/chat', async (req: Request, res: Response) => {
  try {
    const { query, sessionId = 'default', useDocuments = true } = req.body;

    if (!query) {
      return res.status(400).json({ error: 'Query is required' });
    }

    let response: string;

    if (useDocuments) {
      // Get all documents to use for grounding
      const documents = docRepo.findAll();

      if (documents.length === 0) {
        return res.status(400).json({
          error: 'No documents available. Please upload documents first.',
        });
      }

      const fileUris = documents
        .filter((doc) => doc.gemini_file_uri)
        .map((doc) => doc.gemini_file_uri!);

      if (fileUris.length === 0) {
        return res.status(400).json({
          error: 'No valid document URIs found',
        });
      }

      response = await geminiService.chatWithDocuments(query, fileUris);
    } else {
      // Chat without documents
      const history = chatRepo.findBySession(sessionId);
      response = await geminiService.chat(query, history);
    }

    // Save to chat history
    chatRepo.create({
      session_id: sessionId,
      role: 'user',
      content: query,
    });

    chatRepo.create({
      session_id: sessionId,
      role: 'assistant',
      content: response,
    });

    res.json({
      response,
      sessionId,
    });
  } catch (error: any) {
    console.error('Chat error:', error);
    res.status(500).json({ error: error.message || 'Failed to process chat' });
  }
});

// Get chat history
app.get('/api/chat/:sessionId', (req: Request, res: Response) => {
  try {
    const { sessionId } = req.params;
    const history = chatRepo.findBySession(sessionId);
    res.json({ history });
  } catch (error: any) {
    console.error('Get chat history error:', error);
    res.status(500).json({ error: error.message || 'Failed to get chat history' });
  }
});

// Start server
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
