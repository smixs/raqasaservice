import { useState, useEffect, useRef } from 'react'
import { supabase } from '../lib/supabase'

export default function ChatPanel({ folder, documents }) {
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const messagesEndRef = useRef(null)

  useEffect(() => {
    loadMessages()
  }, [folder])

  useEffect(() => {
    scrollToBottom()
  }, [messages])

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  const loadMessages = async () => {
    const { data, error } = await supabase
      .from('messages')
      .select('*')
      .eq('folder_id', folder.id)
      .order('created_at', { ascending: true })
      .limit(50)

    if (error) {
      console.error('Error loading messages:', error)
    } else {
      setMessages(data || [])
    }
  }

  const sendMessage = async (e) => {
    e.preventDefault()
    if (!input.trim() || loading) return

    const userMessage = input.trim()
    setInput('')
    setLoading(true)

    try {
      const { data: { session } } = await supabase.auth.getSession()

      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/gemini-search`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${session.access_token}`
          },
          body: JSON.stringify({
            query: userMessage,
            folderId: folder.id
          })
        }
      )

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || 'Search failed')
      }

      const result = await response.json()

      // Add messages to UI
      setMessages(prev => [
        ...prev,
        {
          role: 'user',
          content: userMessage,
          created_at: new Date().toISOString()
        },
        {
          role: 'assistant',
          content: result.response,
          citations: result.citations,
          created_at: new Date().toISOString()
        }
      ])

    } catch (error) {
      console.error('Send message error:', error)
      alert(`Failed to send message: ${error.message}`)
    } finally {
      setLoading(false)
    }
  }

  const clearChat = async () => {
    if (!confirm('Clear all messages in this folder?')) return

    try {
      const { error } = await supabase
        .from('messages')
        .delete()
        .eq('folder_id', folder.id)

      if (error) throw error

      setMessages([])
    } catch (error) {
      console.error('Clear chat error:', error)
      alert(`Failed to clear chat: ${error.message}`)
    }
  }

  const hasDocuments = documents.some(d => d.upload_status === 'completed')

  return (
    <div className="chat-panel">
      <div style={{ padding: '15px', borderBottom: '1px solid #e0e0e0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h3>Chat</h3>
        {messages.length > 0 && (
          <button onClick={clearChat} style={{ padding: '5px 15px', fontSize: '12px' }}>
            Clear Chat
          </button>
        )}
      </div>

      <div className="chat-messages">
        {!hasDocuments && (
          <div style={{ textAlign: 'center', color: '#666', padding: '40px' }}>
            <p>Upload and process some documents to start chatting!</p>
          </div>
        )}

        {messages.map((message, index) => (
          <div key={index} className={`message ${message.role}`}>
            <div className="message-content">
              {message.content}
            </div>
            {message.citations && message.citations.length > 0 && (
              <div className="citations">
                <strong>Sources:</strong>
                {message.citations.map((citation, i) => (
                  <div key={i} className="citation-item">
                    📄 {citation.documentName}
                    {citation.chunkCount > 1 && ` (${citation.chunkCount} references)`}
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
        <div ref={messagesEndRef} />
      </div>

      <form className="chat-input" onSubmit={sendMessage}>
        <input
          type="text"
          placeholder={hasDocuments ? "Ask a question about your documents..." : "Upload documents first..."}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={loading || !hasDocuments}
        />
        <button type="submit" disabled={loading || !hasDocuments || !input.trim()}>
          {loading ? 'Sending...' : 'Send'}
        </button>
      </form>
    </div>
  )
}
