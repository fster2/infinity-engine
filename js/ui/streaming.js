/**
 * Infinity Engine - Streaming UI Module
 * Handles streaming response display with typewriter effect
 */

/**
 * Stream response content to an element
 * @param {AsyncGenerator} stream - Generator from API client
 * @param {HTMLElement} element - Target element for content
 * @param {object} callbacks - Optional callbacks
 * @returns {Promise<{success: boolean, content: string, responseId?: string, error?: string}>}
 */
async function streamToElement(stream, element, callbacks = {}) {
  const { onStart, onDelta, onDone, onError } = callbacks;
  
  let content = '';
  let responseId = null;
  let success = false;

  element.textContent = '';
  element.classList.add('streaming');

  try {
    for await (const event of stream) {
      switch (event.type) {
        case 'start':
          if (onStart) onStart();
          break;

        case 'delta':
          content += event.content;
          element.textContent = content;
          
          // Auto-scroll to keep new content visible
          scrollToBottom(element);
          
          if (onDelta) onDelta(event.content, content);
          break;

        case 'done':
          responseId = event.responseId;
          success = true;
          if (onDone) onDone(content, responseId);
          break;

        case 'error':
          if (onError) onError(event.error);
          return { success: false, content, error: event.error };

        case 'cancelled':
          return { success: false, content, error: 'Request cancelled' };
      }
    }
  } finally {
    element.classList.remove('streaming');
  }

  return { success, content, responseId };
}

/**
 * Scroll container to show element (or element's parent chat container)
 * @param {HTMLElement} element 
 */
function scrollToBottom(element) {
  // Find the scrollable container
  let container = element.closest('.chat-container') || element.parentElement;
  
  if (container) {
    // Use requestAnimationFrame for smooth scrolling during rapid updates
    requestAnimationFrame(() => {
      container.scrollTop = container.scrollHeight;
    });
  }
}

/**
 * Create a message element
 * @param {string} role - 'user' | 'assistant' | 'system'
 * @param {string} content - Message content
 * @returns {HTMLElement}
 */
function createMessageElement(role, content = '') {
  const article = document.createElement('article');
  article.className = `message ${role}`;
  article.setAttribute('aria-label', `${role === 'user' ? 'Your action' : 'Game Master response'}`);

  // Content container
  const contentDiv = document.createElement('div');
  contentDiv.className = 'message-content';
  contentDiv.textContent = content;
  article.appendChild(contentDiv);

  // Timestamp
  const time = document.createElement('time');
  time.className = 'message-time';
  time.dateTime = new Date().toISOString();
  time.textContent = formatTime(new Date());
  article.appendChild(time);

  return article;
}

/**
 * Format time for display
 * @param {Date} date 
 * @returns {string}
 */
function formatTime(date) {
  return date.toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit'
  });
}

/**
 * Add a message to the chat container
 * @param {HTMLElement} container - Messages container
 * @param {string} role - 'user' | 'assistant'
 * @param {string} content - Message content
 * @returns {HTMLElement} The created message element
 */
function addMessage(container, role, content = '') {
  // Hide welcome message if visible
  const welcome = container.querySelector('.welcome');
  if (welcome) {
    welcome.classList.add('hidden');
  }

  const message = createMessageElement(role, content);
  container.appendChild(message);
  
  // Scroll to the new message
  scrollToBottom(message);
  
  return message;
}

/**
 * Get the content element from a message
 * @param {HTMLElement} message 
 * @returns {HTMLElement}
 */
function getContentElement(message) {
  return message.querySelector('.message-content');
}

/**
 * Update message content
 * @param {HTMLElement} message 
 * @param {string} content 
 */
function updateMessageContent(message, content) {
  const contentEl = getContentElement(message);
  if (contentEl) {
    contentEl.textContent = content;
  }
}

/**
 * Add an error message to chat
 * @param {HTMLElement} container 
 * @param {string} error 
 * @returns {HTMLElement}
 */
