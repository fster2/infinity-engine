/**
 * Infinity Engine - Sessions UI Module
 * Handles session list rendering and interaction
 */

import { getAllSessions, deleteSession } from '../storage/database.js';

/**
 * Render sessions list
 * @param {HTMLElement} container - Session list container
 * @param {Array} sessions - Array of session objects
 * @param {number|null} activeId - Currently active session ID
 * @param {function} onSelect - Callback when session selected
 */
function renderSessionList(container, sessions, activeId, onSelect) {
  container.innerHTML = '';

  if (sessions.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'session-empty';
    empty.textContent = 'No sessions yet';
    empty.style.cssText = `
      padding: 16px;
      text-align: center;
      color: var(--text-muted);
      font-style: italic;
    `;
    container.appendChild(empty);
    return;
  }

  for (const session of sessions) {
    const item = createSessionItem(session, session.id === activeId, onSelect);
    container.appendChild(item);
  }
}

/**
 * Create a session list item
 * @param {object} session 
 * @param {boolean} isActive 
 * @param {function} onSelect 
 * @returns {HTMLElement}
 */
function createSessionItem(session, isActive, onSelect) {
  const item = document.createElement('div');
  item.className = `session-item${isActive ? ' active' : ''}`;
  item.dataset.id = session.id;
  item.setAttribute('role', 'button');
  item.setAttribute('tabindex', '0');
  item.setAttribute('aria-label', `${session.title}, ${formatRelativeTime(session.updatedAt)}`);
  item.setAttribute('aria-current', isActive ? 'true' : 'false');

  // Title
  const title = document.createElement('span');
  title.className = 'session-item-title';
  title.textContent = session.title || 'Untitled';
  item.appendChild(title);

  // Date
  const date = document.createElement('span');
  date.className = 'session-item-date';
  date.textContent = formatRelativeTime(session.updatedAt);
  item.appendChild(date);

  // Click handler
  item.addEventListener('click', () => {
    if (onSelect) onSelect(session);
  });

  // Keyboard handler
  item.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (onSelect) onSelect(session);
    }
  });

  return item;
}

/**
 * Update active state in session list
 * @param {HTMLElement} container 
 * @param {number} activeId 
 */
function updateActiveSession(container, activeId) {
  const items = container.querySelectorAll('.session-item');
  
  for (const item of items) {
    const isActive = parseInt(item.dataset.id) === activeId;
    item.classList.toggle('active', isActive);
    item.setAttribute('aria-current', isActive ? 'true' : 'false');
  }
}

/**
 * Add a new session to the top of the list
 * @param {HTMLElement} container 
 * @param {object} session 
 * @param {function} onSelect 
 */
function prependSession(container, session, onSelect) {
  // Remove empty message if present
  const empty = container.querySelector('.session-empty');
  if (empty) {
    empty.remove();
  }

  // Remove active state from all items
  const items = container.querySelectorAll('.session-item');
  items.forEach(item => {
    item.classList.remove('active');
    item.setAttribute('aria-current', 'false');
  });

  // Add new item at top
  const item = createSessionItem(session, true, onSelect);
  container.insertBefore(item, container.firstChild);
}

/**
 * Remove a session from the list
 * @param {HTMLElement} container 
 * @param {number} sessionId 
 */
function removeSessionFromList(container, sessionId) {
  const item = container.querySelector(`[data-id="${sessionId}"]`);
  if (item) {
    item.remove();
  }

  // Show empty message if no sessions left
  if (container.children.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'session-empty';
    empty.textContent = 'No sessions yet';
    empty.style.cssText = `
      padding: 16px;
      text-align: center;
      color: var(--text-muted);
      font-style: italic;
    `;
    container.appendChild(empty);
  }
}

/**
 * Update session title in list
 * @param {HTMLElement} container 
 * @param {number} sessionId 
 * @param {string} title 
 */
function updateSessionTitle(container, sessionId, title) {
  const item = container.querySelector(`[data-id="${sessionId}"]`);
  if (item) {
    const titleEl = item.querySelector('.session-item-title');
    if (titleEl) {
      titleEl.textContent = title;
    }
  }
}

/**
 * Move session to top of list (on update)
 * @param {HTMLElement} container 
 * @param {number} sessionId 
 */
function moveSessionToTop(container, sessionId) {
  const item = container.querySelector(`[data-id="${sessionId}"]`);
  if (item && item !== container.firstChild) {
    container.insertBefore(item, container.firstChild);
  }
}

/**
 * Format relative time string
 * @param {string} isoString 
 * @returns {string}
 */
