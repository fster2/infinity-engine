/**
 * Infinity Engine - Database Module
 * Dexie.js wrapper for IndexedDB storage
 */

// Dexie is loaded from CDN in index.html
const db = new Dexie('InfinityEngineDB');

// Database Schema
db.version(1).stores({
  // Sessions (campaigns/adventures)
  sessions: '++id, title, createdAt, updatedAt',
  
  // Messages within sessions
  messages: '++id, sessionId, role, timestamp, summarized, [sessionId+timestamp]',
  
  // Memory entries for future MemGPT implementation (Phase 2)
  memories: '++id, sessionId, type, importance, createdAt, *keywords',
  
  // Session summaries for warm memory tier (Phase 2)
  summaries: '++id, sessionId, level, createdAt',
  
  // Lorebook entries for keyword-triggered context (Phase 2)
  lorebook: '++id, category, name, *keywords, sticky',
  
  // Tracks Responses API chain per session
  responseChain: 'sessionId',
  
  // App settings
  settings: 'key'
});

/**
 * Initialize storage and request persistence
 * @returns {Promise<{persisted: boolean, quota: object}>}
 */
async function initStorage() {
  let persisted = false;
  let quota = { usage: 0, quota: 0, percent: 0 };

  // Request persistent storage
  if (navigator.storage?.persist) {
    try {
      persisted = await navigator.storage.persist();
      console.log(`[Storage] Persistence: ${persisted ? '✓ granted' : '✗ denied'}`);
    } catch (err) {
      console.warn('[Storage] Persistence request failed:', err);
    }
  }

  // Check storage quota
  quota = await checkStorageQuota();

  return { persisted, quota };
}

/**
 * Check current storage usage
 * @returns {Promise<{usage: number, quota: number, percent: number}>}
 */
async function checkStorageQuota() {
  if (!navigator.storage?.estimate) {
    return { usage: 0, quota: 0, percent: 0 };
  }

  try {
    const estimate = await navigator.storage.estimate();
    const usage = estimate.usage || 0;
    const quota = estimate.quota || 0;
    const percent = quota > 0 ? ((usage / quota) * 100) : 0;

    console.log(`[Storage] Usage: ${formatBytes(usage)} / ${formatBytes(quota)} (${percent.toFixed(1)}%)`);

    return { usage, quota, percent };
  } catch (err) {
    console.warn('[Storage] Quota check failed:', err);
    return { usage: 0, quota: 0, percent: 0 };
  }
}

/**
 * Format bytes to human readable string
 * @param {number} bytes 
 * @returns {string}
 */
function formatBytes(bytes) {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
}

// ========================================
// Session Operations
// ========================================

/**
 * Create a new session
 * @param {string} title 
 * @returns {Promise<number>} Session ID
 */
async function createSession(title = 'New Adventure') {
  const now = new Date().toISOString();
  const id = await db.sessions.add({
    title,
    createdAt: now,
    updatedAt: now
  });
  
  console.log(`[Storage] Created session #${id}: "${title}"`);
  return id;
}

/**
 * Get all sessions ordered by most recent
 * @returns {Promise<Array>}
 */
async function getAllSessions() {
  return db.sessions.orderBy('updatedAt').reverse().toArray();
}

/**
 * Get a session by ID
 * @param {number} id 
 * @returns {Promise<object|undefined>}
 */
async function getSession(id) {
  return db.sessions.get(id);
}

/**
 * Update session title
 * @param {number} id 
 * @param {string} title 
 */
async function updateSessionTitle(id, title) {
  await db.sessions.update(id, {
    title,
    updatedAt: new Date().toISOString()
  });
}

/**
 * Update session's updatedAt timestamp
 * @param {number} id 
 */
async function touchSession(id) {
  await db.sessions.update(id, {
    updatedAt: new Date().toISOString()
  });
}

/**
 * Delete a session and all its messages
 * @param {number} id 
 */
async function deleteSession(id) {
  await db.transaction('rw', [db.sessions, db.messages, db.responseChain], async () => {
    await db.messages.where('sessionId').equals(id).delete();
    await db.responseChain.delete(id);
    await db.sessions.delete(id);
  });
  console.log(`[Storage] Deleted session #${id}`);
}

// ========================================
// Message Operations
// ========================================

/**
 * Add a message to a session
 * @param {number} sessionId 
 * @param {string} role - 'user' | 'assistant' | 'system'
 * @param {string} content 
 * @returns {Promise<number>} Message ID
 */
async function addMessage(sessionId, role, content) {
  const id = await db.messages.add({
    sessionId,
    role,
    content,
    timestamp: new Date().toISOString(),
    summarized: false
  });
  
  // Update session timestamp
  await touchSession(sessionId);
  
  return id;
}