function addErrorMessage(container, error) {
  const div = document.createElement('div');
  div.className = 'message assistant';
  div.style.borderLeft = '3px solid var(--danger)';
  div.innerHTML = `
    <div class="message-content text-danger">
      ⚠️ ${escapeHtml(error)}
    </div>
    <time class="message-time">${formatTime(new Date())}</time>
  `;
  container.appendChild(div);
  scrollToBottom(div);
  return div;
}

/**
 * Show typing indicator
 * @param {HTMLElement} container 
 * @returns {HTMLElement}
 */
function showTypingIndicator(container) {
  const indicator = document.createElement('div');
  indicator.className = 'message assistant typing-indicator';
  indicator.innerHTML = `
    <div class="typing-dots">
      <span></span><span></span><span></span>
    </div>
  `;
  container.appendChild(indicator);
  scrollToBottom(indicator);
  return indicator;
}

/**
 * Remove typing indicator
 * @param {HTMLElement} indicator 
 */
function removeTypingIndicator(indicator) {
  if (indicator?.parentNode) {
    indicator.parentNode.removeChild(indicator);
  }
}

/**
 * Clear all messages from container
 * @param {HTMLElement} container 
 * @param {boolean} showWelcome - Whether to show welcome message
 */
function clearMessages(container, showWelcome = true) {
  container.innerHTML = '';
  
  if (showWelcome) {
    const welcome = document.createElement('div');
    welcome.id = 'welcome';
    welcome.className = 'welcome';
    welcome.innerHTML = `
      <div class="welcome-icon">🐉</div>
      <h2>Welcome, Adventurer</h2>
      <p>Your story awaits. Begin a new session to enter the realm.</p>
    `;
    container.appendChild(welcome);
  }
}

/**
 * Render messages from database to container
 * @param {HTMLElement} container 
 * @param {Array} messages 
 */
function renderMessages(container, messages) {
  // Clear and hide welcome
  container.innerHTML = '';
  
  if (messages.length === 0) {
    clearMessages(container, true);
    return;
  }

  for (const msg of messages) {
    const element = createMessageElement(msg.role, msg.content);
    
    // Update timestamp from stored data
    const time = element.querySelector('time');
    if (time && msg.timestamp) {
      time.dateTime = msg.timestamp;
      time.textContent = formatTime(new Date(msg.timestamp));
    }
    
    container.appendChild(element);
  }

  // Scroll to bottom after rendering
  requestAnimationFrame(() => {
    const lastMessage = container.lastElementChild;
    if (lastMessage) {
      scrollToBottom(lastMessage);
    }
  });
}

/**
 * Escape HTML entities
 * @param {string} text 
 * @returns {string}
 */
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

// Add typing indicator styles dynamically
const typingStyles = document.createElement('style');
typingStyles.textContent = `
  .typing-indicator {
    padding: 16px 20px;
  }
  
  .typing-dots {
    display: flex;
    gap: 4px;
  }
  
  .typing-dots span {
    width: 8px;
    height: 8px;
    background-color: var(--text-muted);
    border-radius: 50%;
    animation: typingBounce 1.4s infinite ease-in-out;
  }
  
  .typing-dots span:nth-child(1) { animation-delay: -0.32s; }
  .typing-dots span:nth-child(2) { animation-delay: -0.16s; }
  .typing-dots span:nth-child(3) { animation-delay: 0s; }
  
  @keyframes typingBounce {
    0%, 80%, 100% { 
      transform: scale(0.8);
      opacity: 0.5;
    }
    40% { 
      transform: scale(1);
      opacity: 1;
    }
  }
`;
document.head.appendChild(typingStyles);

export {
  streamToElement,
  scrollToBottom,
  createMessageElement,
  addMessage,
  getContentElement,
  updateMessageContent,
  addErrorMessage,
  showTypingIndicator,
  removeTypingIndicator,
  clearMessages,
  renderMessages,
  formatTime,
  escapeHtml
};
