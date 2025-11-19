import { useState, useEffect } from 'react'
import { supabase } from './lib/supabase'
import Auth from './components/Auth'
import DocumentLibrary from './components/DocumentLibrary'
import ChatPanel from './components/ChatPanel'

function App() {
  const [session, setSession] = useState(null)
  const [loading, setLoading] = useState(true)
  const [folders, setFolders] = useState([])
  const [selectedFolder, setSelectedFolder] = useState(null)
  const [documents, setDocuments] = useState([])
  const [newFolderName, setNewFolderName] = useState('')

  useEffect(() => {
    // Get initial session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session)
      setLoading(false)
    })

    // Listen for auth changes
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session)
    })

    return () => subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (session) {
      loadFolders()
    }
  }, [session])

  useEffect(() => {
    if (session && selectedFolder) {
      loadDocuments()
    }
  }, [session, selectedFolder])

  const loadFolders = async () => {
    const { data, error } = await supabase
      .from('folders')
      .select('*')
      .order('created_at', { ascending: true })

    if (error) {
      console.error('Error loading folders:', error)
    } else {
      setFolders(data || [])
      if (data && data.length > 0 && !selectedFolder) {
        setSelectedFolder(data[0])
      }
    }
  }

  const loadDocuments = async () => {
    const { data, error } = await supabase
      .from('documents')
      .select('*')
      .eq('folder_id', selectedFolder.id)
      .order('created_at', { ascending: false })

    if (error) {
      console.error('Error loading documents:', error)
    } else {
      setDocuments(data || [])
    }
  }

  const createFolder = async () => {
    if (!newFolderName.trim()) return

    const { data, error } = await supabase
      .from('folders')
      .insert([{ name: newFolderName, user_id: session.user.id }])
      .select()

    if (error) {
      console.error('Error creating folder:', error)
      alert('Failed to create folder')
    } else {
      setNewFolderName('')
      loadFolders()
    }
  }

  const handleSignOut = async () => {
    await supabase.auth.signOut()
  }

  if (loading) {
    return <div className="loading">Loading...</div>
  }

  if (!session) {
    return <Auth />
  }

  return (
    <div className="app">
      <div className="sidebar">
        <div className="sidebar-header">
          <h2>RAG Chatbot</h2>
          <p style={{ fontSize: '12px', color: '#666' }}>
            {session.user.email}
          </p>
          <button onClick={handleSignOut} style={{ marginTop: '10px', width: '100%' }}>
            Sign Out
          </button>
        </div>
        <div style={{ padding: '15px', borderBottom: '1px solid #e0e0e0' }}>
          <h3 style={{ fontSize: '14px', marginBottom: '10px' }}>Folders</h3>
          <div style={{ display: 'flex', gap: '5px' }}>
            <input
              type="text"
              placeholder="New folder name"
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && createFolder()}
              style={{ flex: 1, padding: '8px', fontSize: '12px' }}
            />
            <button onClick={createFolder} style={{ padding: '8px 15px' }}>
              Add
            </button>
          </div>
        </div>
        <div className="folder-list">
          {folders.map((folder) => (
            <div
              key={folder.id}
              className={`folder-item ${selectedFolder?.id === folder.id ? 'active' : ''}`}
              onClick={() => setSelectedFolder(folder)}
            >
              📁 {folder.name}
            </div>
          ))}
          {folders.length === 0 && (
            <div style={{ padding: '20px', textAlign: 'center', color: '#666' }}>
              No folders yet. Create one to get started!
            </div>
          )}
        </div>
      </div>

      <div className="main-content">
        <div className="content-header">
          <h1 style={{ fontSize: '24px' }}>
            {selectedFolder ? selectedFolder.name : 'Select a folder'}
          </h1>
        </div>
        <div className="content-area">
          {selectedFolder && (
            <>
              <DocumentLibrary
                folder={selectedFolder}
                documents={documents}
                onDocumentsChange={loadDocuments}
              />
              <ChatPanel
                folder={selectedFolder}
                documents={documents}
              />
            </>
          )}
          {!selectedFolder && (
            <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#666' }}>
              Select or create a folder to get started
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default App
