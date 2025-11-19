# RAG Chatbot with Gemini File Search

A simple single-tenant RAG (Retrieval-Augmented Generation) chatbot that uses Google's Gemini AI with File Search capabilities. Upload documents and ask questions about them.

## Features

- 📤 **Document Upload**: Upload PDF, TXT, DOC, and DOCX files
- 💬 **RAG Chat**: Ask questions and get answers grounded in your uploaded documents
- 🗂️ **Document Library**: Simple organization with owner and folder metadata
- 📊 **SQLite Storage**: Single database for all data (documents metadata and chat history)
- 🎨 **Clean UI**: Simple, responsive web interface

## Architecture

### Tech Stack
- **Backend**: Node.js + TypeScript + Express
- **Database**: SQLite (better-sqlite3)
- **AI**: Google Gemini 1.5 Flash with File API
- **Frontend**: Vanilla HTML/CSS/JavaScript

### Data Model
```sql
documents table:
- id, file_name, original_name
- owner, folder
- mime_type, file_size
- gemini_file_uri, gemini_file_name
- upload_date, metadata

chat_history table:
- id, session_id
- role (user/assistant)
- content, timestamp
```

## Setup

### Prerequisites
- Node.js 18+ and npm
- Google AI API key ([Get one here](https://aistudio.google.com/app/apikey))

### Installation

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Configure environment**
   ```bash
   cp .env.example .env
   ```

   Edit `.env` and add your Gemini API key:
   ```
   GEMINI_API_KEY=your_actual_api_key_here
   PORT=3000
   DATABASE_PATH=./data/raqasa.db
   UPLOAD_DIR=./uploads
   ```

3. **Initialize database**
   ```bash
   npm run db:init
   ```

4. **Start the server**
   ```bash
   # Development mode (with auto-reload)
   npm run dev

   # Production mode
   npm run build
   npm start
   ```

5. **Open the app**
   Navigate to http://localhost:3000

## Usage

### Upload Documents
1. Click "Upload Document" button
2. Select a file (PDF, TXT, DOC, DOCX)
3. The file will be uploaded to Gemini and stored in the database
4. You'll see it appear in the document library

### Chat with Documents
1. Once you have documents uploaded, the chat input will be enabled
2. Type your question about the documents
3. The AI will analyze all uploaded documents and provide an answer
4. Chat history is automatically saved

### Manage Documents
- View all uploaded documents in the sidebar
- See owner, folder, and upload date for each document
- Delete documents using the Delete button
- Documents are organized by owner and folder for easy filtering

## API Endpoints

### Documents
- `POST /api/documents/upload` - Upload a new document
- `GET /api/documents` - List all documents
- `GET /api/documents/:id` - Get a specific document
- `DELETE /api/documents/:id` - Delete a document

### Chat
- `POST /api/chat` - Send a chat message
- `GET /api/chat/:sessionId` - Get chat history for a session

## How It Works

### File Upload Flow
1. User uploads file via web UI
2. File is saved locally using multer
3. File is uploaded to Gemini File API
4. Gemini returns a file URI
5. Document metadata is saved to SQLite database

### RAG Chat Flow
1. User sends a question
2. System retrieves all document URIs from database
3. Question + document URIs are sent to Gemini
4. Gemini analyzes documents and generates answer
5. Response is saved to chat history and displayed to user

### Gemini File Search
The app uses Google's Gemini File API to:
- Upload documents to Google's servers
- Store them with unique URIs
- Reference them in chat requests for grounding
- Automatically extract and search document content

## Configuration

### Environment Variables
- `GEMINI_API_KEY` - Your Google AI API key (required)
- `PORT` - Server port (default: 3000)
- `DATABASE_PATH` - SQLite database file path (default: ./data/raqasa.db)
- `UPLOAD_DIR` - Local file storage directory (default: ./uploads)

### File Upload Limits
- Max file size: 50MB
- Supported formats: PDF, TXT, DOC, DOCX

## Development

```bash
# Run in development mode with auto-reload
npm run dev

# Build TypeScript to JavaScript
npm run build

# Run production build
npm start

# Initialize/reset database
npm run db:init
```

## Project Structure

```
raqasaservice/
├── src/
│   ├── db/
│   │   ├── schema.sql       # Database schema
│   │   ├── init.ts          # Database initialization
│   │   └── database.ts      # Repository classes
│   ├── services/
│   │   └── gemini.ts        # Gemini AI service
│   └── server.ts            # Express server & API routes
├── public/
│   ├── index.html           # Frontend UI
│   ├── styles.css           # Styles
│   └── app.js               # Frontend logic
├── uploads/                 # Uploaded files (local storage)
├── data/                    # SQLite database
├── package.json
├── tsconfig.json
└── .env                     # Environment config
```

## Security Notes

This is a **single-tenant internal prototype**. For production use, consider:
- Add authentication and authorization
- Implement rate limiting
- Add file type validation and virus scanning
- Secure API endpoints
- Add HTTPS
- Implement proper error handling
- Add logging and monitoring

## Troubleshooting

### "GEMINI_API_KEY is not set"
Make sure you've created a `.env` file and added your API key.

### Database errors
Run `npm run db:init` to reset the database.

### File upload fails
Check that:
- File size is under 50MB
- File format is supported (PDF, TXT, DOC, DOCX)
- Upload directory has write permissions

### Chat not working
Ensure:
- At least one document is uploaded
- Gemini API key is valid
- Documents were successfully uploaded to Gemini (check server logs)

## License

MIT

## Support

For issues and questions, please check the server logs and ensure your Gemini API key is valid and has sufficient quota.
