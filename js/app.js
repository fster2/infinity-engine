/**
 * Infinity Engine - Main Application
 * Orchestrates all modules and handles user interactions
 */

import { 
  initStorage, 
  checkStorageQuota,
  createSession, 
  getAllSessions, 
  getSession,
  getSessionMessages,
  addMessage,
  updateSessionTitle,
  deleteSession,
  getSetting,
  saveSetting
} from './storage/database.js';

import { exportBackup, importBackupWithPicker } from './storage/backup.js';

import { api } from './api/client.js';

import { 
  streamToElement, 
  addMessage as addMessageUI, 
  getContentElement,
  clearMessages,
  renderMessages,
  addErrorMessage,
  showTypingIndicator,
  removeTypingIndicator
} from './ui/streaming.js';

import {
  renderSessionList,
  prependSession,
  removeSessionFromList,
  updateActiveSession,
  updateSessionTitle as updateSessionTitleUI,
  moveSessionToTop,
  confirmDeleteSession,
  promptRenameSession
} from './ui/sessions.js';

// ========================================
// App State
// ========================================
const state = {
  currentSessionId: null,
  sessions: [],
  isStreaming: false
};

// ========================================
// DOM Elements
// ========================================
const elements = {
  app: document.getElementById('app'),
  sidebar: document.getElementById('sidebar'),
  menuBtn: document.getElementById('menu-btn'),
  newSessionBtn: document.getElementById('new-session-btn'),
  sessionList: document.getElementById('session-list'),
  sessionTitle: document.getElementById('session-title'),
  sessionMenuBtn: document.getElementById('session-menu-btn'),
  chatContainer: document.getElementById('chat-container'),
  messages: document.getElementById('messages'),
  chatForm: document.getElementById('chat-form'),
  playerInput: document.getElementById('player-input'),
  sendBtn: document.getElementById('send-btn'),
  settingsBtn: document.getElementById('settings-btn'),
  settingsModal: document.getElementById('settings-modal'),
  apiKeyInput: document.getElementById('api-key-input'),
  storagePercent: document.getElementById('storage-percent'),
  storageBarFill: document.getElementById('storage-bar-fill'),
  saveSettingsBtn: document.getElementById('save-settings-btn'),
  exportBtn: document.getElementById('export-btn'),
  loadingOverlay: document.getElementById('loading-overlay')
};

// ========================================
// Initialization
// ========================================
async function init() {
  console.log('[App] Initializing Infinity Engine...');

  try {
    // Initialize storage
    const { persisted, quota } = await initStorage();
    updateStorageDisplay(quota);

    if (!persisted) {
      console.warn('[App] Storage not persisted - data may be cleared');
    }

    // Load API key
    const apiKey = await getSetting('apiKey');
    if (apiKey) {
      api.setApiKey(apiKey);
      elements.apiKeyInput.value = '••••••••••••••••'; // Masked
    }

    // Load sessions
    state.sessions = await getAllSessions();
    renderSessionList(elements.sessionList, state.sessions, null, handleSessionSelect);

    // Enable input if API is configured
    updateInputState();

    // Set up event listeners
    setupEventListeners();

    // Hide loading overlay
    hideLoading();

    console.log('[App] Initialization complete');
  } catch (err) {
    console.error('[App] Initialization failed:', err);
    hideLoading();
    alert('Failed to initialize app. Please refresh the page.');
  }
}

