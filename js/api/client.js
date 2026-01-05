/**
 * Infinity Engine - API Client Module
 * OpenAI Responses API integration with streaming
 */

import { getResponseChain, saveResponseChain, clearResponseChain } from '../storage/database.js';

// Configuration
const API_CONFIG = {
  baseUrl: 'https://api.openai.com/v1',
  
  // User's fine-tuned model (trained on 782K tokens of RPG style)
  narrativeModel: 'ft:gpt-4.1-2025-04-14:personal:virtue-seekers-trn:CfRZ6lpL',
  
  // Cheap model for utilities (summarization, memory extraction)
  utilityModel: 'gpt-4.1-nano',
  
  // Default parameters
  temperature: 0.8,
  maxTokens: 4096
};

// System prompt - Short because fine-tuned model already knows the style
// This just provides dynamic context and reinforcement
const SYSTEM_PROMPT = `You are the Infinity Engine Game Master.

RESPONSE STRUCTURE (always follow):
1. Rich Environmental Description - sensory details, magical elements
2. Character Actions - positions, gear, expressions
3. Dialogue - Format: Name: (tone) "Speech"
4. Choices - 2-5 clear options numbered
5. Scene-Closing Hook - tension or revelation

Remember: No modern references, no numeric stats, purely fantasy narrative.`;

/**
 * Fetch with exponential backoff retry for transient errors
 * Handles both HTTP errors (429, 5xx) and network failures
 * @param {string} url 
 * @param {object} options 
 * @param {number} maxRetries 
 * @returns {Promise<Response>}
 */
async function fetchWithRetry(url, options, maxRetries = 3) {
  let lastError;
  
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      const response = await fetch(url, options);
      
      // Retry on rate limit or server errors (but not on last attempt)
      if ((response.status === 429 || response.status >= 500) && attempt < maxRetries - 1) {
        const delay = Math.pow(2, attempt) * 1000;
        console.log(`[API] HTTP ${response.status}, retry ${attempt + 1}/${maxRetries} in ${delay}ms`);
        await new Promise(r => setTimeout(r, delay));
        continue;
      }
      
      return response;
      
    } catch (err) {
      lastError = err;
      
      // Don't retry if request was aborted
      if (err.name === 'AbortError') {
        throw err;
      }
      
      // Retry network errors (but not on last attempt)
      if (attempt < maxRetries - 1) {
        const delay = Math.pow(2, attempt) * 1000;
        console.log(`[API] Network error: ${err.message}, retry ${attempt + 1}/${maxRetries} in ${delay}ms`);
        await new Promise(r => setTimeout(r, delay));
        continue;
      }
      
      // Out of retries, throw the last error
      throw lastError;
    }
  }
}

/**
 * Infinity Engine API Client
 */
class InfinityEngineAPI {
  constructor() {
    this.apiKey = null;
    this.currentSessionId = null;
    this.responseId = null;
    this.abortController = null;
  }

  /**
   * Initialize with API key
   * @param {string} apiKey 
   */
  setApiKey(apiKey) {
    this.apiKey = apiKey;
  }

  /**
   * Set current session and load response chain
   * @param {number} sessionId 
   */
  async setSession(sessionId) {
    this.currentSessionId = sessionId;
    this.responseId = await getResponseChain(sessionId);
    console.log(`[API] Session #${sessionId}, chain: ${this.responseId || 'new'}`);
  }

  /**
   * Reset conversation chain (for new session or reset)
   */
  async resetChain() {
    if (this.currentSessionId) {
      await clearResponseChain(this.currentSessionId);
    }
    this.responseId = null;
    console.log('[API] Chain reset');
  }

  /**
   * Check if API is configured
   * @returns {boolean}
   */
  isConfigured() {
    return !!this.apiKey;
  }

  /**
   * Build system instructions with context
   * @param {object} context - Optional context (scene, characters, etc.)
   * @returns {string}
   */
  buildInstructions(context = {}) {
    let instructions = SYSTEM_PROMPT;

    // Add dynamic context if provided
    if (context.scene) {
      instructions += `\n\nCURRENT SCENE: ${context.scene}`;
    }
    if (context.characters) {
      instructions += `\nACTIVE CHARACTERS: ${context.characters}`;
    }
    if (context.summary) {
      instructions += `\nRECENT EVENTS: ${context.summary}`;
    }

    return instructions;
  }

