import { GoogleGenAI } from "npm:@google/genai@1.29.1";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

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
    const { query, folderId } = await req.json();
    if (!query) {
      throw new Error('query is required');
    }

    console.log('Search query:', query, 'folder:', folderId || 'all');

    // Get user's Gemini store
    const { data: profile } = await supabaseClient
      .from('user_profiles')
      .select('gemini_store_name')
      .eq('id', user.id)
      .single();

    if (!profile?.gemini_store_name) {
      return new Response(
        JSON.stringify({
          response: "No documents uploaded yet. Please upload some documents first.",
          citations: []
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const storeName = profile.gemini_store_name;

    // Get chat history for this folder (last 10 messages)
    const { data: history } = await supabaseClient
      .from('messages')
      .select('role, content')
      .eq('user_id', user.id)
      .eq('folder_id', folderId || 'root')
      .order('created_at', { ascending: true })
      .limit(10);

    // Build chat history for context
    const chatHistory = (history || []).map((msg: any) => ({
      role: msg.role,
      parts: [{ text: msg.content }]
    }));

    // Add current query
    chatHistory.push({
      role: 'user',
      parts: [{ text: query }]
    });

    // Build fileSearch config
    const fileSearchConfig: any = {
      fileSearchStoreNames: [storeName],
    };

    // Add metadata filter if folderId is provided
    if (folderId) {
      console.log('Adding metadata filter for folder:', folderId);
      fileSearchConfig.metadataFilter = `folder_id="${folderId}"`;
    }

    // Initialize Gemini AI
    const ai = new GoogleGenAI({ apiKey: GEMINI_API_KEY });

    // Generate response with file search
    console.log('Generating content with file search...');
    const result = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      config: {
        tools: [{
          fileSearch: fileSearchConfig
        }],
        systemInstruction: {
          parts: [{
            text: `You are a helpful AI assistant with access to documents. Answer questions based on the provided documents. Always cite which documents you're referencing. If you can't find relevant information in the documents, say so clearly.`
          }]
        }
      },
      contents: chatHistory
    });

    const responseText = result.text || "I couldn't find relevant information in your documents.";
    console.log('Response generated:', responseText.substring(0, 100) + '...');

    // Process citations from grounding metadata
    const groundingMetadata = result?.candidates?.[0]?.groundingMetadata;
    const citations: Array<{
      documentId?: string;
      folderId?: string;
      documentName: string;
      chunkText: string;
      chunkCount?: number;
    }> = [];

    if (groundingMetadata?.groundingChunks && groundingMetadata.groundingChunks.length > 0) {
      console.log('Processing grounding chunks...');

      // Helper to normalize file names (strip 'files/' prefix)
      const normalizeFileName = (name: string) => name.replace(/^files\//, '');

      // Get all documents for citation mapping
      const { data: allDocs } = await supabaseClient
        .from('documents')
        .select('id, name, gemini_file_name, folder_id')
        .eq('user_id', user.id);

      // Build citation map
      const citationMap = new Map<string, { id: string; name: string; folderId: string }>();
      allDocs?.forEach((doc: any) => {
        if (doc.gemini_file_name) {
          const normalized = normalizeFileName(doc.gemini_file_name);
          citationMap.set(normalized, {
            id: doc.id,
            name: doc.name,
            folderId: doc.folder_id,
          });
        }
      });

      // Process each grounding chunk
      for (const chunk of groundingMetadata.groundingChunks) {
        if (chunk.retrievedContext) {
          const uri = chunk.retrievedContext.title || 'Unknown';
          const normalizedUri = normalizeFileName(uri);
          const docInfo = citationMap.get(normalizedUri);
          const displayName = docInfo?.name || uri;

          // Filter by folder if specified
          if (folderId && docInfo && docInfo.folderId !== folderId) {
            continue;
          }

          citations.push({
            documentId: docInfo?.id,
            folderId: docInfo?.folderId,
            documentName: displayName,
            chunkText: chunk.retrievedContext.text || '',
          });
        }
      }

      // Group citations by document name and count chunks
      const groupedCitations = Array.from(
        citations.reduce((map, citation) => {
          const existing = map.get(citation.documentName);
          if (existing) {
            existing.chunkCount = (existing.chunkCount || 1) + 1;
          } else {
            map.set(citation.documentName, { ...citation, chunkCount: 1 });
          }
          return map;
        }, new Map())
      ).map(([_, citation]) => citation);

      citations.length = 0;
      citations.push(...groupedCitations);

      console.log('Citations processed:', citations.length);
    }

    // Save messages to database
    await supabaseClient.from('messages').insert([
      {
        user_id: user.id,
        folder_id: folderId || 'root',
        role: 'user',
        content: query,
        citations: null
      },
      {
        user_id: user.id,
        folder_id: folderId || 'root',
        role: 'assistant',
        content: responseText,
        citations: citations.length > 0 ? citations : null
      }
    ]);

    return new Response(
      JSON.stringify({
        response: responseText,
        citations
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Search error:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    );
  }
});