// ========================================
// Event Listeners Setup
// ========================================
function setupEventListeners() {
  // Sidebar toggle
  elements.menuBtn.addEventListener('click', toggleSidebar);
  
  // Close sidebar on backdrop click (mobile)
  elements.sidebar.addEventListener('click', (e) => {
    if (e.target === elements.sidebar && window.innerWidth < 768) {
      closeSidebar();
    }
  });

  // New session
  elements.newSessionBtn.addEventListener('click', handleNewSession);

  // Session menu (rename/delete)
  elements.sessionMenuBtn.addEventListener('click', handleSessionMenu);

  // Chat form submission
  elements.chatForm.addEventListener('submit', handleChatSubmit);

  // Auto-resize textarea
  elements.playerInput.addEventListener('input', autoResizeTextarea);

  // Settings modal
  elements.settingsBtn.addEventListener('click', openSettings);
  elements.saveSettingsBtn.addEventListener('click', saveSettings);
  
  // Modal close buttons
  document.querySelectorAll('.modal-close, .modal-backdrop').forEach(el => {
    el.addEventListener('click', closeModals);
  });

  // Export backup
  elements.exportBtn.addEventListener('click', handleExport);

  // Import backup (in settings modal)
  document.getElementById('import-btn-modal')?.addEventListener('click', handleImport);

  // Keyboard shortcuts
  document.addEventListener('keydown', handleKeyboard);

  // Handle visibility change (for reconnection)
  document.addEventListener('visibilitychange', handleVisibilityChange);

  // Handle beforeunload (warn if streaming)
  window.addEventListener('beforeunload', handleBeforeUnload);
}