  /**
   * Send a message and get a streaming response
   * @param {string} input - Player's message
   * @param {object} options - Optional settings
   * @returns {AsyncGenerator<{type: string, content?: string, responseId?: string, error?: string}>}
   */
  async *sendStreaming(input, options = {}) {
    if (!this.apiKey) {
      yield { type: 'error', error: 'API key not configured' };
      return;
    }

    // Cancel any existing request
    if (this.abortController) {
      this.abortController.abort();
    }
    this.abortController = new AbortController();

    const model = options.model || API_CONFIG.narrativeModel;
    const instructions = this.buildInstructions(options.context);

    try {
      const response = await fetchWithRetry(`${API_CONFIG.baseUrl}/responses`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          model: model,
          input: input,
          instructions: instructions,
          store: true, // Built-in persistence for caching
          previous_response_id: this.responseId,
          stream: true,
          temperature: options.temperature ?? API_CONFIG.temperature,
          max_output_tokens: options.maxTokens ?? API_CONFIG.maxTokens
        }),
        signal: this.abortController.signal
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        const errorMessage = this.parseError(response.status, errorData);
        yield { type: 'error', error: errorMessage };
        return;
      }

      // Process the stream
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let newResponseId = null;

      yield { type: 'start' };

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || ''; // Keep incomplete line in buffer

        for (const line of lines) {
          if (!line.trim() || !line.startsWith('data: ')) continue;
          
          const data = line.slice(6);
          if (data === '[DONE]') continue;

          try {
            const parsed = JSON.parse(data);

            // Capture response ID for chaining
            if (parsed.id && !newResponseId) {
              newResponseId = parsed.id;
            }

            // Streaming event types verified against OpenAI Responses API docs (Dec 2024)
            // Reference: https://platform.openai.com/docs/api-reference/responses-streaming
            // Valid events: response.created, response.output_text.delta, response.completed, error

            // Handle different event types from Responses API
            if (parsed.type === 'response.output_text.delta') {
              yield { type: 'delta', content: parsed.delta || '' };
            } else if (parsed.type === 'response.completed') {
              // Final response
              if (parsed.response?.id) {
                newResponseId = parsed.response.id;
              }
            } else if (parsed.choices?.[0]?.delta?.content) {
              // Fallback for chat completions format
              yield { type: 'delta', content: parsed.choices[0].delta.content };
            }
          } catch (e) {
            // Skip invalid JSON lines
          }
        }
      }

      // Save the response chain for next message
      if (newResponseId && this.currentSessionId) {
        this.responseId = newResponseId;
        await saveResponseChain(this.currentSessionId, newResponseId);
      }

      yield { type: 'done', responseId: newResponseId };

    } catch (err) {
      if (err.name === 'AbortError') {
        yield { type: 'cancelled' };
      } else {
        console.error('[API] Request failed:', err);
        yield { type: 'error', error: err.message };
      }
    } finally {
      this.abortController = null;
    }
  }

  /**
   * Send a message and get complete response (non-streaming)
   * @param {string} input 
   * @param {object} options 
   * @returns {Promise<{success: boolean, content?: string, error?: string}>}
   */
  async send(input, options = {}) {
    let content = '';
    
    for await (const event of this.sendStreaming(input, options)) {
      if (event.type === 'delta') {
        content += event.content;
      } else if (event.type === 'error') {
        return { success: false, error: event.error };
      }
    }

    return { success: true, content };
  }

  /**
   * Cancel current request
   */
  cancel() {
    if (this.abortController) {
      this.abortController.abort();
      this.abortController = null;
    }
  }

  /**
   * Parse error response into user-friendly message
   * @param {number} status 
   * @param {object} data 
   * @returns {string}
   */
  parseError(status, data) {
    const message = data?.error?.message || data?.message || 'Unknown error';

    switch (status) {
      case 401:
        return 'Invalid API key. Please check your settings.';
      case 403:
        return 'Access denied. Your API key may not have access to this model.';
      case 429:
        return 'Rate limit exceeded. Please wait a moment and try again.';
      case 500:
      case 502:
      case 503:
        return 'OpenAI service temporarily unavailable. Please try again.';
      default:
        return `API Error: ${message}`;
    }
  }

  /**
   * Validate API key by making a test request
   * @returns {Promise<{valid: boolean, error?: string}>}
   */
  async validateApiKey() {
    if (!this.apiKey) {
      return { valid: false, error: 'No API key provided' };
    }

    try {
      const response = await fetch(`${API_CONFIG.baseUrl}/models`, {
        headers: {
          'Authorization': `Bearer ${this.apiKey}`
        }
      });

      if (response.ok) {
        return { valid: true };
      } else {
        const data = await response.json().catch(() => ({}));
        return { valid: false, error: this.parseError(response.status, data) };
      }
    } catch (err) {
      return { valid: false, error: 'Network error. Check your connection.' };
    }
  }
}

// Export singleton instance
const api = new InfinityEngineAPI();

export { api, API_CONFIG, SYSTEM_PROMPT };
