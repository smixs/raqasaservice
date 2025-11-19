import { GoogleGenAI } from "npm:@google/genai@1.29.1";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

async function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

Deno.serve(async (req) => {
  // Handle CORS
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const GEMINI_API_KEY = Deno.env.get('GEMINI_API_KEY');
    if (!GEMINI_API_KEY) {
      throw new Error('GEMINI_API_KEY not configured');
    }

    // Initialize Supabase client
    const authHeader = req.headers.get('Authorization')!;
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      { global: { headers: { Authorization: authHeader } } }
    );

    // Get authenticated user
    const { data: { user }, error: userError } = await supabaseClient.auth.getUser();
    if (userError || !user) {
      throw new Error('Unauthorized');
    }

    // Parse request body
    const { documentId } = await req.json();
    if (!documentId) {
      throw new Error('documentId is required');
    }

    console.log('Processing upload for document:', documentId);

    // Get document from database
    const { data: doc, error: docError } = await supabaseClient
      .from('documents')
      .select('*')
      .eq('id', documentId)
      .single();

    if (docError || !doc) {
      throw new Error('Document not found');
    }

    // Check if already uploaded
    if (doc.gemini_file_name) {
      return new Response(
        JSON.stringify({ success: true, message: 'Already uploaded' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Update status to uploading
    await supabaseClient
      .from('documents')
      .update({ upload_status: 'uploading' })
      .eq('id', documentId);

    // Download file from storage
    const { data: fileData, error: fileError } = await supabaseClient
      .storage
      .from('documents')
      .download(doc.file_path);

    if (fileError || !fileData) {
      throw new Error('Failed to download file from storage');
    }

    // Initialize Gemini AI
    const ai = new GoogleGenAI({ apiKey: GEMINI_API_KEY });

    // Get or create user's Gemini store
    let storeName: string;
    const { data: profile } = await supabaseClient
      .from('user_profiles')
      .select('gemini_store_name')
      .eq('id', user.id)
      .single();

    if (profile?.gemini_store_name) {
      storeName = profile.gemini_store_name;
      console.log('Using existing store:', storeName);
    } else {
      console.log('Creating new store for user:', user.id);
      const store = await ai.fileSearchStores.create({
        config: { displayName: `User Store - ${user.id}` }
      });
      storeName = store.name;

      // Save store name to user profile
      await supabaseClient
        .from('user_profiles')
        .upsert({
          id: user.id,
          gemini_store_name: storeName
        });

      console.log('Created store:', storeName);
    }

    // Create temporary file for upload
    const arrayBuffer = await fileData.arrayBuffer();
    const tempFilePath = await Deno.makeTempFile();

    try {
      // Write file to temp location
      await Deno.writeFile(tempFilePath, new Uint8Array(arrayBuffer));

      // Upload to Gemini
      console.log('Uploading file to Gemini...');
      const uploadedFile = await ai.files.upload({
        file: tempFilePath,
        config: {
          mimeType: doc.mime_type || 'application/octet-stream',
          displayName: doc.name,
        },
      });

      console.log(`File uploaded: ${uploadedFile.name}`);

      // Update status to processing
      await supabaseClient
        .from('documents')
        .update({ upload_status: 'processing' })
        .eq('id', documentId);

      // Wait for ACTIVE state
      let file = await ai.files.get({ name: uploadedFile.name });
      let attempts = 0;
      const maxAttempts = 30; // 60 seconds max wait

      while (file.state === 'PROCESSING' && attempts < maxAttempts) {
        console.log('File still processing, waiting...');
        await delay(2000);
        file = await ai.files.get({ name: uploadedFile.name });
        attempts++;
      }

      if (file.state !== 'ACTIVE') {
        throw new Error(`File processing failed: ${file.state}`);
      }

      console.log(`File is ACTIVE: ${file.name}`);

      // Import to File Search Store with metadata
      const folderId = doc.folder_id || 'root';
      console.log('Importing to store with metadata...');

      await ai.fileSearchStores.importFile({
        fileSearchStoreName: storeName,
        fileName: uploadedFile.name,
        config: {
          customMetadata: [
            { key: 'folder_id', stringValue: folderId },
            { key: 'user_id', stringValue: user.id },
            { key: 'document_id', stringValue: documentId }
          ]
        }
      });

      console.log('Document imported to File Search Store');

      // Update document with gemini_file_name
      await supabaseClient
        .from('documents')
        .update({
          gemini_file_name: uploadedFile.name,
          upload_status: 'completed'
        })
        .eq('id', documentId);

      return new Response(
        JSON.stringify({
          success: true,
          gemini_file_name: uploadedFile.name
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );

    } finally {
      // Cleanup temp file
      try {
        await Deno.remove(tempFilePath);
      } catch (e) {
        console.warn('Failed to cleanup temp file:', e);
      }
    }

  } catch (error) {
    console.error('Upload error:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    );
  }
});