// ========================================
// Session Management
// ========================================
async function handleNewSession() {
  const session = {
    id: await createSession('New Adventure'),
    title: 'New Adventure',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  state.sessions.unshift(session);
  state.currentSessionId = session.id;

  // Update UI
  prependSession(elements.sessionList, session, handleSessionSelect);
  updateSessionDisplay(session);
  clearMessages(elements.messages, false);
  
  // Reset API chain for new session
  await api.setSession(session.id);
  
  // Show starting message
  showStartingPrompt();

  updateInputState();
  closeSidebar();

  console.log(`[App] Created session #${session.id}`);
}

async function handleSessionSelect(session) {
  if (state.isStreaming) {
    if (!confirm('Cancel current response?')) return;
    api.cancel();
    state.isStreaming = false;
  }

  state.currentSessionId = session.id;
  
  // Update UI
  updateActiveSession(elements.sessionList, session.id);
  updateSessionDisplay(session);

  // Load messages
  const messages = await getSessionMessages(session.id);
  renderMessages(elements.messages, messages);

  // Set API session for chaining
  await api.setSession(session.id);

  updateInputState();
  closeSidebar();

  console.log(`[App] Loaded session #${session.id}`);
}

function handleSessionMenu() {
  if (!state.currentSessionId) return;

  const session = state.sessions.find(s => s.id === state.currentSessionId);
  if (!session) return;

  // Simple menu with prompt dialogs
  const action = prompt(
    `Session: "${session.title}"\n\nEnter:\n  1 - Rename\n  2 - Delete\n  3 - Cancel`,
    '3'
  );

  switch (action) {
    case '1':
      renameCurrentSession();
      break;
    case '2':
      deleteCurrentSession();
      break;
  }
}

async function renameCurrentSession() {
  const session = state.sessions.find(s => s.id === state.currentSessionId);
  if (!session) return;

  const newTitle = await promptRenameSession(session);
  if (newTitle) {
    await updateSessionTitle(session.id, newTitle);
    session.title = newTitle;
    updateSessionTitleUI(elements.sessionList, session.id, newTitle);
    elements.sessionTitle.textContent = newTitle;
  }
}

async function deleteCurrentSession() {
  const session = state.sessions.find(s => s.id === state.currentSessionId);
  if (!session) return;

  const confirmed = await confirmDeleteSession(session);
  if (!confirmed) return;

  await deleteSession(session.id);
  
  // Remove from state
  state.sessions = state.sessions.filter(s => s.id !== session.id);
  state.currentSessionId = null;

  // Update UI
  removeSessionFromList(elements.sessionList, session.id);
  elements.sessionTitle.textContent = 'New Adventure';
  clearMessages(elements.messages, true);
  updateInputState();

  console.log(`[App] Deleted session #${session.id}`);
}

function updateSessionDisplay(session) {
  elements.sessionTitle.textContent = session.title;
}

function showStartingPrompt() {
  // Show a welcome message for new sessions
  const welcome = document.createElement('div');
  welcome.className = 'message assistant';
  welcome.innerHTML = `
    <div class="message-content">
      <strong>The mists of creation swirl around you...</strong>
      
      A new tale awaits. Speak your name, choose your path, and let the adventure begin.
      
      Or simply describe your action, and the story shall unfold.
    </div>
    <time class="message-time">${new Date().toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}</time>
  `;
  elements.messages.appendChild(welcome);
}

// ========================================
// Chat Handling
// ========================================
async function handleChatSubmit(e) {
  e.preventDefault();

  const input = elements.playerInput.value.trim();
  if (!input || state.isStreaming || !state.currentSessionId) return;

  // Check API configuration
  if (!api.isConfigured()) {
    openSettings();
    alert('Please enter your OpenAI API key first.');
    return;
  }

  state.isStreaming = true;
  updateInputState();

  // Clear input and reset height
  elements.playerInput.value = '';
  elements.playerInput.style.height = 'auto';

  // Add user message to UI
  const userMessageEl = addMessageUI(elements.messages, 'user', input);

  // Save user message to database
  await addMessage(state.currentSessionId, 'user', input);

  // Create assistant message placeholder
  const assistantMessageEl = addMessageUI(elements.messages, 'assistant', '');
  const contentEl = getContentElement(assistantMessageEl);

  // Stream response
  let fullContent = '';

  try {
    const stream = api.sendStreaming(input);

    const result = await streamToElement(stream, contentEl, {
      onDelta: (delta, content) => {
        fullContent = content;
      },
      onError: (error) => {
        contentEl.textContent = `⚠️ ${error}`;
        contentEl.style.color = 'var(--danger)';
      }
    });

    if (result.success) {
      // Save assistant message to database
      await addMessage(state.currentSessionId, 'assistant', fullContent);

      // Move session to top
      const session = state.sessions.find(s => s.id === state.currentSessionId);
      if (session) {
        session.updatedAt = new Date().toISOString();
        moveSessionToTop(elements.sessionList, session.id);
      }

      // Auto-generate title for new sessions
      if (state.sessions.find(s => s.id === state.currentSessionId)?.title === 'New Adventure') {
        await autoGenerateTitle(input);
      }
    }
  } catch (err) {
    console.error('[App] Chat error:', err);
    contentEl.textContent = `⚠️ Error: ${err.message}`;
    contentEl.style.color = 'var(--danger)';
  } finally {
    state.isStreaming = false;
    updateInputState();
    elements.playerInput.focus();
  }
}

async function autoGenerateTitle(firstMessage) {
  // Generate a short title from first message
  const words = firstMessage.split(' ').slice(0, 5);
  let title = words.join(' ');
  if (firstMessage.split(' ').length > 5) {
    title += '...';
  }

  // Update title
  const session = state.sessions.find(s => s.id === state.currentSessionId);
  if (session) {
    session.title = title;
    await updateSessionTitle(session.id, title);
    updateSessionTitleUI(elements.sessionList, session.id, title);
    elements.sessionTitle.textContent = title;
  }
}

// ========================================
// Settings
// ========================================
function openSettings() {
  elements.settingsModal.classList.add('open');
  elements.settingsModal.setAttribute('aria-hidden', 'false');
  
  // Update storage display
  checkStorageQuota().then(updateStorageDisplay);
}

async function saveSettings() {
  const apiKey = elements.apiKeyInput.value.trim();

  // Only save if not masked placeholder
  if (apiKey && !apiKey.startsWith('••')) {
    // Validate key
    api.setApiKey(apiKey);
    const validation = await api.validateApiKey();

    if (!validation.valid) {
      alert(`Invalid API key: ${validation.error}`);
      return;
    }

    await saveSetting('apiKey', apiKey);
    elements.apiKeyInput.value = '••••••••••••••••'; // Mask after save
    console.log('[App] API key saved');
  }

  closeModals();
  updateInputState();
}

function closeModals() {
  document.querySelectorAll('.modal.open').forEach(modal => {
    modal.classList.remove('open');
    modal.setAttribute('aria-hidden', 'true');
  });
}

function updateStorageDisplay(quota) {
  const percent = quota?.percent || 0;
  elements.storagePercent.textContent = percent.toFixed(1);
  elements.storageBarFill.style.width = `${Math.min(percent, 100)}%`;

  // Color coding
  elements.storageBarFill.classList.remove('warning', 'danger');
  if (percent > 90) {
    elements.storageBarFill.classList.add('danger');
  } else if (percent > 70) {
    elements.storageBarFill.classList.add('warning');
  }
}

// ========================================
// Backup
// ========================================
async function handleExport() {
  const result = await exportBackup();

  if (result.success) {
    console.log(`[App] Backup exported via ${result.method}`);
  } else if (result.method !== 'cancelled') {
    alert(`Export failed: ${result.error}`);
  }
}

/**
 * Handle backup import
 */
async function handleImport() {
  if (!confirm('This will REPLACE all existing sessions and messages. Are you sure?')) {
    return;
  }
  
  const result = await importBackupWithPicker();
  
  if (result.success) {
    alert(`Successfully imported ${result.sessions} sessions with ${result.messages} messages. The page will now reload.`);
    window.location.reload();
  } else if (result.error && result.error !== 'Import cancelled') {
    alert(`Import failed: ${result.error}`);
  }
}

// ========================================
// UI Helpers
// ========================================
function toggleSidebar() {
  elements.sidebar.classList.toggle('open');
}

function closeSidebar() {
  elements.sidebar.classList.remove('open');
}

function updateInputState() {
  const canSend = api.isConfigured() && state.currentSessionId && !state.isStreaming;
  
  elements.playerInput.disabled = !canSend;
  elements.sendBtn.disabled = !canSend;

  if (!api.isConfigured()) {
    elements.playerInput.placeholder = 'Enter API key in Settings...';
  } else if (!state.currentSessionId) {
    elements.playerInput.placeholder = 'Create or select a session...';
  } else if (state.isStreaming) {
    elements.playerInput.placeholder = 'Waiting for response...';
  } else {
    elements.playerInput.placeholder = 'What do you do?';
  }
}

function autoResizeTextarea() {
  const textarea = elements.playerInput;
  textarea.style.height = 'auto';
  textarea.style.height = Math.min(textarea.scrollHeight, 150) + 'px';
}

function showLoading() {
  elements.loadingOverlay.classList.remove('hidden');
  elements.loadingOverlay.setAttribute('aria-hidden', 'false');
}

function hideLoading() {
  elements.loadingOverlay.classList.add('hidden');
  elements.loadingOverlay.setAttribute('aria-hidden', 'true');
}

// ========================================
// Keyboard & Visibility Handlers
// ========================================
function handleKeyboard(e) {
  // Escape to close modals/sidebar
  if (e.key === 'Escape') {
    closeModals();
    closeSidebar();
  }

  // Ctrl/Cmd + Enter to send
  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
    if (document.activeElement === elements.playerInput) {
      elements.chatForm.dispatchEvent(new Event('submit'));
    }
  }

  // Ctrl/Cmd + N for new session
  if ((e.ctrlKey || e.metaKey) && e.key === 'n') {
    e.preventDefault();
    handleNewSession();
  }
}

function handleVisibilityChange() {
  if (document.visibilityState === 'visible') {
    // Refresh storage status when returning to app
    checkStorageQuota().then(updateStorageDisplay);
  }
}

function handleBeforeUnload(e) {
  if (state.isStreaming) {
    e.preventDefault();
    e.returnValue = 'Response in progress. Are you sure you want to leave?';
    return e.returnValue;
  }
}

// ========================================
// Service Worker Registration
// ========================================
if ('serviceWorker' in navigator) {
  window.addEventListener('load', async () => {
    try {
      const registration = await navigator.serviceWorker.register('./sw.js');
      console.log('[App] Service Worker registered:', registration.scope);
    } catch (err) {
      console.warn('[App] Service Worker registration failed:', err);
    }
  });
}

// ========================================
// Start the App
// ========================================
init();
