import { useState } from 'react'
import { supabase } from '../lib/supabase'

export default function DocumentLibrary({ folder, documents, onDocumentsChange }) {
  const [uploading, setUploading] = useState(false)

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return

    setUploading(true)

    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) throw new Error('Not authenticated')

      // Upload file to storage
      const filePath = `${user.id}/${folder.id}/${Date.now()}-${file.name}`
      const { error: uploadError } = await supabase.storage
        .from('documents')
        .upload(filePath, file)

      if (uploadError) throw uploadError

      // Create document record
      const { data: doc, error: insertError } = await supabase
        .from('documents')
        .insert([{
          name: file.name,
          folder_id: folder.id,
          user_id: user.id,
          mime_type: file.type,
          file_path: filePath,
          upload_status: 'pending'
        }])
        .select()
        .single()

      if (insertError) throw insertError

      // Trigger Gemini upload
      const { data: { session } } = await supabase.auth.getSession()
      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/gemini-upload`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${session.access_token}`
          },
          body: JSON.stringify({ documentId: doc.id })
        }
      )

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || 'Upload failed')
      }

      // Refresh documents list
      onDocumentsChange()
      alert('Document uploaded successfully!')

    } catch (error) {
      console.error('Upload error:', error)
      alert(`Upload failed: ${error.message}`)
    } finally {
      setUploading(false)
      e.target.value = '' // Reset file input
    }
  }

  const deleteDocument = async (doc) => {
    if (!confirm(`Delete "${doc.name}"?`)) return

    try {
      // Delete from storage
      const { error: storageError } = await supabase.storage
        .from('documents')
        .remove([doc.file_path])

      if (storageError) console.warn('Storage delete error:', storageError)

      // Delete from database
      const { error: dbError } = await supabase
        .from('documents')
        .delete()
        .eq('id', doc.id)

      if (dbError) throw dbError

      onDocumentsChange()
    } catch (error) {
      console.error('Delete error:', error)
      alert(`Delete failed: ${error.message}`)
    }
  }

  const getStatusBadge = (status) => {
    const badges = {
      pending: '⏳ Pending',
      uploading: '⬆️ Uploading',
      processing: '⚙️ Processing',
      completed: '✅ Ready',
      failed: '❌ Failed'
    }
    return badges[status] || status
  }

  return (
    <div className="documents-panel">
      <div className="documents-header">
        <h3>Documents</h3>
        <label htmlFor="file-upload" style={{ cursor: 'pointer' }}>
          <button as="span" disabled={uploading}>
            {uploading ? 'Uploading...' : '+ Upload'}
          </button>
        </label>
        <input
          id="file-upload"
          type="file"
          onChange={handleFileUpload}
          disabled={uploading}
          style={{ display: 'none' }}
          accept=".pdf,.txt,.doc,.docx"
        />
      </div>

      <div className="document-list">
        {documents.map((doc) => (
          <div key={doc.id} className="document-item">
            <div className="document-name">{doc.name}</div>
            <div className="document-status">
              {getStatusBadge(doc.upload_status)}
            </div>
            <button
              onClick={() => deleteDocument(doc)}
              style={{
                marginTop: '8px',
                padding: '5px 10px',
                fontSize: '12px',
                background: '#d32f2f'
              }}
            >
              Delete
            </button>
          </div>
        ))}

        {documents.length === 0 && (
          <div style={{ padding: '20px', textAlign: 'center', color: '#666' }}>
            No documents yet. Upload one to get started!
          </div>
        )}
      </div>
    </div>
  )
}
