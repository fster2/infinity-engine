/**
 * Infinity Engine - Backup Module
 * Export/import with File System Access API + fallbacks
 */

import { exportAllData, importData } from './database.js';

/**
 * Export backup to a file
 * Uses File System Access API on Chrome 132+, fallback to Share or download
 * @returns {Promise<{success: boolean, method: string, error?: string}>}
 */
async function exportBackup() {
  try {
    const data = await exportAllData();
    const json = JSON.stringify(data, null, 2);
    const filename = `infinity-engine-backup-${getDateString()}.json`;

    // Method 1: File System Access API (Chrome 132+ on Android)
    if ('showSaveFilePicker' in window) {
      try {
        const handle = await window.showSaveFilePicker({
          suggestedName: filename,
          types: [{
            description: 'JSON Backup File',
            accept: { 'application/json': ['.json'] }
          }]
        });
        
        const writable = await handle.createWritable();
        await writable.write(json);
        await writable.close();
        
        console.log('[Backup] Exported via File System Access API');
        return { success: true, method: 'file-system' };
      } catch (err) {
        // User cancelled or API failed
        if (err.name === 'AbortError') {
          return { success: false, method: 'cancelled', error: 'Export cancelled' };
        }
        console.warn('[Backup] File System API failed, trying fallback:', err);
      }
    }

    // Method 2: Web Share API (good on mobile)
    if (navigator.share && navigator.canShare) {
      const file = new File([json], filename, { type: 'application/json' });
      
      if (navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({
            files: [file],
            title: 'Infinity Engine Backup',
            text: 'RPG session backup'
          });
          
          console.log('[Backup] Exported via Web Share API');
          return { success: true, method: 'share' };
        } catch (err) {
          if (err.name === 'AbortError') {
            return { success: false, method: 'cancelled', error: 'Share cancelled' };
          }
          console.warn('[Backup] Share API failed, trying download:', err);
        }
      }
    }

    // Method 3: Download link (universal fallback)
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.style.display = 'none';
    
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    
    // Clean up after a delay
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    
    console.log('[Backup] Exported via download link');
    return { success: true, method: 'download' };

  } catch (err) {
    console.error('[Backup] Export failed:', err);
    return { success: false, method: 'error', error: err.message };
  }
}

/**
 * Import backup from a file
 * @param {File} file 
 * @returns {Promise<{success: boolean, sessions?: number, messages?: number, error?: string}>}
 */
async function importBackup(file) {
  try {
    const text = await file.text();
    const data = JSON.parse(text);

    // Validate backup structure
    if (!data.version || !data.data) {
      throw new Error('Invalid backup file format');
    }

    // Warn about version mismatch
    if (data.version !== '1.0') {
      console.warn(`[Backup] Version mismatch: file is v${data.version}, expected v1.0`);
    }

    const result = await importData(data);
    
    console.log(`[Backup] Imported ${result.sessions} sessions, ${result.messages} messages`);
    return { 
      success: true, 
      sessions: result.sessions, 
      messages: result.messages 
    };

  } catch (err) {
    console.error('[Backup] Import failed:', err);
    return { success: false, error: err.message };
  }
}

/**
 * Open file picker for import
 * @returns {Promise<{success: boolean, sessions?: number, messages?: number, error?: string}>}
 */
async function importBackupWithPicker() {
  try {
    // Method 1: File System Access API
    if ('showOpenFilePicker' in window) {
      try {
        const [handle] = await window.showOpenFilePicker({
          types: [{
            description: 'JSON Backup File',
            accept: { 'application/json': ['.json'] }
          }],
          multiple: false
        });
        
        const file = await handle.getFile();
        return importBackup(file);
      } catch (err) {
        if (err.name === 'AbortError') {
          return { success: false, error: 'Import cancelled' };
        }
        console.warn('[Backup] File picker failed, using input element');
      }
    }

    // Method 2: Hidden file input (universal fallback)
    return new Promise((resolve) => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = '.json,application/json';
      
      input.onchange = async (e) => {
        const file = e.target.files?.[0];
        if (file) {
          const result = await importBackup(file);
          resolve(result);
        } else {
          resolve({ success: false, error: 'No file selected' });
        }
      };
      
      input.oncancel = () => {
        resolve({ success: false, error: 'Import cancelled' });
      };
      
      input.click();
    });

  } catch (err) {
    console.error('[Backup] Import picker failed:', err);
    return { success: false, error: err.message };
  }
}

/**
 * Get current date as YYYY-MM-DD string
 * @returns {string}
 */
function getDateString() {
  return new Date().toISOString().split('T')[0];
}

/**
 * Check if File System Access API is available
 * @returns {boolean}
 */
function hasFileSystemAccess() {
  return 'showSaveFilePicker' in window;
}

/**
 * Check if Web Share API supports files
 * @returns {boolean}
 */
function hasWebShareFiles() {
  if (!navigator.share || !navigator.canShare) return false;
  
  try {
    const testFile = new File(['test'], 'test.json', { type: 'application/json' });
    return navigator.canShare({ files: [testFile] });
  } catch {
    return false;
  }
}

export {
  exportBackup,
  importBackup,
  importBackupWithPicker,
  hasFileSystemAccess,
  hasWebShareFiles
};