/**
 * Get all messages for a session
 * @param {number} sessionId 
 * @returns {Promise<Array>}
 */
async function getSessionMessages(sessionId) {
  return db.messages
    .where('sessionId')
    .equals(sessionId)
    .sortBy('timestamp');
}

/**
 * Get recent messages for a session (for context building)
 * @param {number} sessionId 
 * @param {number} limit 
 * @returns {Promise<Array>}
 */
async function getRecentMessages(sessionId, limit = 20) {
  const messages = await db.messages
    .where('sessionId')
    .equals(sessionId)
    .reverse()
    .limit(limit)
    .toArray();
  
  return messages.reverse(); // Return in chronological order
}

/**
 * Update message content (for streaming updates)
 * @param {number} id 
 * @param {string} content 
 */
async function updateMessageContent(id, content) {
  await db.messages.update(id, { content });
}

// ========================================
// Response Chain Operations (for Responses API)
// ========================================

/**
 * Get the last response ID for a session
 * @param {number} sessionId 
 * @returns {Promise<string|null>}
 */
async function getResponseChain(sessionId) {
  const chain = await db.responseChain.get(sessionId);
  return chain?.responseId || null;
}

/**
 * Save the response ID for chaining
 * @param {number} sessionId 
 * @param {string} responseId 
 */
async function saveResponseChain(sessionId, responseId) {
  await db.responseChain.put({
    sessionId,
    responseId,
    updatedAt: new Date().toISOString()
  });
}

/**
 * Clear the response chain (for new conversations or resets)
 * @param {number} sessionId 
 */
async function clearResponseChain(sessionId) {
  await db.responseChain.delete(sessionId);
}

// ========================================
// Settings Operations
// ========================================

/**
 * Get a setting value
 * @param {string} key 
 * @param {*} defaultValue 
 * @returns {Promise<*>}
 */
async function getSetting(key, defaultValue = null) {
  const setting = await db.settings.get(key);
  return setting?.value ?? defaultValue;
}

/**
 * Save a setting
 * @param {string} key 
 * @param {*} value 
 */
async function saveSetting(key, value) {
  await db.settings.put({ key, value });
}

/**
 * Delete a setting
 * @param {string} key 
 */
async function deleteSetting(key) {
  await db.settings.delete(key);
}

// ========================================
// Data Export (for backup)
// ========================================

/**
 * Export all data for backup
 * @returns {Promise<object>}
 */
async function exportAllData() {
  const sessions = await db.sessions.toArray();
  const messages = await db.messages.toArray();
  const memories = await db.memories.toArray();
  const summaries = await db.summaries.toArray();
  const lorebook = await db.lorebook.toArray();
  const responseChains = await db.responseChain.toArray();

  return {
    version: '1.0',
    exportedAt: new Date().toISOString(),
    data: {
      sessions,
      messages,
      memories,
      summaries,
      lorebook,
      responseChains
    }
  };
}

/**
 * Import data from backup
 * @param {object} backup 
 * @returns {Promise<{sessions: number, messages: number}>}
 */
async function importData(backup) {
  if (!backup?.data) {
    throw new Error('Invalid backup format');
  }

  const { sessions, messages, memories, summaries, lorebook, responseChains } = backup.data;

  await db.transaction('rw', 
    [db.sessions, db.messages, db.memories, db.summaries, db.lorebook, db.responseChain], 
    async () => {
      // Clear existing data
      await db.sessions.clear();
      await db.messages.clear();
      await db.memories.clear();
      await db.summaries.clear();
      await db.lorebook.clear();
      await db.responseChain.clear();

      // Import new data
      if (sessions?.length) await db.sessions.bulkAdd(sessions);
      if (messages?.length) await db.messages.bulkAdd(messages);
      if (memories?.length) await db.memories.bulkAdd(memories);
      if (summaries?.length) await db.summaries.bulkAdd(summaries);
      if (lorebook?.length) await db.lorebook.bulkAdd(lorebook);
      if (responseChains?.length) await db.responseChain.bulkAdd(responseChains);
    }
  );

  return {
    sessions: sessions?.length || 0,
    messages: messages?.length || 0
  };
}

// Export all functions
export {
  db,
  initStorage,
  checkStorageQuota,
  formatBytes,
  // Sessions
  createSession,
  getAllSessions,
  getSession,
  updateSessionTitle,
  touchSession,
  deleteSession,
  // Messages
  addMessage,
  getSessionMessages,
  getRecentMessages,
  updateMessageContent,
  // Response Chain
  getResponseChain,
  saveResponseChain,
  clearResponseChain,
  // Settings
  getSetting,
  saveSetting,
  deleteSetting,
  // Backup
  exportAllData,
  importData
};