function formatRelativeTime(isoString) {
  if (!isoString) return '';

  const date = new Date(isoString);
  const now = new Date();
  const diffMs = now - date;
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 7) return `${diffDays}d ago`;

  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric'
  });
}

/**
 * Show confirmation dialog for session deletion
 * @param {object} session 
 * @returns {Promise<boolean>}
 */
async function confirmDeleteSession(session) {
  return new Promise((resolve) => {
    const confirmed = window.confirm(
      `Delete "${session.title}"?\n\nThis will permanently remove all messages from this session.`
    );
    resolve(confirmed);
  });
}

/**
 * Create session context menu
 * @param {object} session 
 * @param {object} callbacks - { onRename, onDelete }
 * @returns {HTMLElement}
 */
function createSessionContextMenu(session, callbacks) {
  const menu = document.createElement('div');
  menu.className = 'context-menu';
  menu.setAttribute('role', 'menu');
  menu.style.cssText = `
    position: fixed;
    background: var(--bg-secondary);
    border: 1px solid var(--border-color);
    border-radius: var(--border-radius-sm);
    box-shadow: var(--shadow-lg);
    z-index: 150;
    min-width: 150px;
  `;

  // Rename option
  const renameBtn = document.createElement('button');
  renameBtn.className = 'context-menu-item';
  renameBtn.textContent = '✏️ Rename';
  renameBtn.style.cssText = `
    display: block;
    width: 100%;
    padding: 12px 16px;
    border: none;
    background: none;
    color: var(--text-primary);
    text-align: left;
    cursor: pointer;
    font-size: var(--font-size-base);
  `;
  renameBtn.addEventListener('click', () => {
    hideContextMenu(menu);
    if (callbacks.onRename) callbacks.onRename(session);
  });
  menu.appendChild(renameBtn);

  // Delete option
  const deleteBtn = document.createElement('button');
  deleteBtn.className = 'context-menu-item';
  deleteBtn.textContent = '🗑️ Delete';
  deleteBtn.style.cssText = renameBtn.style.cssText + 'color: var(--danger);';
  deleteBtn.addEventListener('click', async () => {
    hideContextMenu(menu);
    if (callbacks.onDelete) callbacks.onDelete(session);
  });
  menu.appendChild(deleteBtn);

  // Add hover effect
  menu.querySelectorAll('.context-menu-item').forEach(item => {
    item.addEventListener('mouseenter', () => {
      item.style.backgroundColor = 'var(--bg-hover)';
    });
    item.addEventListener('mouseleave', () => {
      item.style.backgroundColor = 'transparent';
    });
  });

  return menu;
}

/**
 * Show context menu at position
 * @param {HTMLElement} menu 
 * @param {number} x 
 * @param {number} y 
 */
function showContextMenu(menu, x, y) {
  // Hide any existing menu
  hideAllContextMenus();

  menu.style.left = `${x}px`;
  menu.style.top = `${y}px`;
  document.body.appendChild(menu);

  // Adjust position if off-screen
  const rect = menu.getBoundingClientRect();
  if (rect.right > window.innerWidth) {
    menu.style.left = `${x - rect.width}px`;
  }
  if (rect.bottom > window.innerHeight) {
    menu.style.top = `${y - rect.height}px`;
  }

  // Close on click outside
  const closeHandler = (e) => {
    if (!menu.contains(e.target)) {
      hideContextMenu(menu);
      document.removeEventListener('click', closeHandler);
    }
  };
  setTimeout(() => {
    document.addEventListener('click', closeHandler);
  }, 0);
}

/**
 * Hide context menu
 * @param {HTMLElement} menu 
 */
function hideContextMenu(menu) {
  if (menu?.parentNode) {
    menu.parentNode.removeChild(menu);
  }
}

/**
 * Hide all context menus
 */
function hideAllContextMenus() {
  document.querySelectorAll('.context-menu').forEach(menu => {
    hideContextMenu(menu);
  });
}

/**
 * Prompt for session rename
 * @param {object} session 
 * @returns {Promise<string|null>}
 */
async function promptRenameSession(session) {
  const newTitle = window.prompt('Rename session:', session.title);
  if (newTitle && newTitle.trim() && newTitle !== session.title) {
    return newTitle.trim();
  }
  return null;
}

export {
  renderSessionList,
  createSessionItem,
  updateActiveSession,
  prependSession,
  removeSessionFromList,
  updateSessionTitle,
  moveSessionToTop,
  formatRelativeTime,
  confirmDeleteSession,
  createSessionContextMenu,
  showContextMenu,
  hideContextMenu,
  promptRenameSession
};
