const API_BASE = '/api';
let sessionId = 'default-' + Date.now();

// DOM Elements
const uploadBtn = document.getElementById('uploadBtn');
const fileInput = document.getElementById('fileInput');
const documentList = document.getElementById('documentList');
const chatMessages = document.getElementById('chatMessages');
const chatInput = document.getElementById('chatInput');
const sendBtn = document.getElementById('sendBtn');
const ownerFilter = document.getElementById('ownerFilter');
const folderFilter = document.getElementById('folderFilter');

// Initialize
document.addEventListener('DOMContentLoaded', () => {
  loadDocuments();
  setupEventListeners();
});

function setupEventListeners() {
  uploadBtn.addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', handleFileUpload);
  sendBtn.addEventListener('click', handleSendMessage);
  chatInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter' && !sendBtn.disabled) {
      handleSendMessage();
    }
  });
}

// Load documents
async function loadDocuments() {
  try {
    const response = await fetch(`${API_BASE}/documents`);
    const data = await response.json();

    if (data.documents && data.documents.length > 0) {
      renderDocuments(data.documents);
      enableChat();
    } else {
      documentList.innerHTML = '<p class="loading">No documents uploaded yet</p>';
      disableChat();
    }
  } catch (error) {
    console.error('Error loading documents:', error);
    documentList.innerHTML = '<p class="loading">Error loading documents</p>';
  }
}

function renderDocuments(documents) {
  if (documents.length === 0) {
    documentList.innerHTML = '<p class="loading">No documents found</p>';
    return;
  }

  documentList.innerHTML = documents.map(doc => `
    <div class="document-item" data-id="${doc.id}">
      <div class="document-name">${escapeHtml(doc.original_name)}</div>
      <div class="document-meta">
        Owner: ${escapeHtml(doc.owner)} | Folder: ${escapeHtml(doc.folder)}
      </div>
      <div class="document-meta">
        Uploaded: ${new Date(doc.upload_date).toLocaleDateString()}
      </div>
      <div class="document-actions">
        <button class="btn-small btn-delete" onclick="deleteDocument(${doc.id})">
          Delete
        </button>
      </div>
    </div>
  `).join('');
}

// Handle file upload
async function handleFileUpload(event) {
  const file = event.target.files[0];
  if (!file) return;

  const owner = ownerFilter.value || 'default';
  const folder = folderFilter.value || 'root';

  const formData = new FormData();
  formData.append('file', file);
  formData.append('owner', owner);
  formData.append('folder', folder);

  uploadBtn.disabled = true;
  uploadBtn.innerHTML = '<span>⏳ Uploading...</span>';

  try {
    const response = await fetch(`${API_BASE}/documents/upload`, {
      method: 'POST',
      body: formData,
    });

    const data = await response.json();

    if (data.success) {
      showNotification('Document uploaded successfully!', 'success');
      loadDocuments();
      fileInput.value = '';
    } else {
      showNotification(data.error || 'Upload failed', 'error');
    }
  } catch (error) {
    console.error('Upload error:', error);
    showNotification('Upload failed: ' + error.message, 'error');
  } finally {
    uploadBtn.disabled = false;
    uploadBtn.innerHTML = '<span>📤 Upload Document</span>';
  }
}

// Delete document
async function deleteDocument(id) {
  if (!confirm('Are you sure you want to delete this document?')) {
    return;
  }

  try {
    const response = await fetch(`${API_BASE}/documents/${id}`, {
      method: 'DELETE',
    });

    const data = await response.json();

    if (data.success) {
      showNotification('Document deleted successfully!', 'success');
      loadDocuments();
    } else {
      showNotification(data.error || 'Delete failed', 'error');
    }
  } catch (error) {
    console.error('Delete error:', error);
    showNotification('Delete failed: ' + error.message, 'error');
  }
}

// Handle send message
async function handleSendMessage() {
  const query = chatInput.value.trim();
  if (!query) return;

  // Add user message to chat
  addMessage('user', query);
  chatInput.value = '';
  chatInput.disabled = true;
  sendBtn.disabled = true;

  try {
    const response = await fetch(`${API_BASE}/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        query,
        sessionId,
        useDocuments: true,
      }),
    });

    const data = await response.json();

    if (data.response) {
      addMessage('assistant', data.response);
    } else {
      addMessage('assistant', 'Error: ' + (data.error || 'Failed to get response'));
    }
  } catch (error) {
    console.error('Chat error:', error);
    addMessage('assistant', 'Error: Failed to send message');
  } finally {
    chatInput.disabled = false;
    sendBtn.disabled = false;
    chatInput.focus();
  }
}

// Add message to chat
function addMessage(role, content) {
  const welcomeMsg = chatMessages.querySelector('.welcome-message');
  if (welcomeMsg) {
    welcomeMsg.remove();
  }

  const messageDiv = document.createElement('div');
  messageDiv.className = `message ${role}`;

  const header = document.createElement('div');
  header.className = 'message-header';
  header.textContent = role === 'user' ? 'You' : 'AI Assistant';

  const contentDiv = document.createElement('div');
  contentDiv.className = 'message-content';
  contentDiv.textContent = content;

  messageDiv.appendChild(header);
  messageDiv.appendChild(contentDiv);
  chatMessages.appendChild(messageDiv);

  // Scroll to bottom
  chatMessages.scrollTop = chatMessages.scrollHeight;
}

// Enable/disable chat
function enableChat() {
  chatInput.disabled = false;
  sendBtn.disabled = false;
  chatInput.placeholder = 'Ask a question about your documents...';
}

function disableChat() {
  chatInput.disabled = true;
  sendBtn.disabled = true;
  chatInput.placeholder = 'Upload documents first to start chatting...';
}

// Show notification
function showNotification(message, type) {
  // Simple alert for now - can be enhanced with toast notifications
  if (type === 'error') {
    alert('Error: ' + message);
  } else {
    console.log(message);
  }
}

// Utility function to escape HTML
function escapeHtml(text) {
  const map = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#039;'
  };
  return text.replace(/[&<>"']/g, m => map[m]);
}
