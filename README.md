# RAG Chatbot with Gemini File Search

A simple RAG (Retrieval-Augmented Generation) chatbot built with Gemini File Search API. Upload documents, organize them in folders, and chat with an AI assistant that answers questions based on your documents.

## Features

- **Document Library**: Upload and manage documents (PDF, TXT, DOC, DOCX)
- **Folder Organization**: Organize documents into folders
- **AI Chat**: Ask questions and get answers based on your documents
- **Citation Support**: See which documents were used to answer your questions
- **Single-Tenant**: Simple architecture with one Gemini store per user

## Tech Stack

- **Frontend**: React + Vite
- **Backend**: Supabase (Database, Auth, Storage, Edge Functions)
- **AI**: Google Gemini File Search API
- **Language**: JavaScript/TypeScript (Deno for edge functions)

## Prerequisites

1. **Supabase Account**: Sign up at [supabase.com](https://supabase.com)
2. **Google AI API Key**: Get one at [aistudio.google.com](https://aistudio.google.com/apikey)
3. **Node.js**: Version 18+ installed

## Setup Instructions

### 1. Clone and Install

```bash
git clone <your-repo-url>
cd raqasaservice
npm install
```

### 2. Supabase Setup

#### Create a new Supabase project

1. Go to [supabase.com](https://supabase.com)
2. Click "New Project"
3. Fill in project details and create

#### Run Database Migrations

In your Supabase project:

1. Go to **SQL Editor**
2. Copy and paste the contents of `supabase/migrations/20240101000000_initial_schema.sql`
3. Click "Run"
4. Repeat for `supabase/migrations/20240101000001_storage_setup.sql`

#### Deploy Edge Functions

Install Supabase CLI:

```bash
npm install -g supabase
```

Login and link your project:

```bash
supabase login
supabase link --project-ref <your-project-ref>
```

Deploy functions:

```bash
supabase functions deploy gemini-upload
supabase functions deploy gemini-search
```

#### Set Environment Variables in Supabase

1. Go to **Project Settings > Edge Functions**
2. Add the following secret:
   - `GEMINI_API_KEY`: Your Google AI API key

### 3. Configure Environment Variables

Create a `.env` file in the project root:

```bash
cp .env.example .env
```

Edit `.env` and add your Supabase credentials:

```env
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key
```

Find these values in **Project Settings > API** in your Supabase dashboard.

### 4. Run the Application

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Usage

### 1. Sign Up / Sign In

- Create a new account or sign in with existing credentials
- Email confirmation is required for new accounts

### 2. Create a Folder

- Enter a folder name in the sidebar
- Click "Add" to create

### 3. Upload Documents

- Select a folder
- Click "Upload" in the Documents panel
- Choose a file (PDF, TXT, DOC, DOCX)
- Wait for processing to complete (status will show ✅ Ready)

### 4. Chat with Your Documents

- Type a question in the chat input
- The AI will search your documents and provide an answer
- Citations show which documents were used

## Architecture

### Database Schema

- **folders**: Organize documents
- **documents**: Store file metadata and Gemini file references
- **messages**: Chat history
- **user_profiles**: Store Gemini store name for each user

### Edge Functions

- **gemini-upload**: Handles document upload to Gemini File Search
- **gemini-search**: Processes chat queries using Gemini File Search

### Gemini File Search Integration

- **Store Architecture**: One store per user for complete isolation
- **Metadata Filtering**: Filter documents by folder using custom metadata
- **Citation Resolution**: Map Gemini file IDs to user-facing document names

## Key Implementation Details

### Document Upload Flow

1. Upload file to Supabase Storage
2. Create document record in database
3. Upload file to Gemini using temp file
4. Wait for ACTIVE state
5. Import to File Search Store with folder metadata
6. Update document with `gemini_file_name`

### Search Flow

1. Get user's Gemini store
2. Load chat history from database
3. Build file search config with folder filter
4. Generate content using Gemini API
5. Process citations and map to document names
6. Save messages to database

### Metadata Strategy

Documents are tagged with:
- `folder_id`: For folder-scoped search
- `user_id`: For user isolation (redundant with per-user store)
- `document_id`: For citation resolution

## Troubleshooting

### "Missing Supabase environment variables"

Make sure your `.env` file exists and contains valid credentials.

### "GEMINI_API_KEY not configured"

Set the `GEMINI_API_KEY` secret in Supabase Project Settings > Edge Functions.

### Documents stuck in "Processing" state

Check the edge function logs in Supabase Dashboard > Edge Functions > Logs.

### Chat not working

1. Ensure at least one document has status "completed"
2. Check browser console for errors
3. Verify edge functions are deployed correctly

## Development

### Local Development with Supabase

```bash
# Start Supabase locally
supabase start

# Run migrations
supabase db reset

# Serve functions locally
supabase functions serve --env-file .env.local
```

### Project Structure

```
raqasaservice/
├── src/
│   ├── components/
│   │   ├── Auth.jsx
│   │   ├── ChatPanel.jsx
│   │   └── DocumentLibrary.jsx
│   ├── lib/
│   │   └── supabase.js
│   ├── App.jsx
│   ├── main.jsx
│   └── index.css
├── supabase/
│   ├── functions/
│   │   ├── gemini-upload/
│   │   └── gemini-search/
│   └── migrations/
├── package.json
└── vite.config.js
```

## Security Notes

- Row Level Security (RLS) is enabled on all tables
- Users can only access their own data
- File storage uses path-based permissions
- Edge functions validate authentication

## Limitations

- Single-tenant prototype (not for production multi-tenant use)
- No file type validation beyond mime type
- Basic error handling
- No file size limits configured
- Chat history limited to last 50 messages per folder

## Next Steps

For production use, consider:

- [ ] Add file size limits and validation
- [ ] Implement proper error boundaries
- [ ] Add loading states and progress indicators
- [ ] Implement file preview functionality
- [ ] Add document search within library
- [ ] Export chat history
- [ ] Add user settings and preferences
- [ ] Implement rate limiting
- [ ] Add comprehensive error logging
- [ ] Set up monitoring and alerts

## License

MIT

## Support

For issues related to:
- **Gemini API**: See [Gemini File Search Integration Handbook](docs/gemini-handbook.md)
- **Supabase**: Check [Supabase Documentation](https://supabase.com/docs)
- **This project**: Open an issue on GitHub
