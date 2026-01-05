# ⚔️ Infinity Engine PWA

A persistent-memory AI RPG companion built as a Progressive Web App for mobile gaming on Samsung Galaxy S25 Plus.

## Features

- 🎮 **AI Game Master** - Fine-tuned GPT-4.1 model trained on 782K tokens of RPG narrative
- 💾 **Persistent Memory** - All sessions stored locally with IndexedDB
- 📱 **Mobile-First** - Optimized for Galaxy S25 Plus (6.7" display)
- 🌙 **Dark Mode** - Easy on the eyes during late-night gaming sessions
- 📤 **Backup Export** - Export your adventures to JSON
- ⚡ **Streaming Responses** - Real-time narrative generation with typewriter effect
- 🔐 **Privacy-First** - Your API key stays on your device

## Quick Start

### 1. Deploy to GitHub Pages

```bash
# Fork or clone this repository
git clone https://github.com/YOUR_USERNAME/infinity-engine.git
cd infinity-engine

# Push to GitHub
git add .
git commit -m "Initial commit"
git push origin main

# Enable GitHub Pages in Settings > Pages > Source: main branch
```

### 2. Get Your OpenAI API Key

1. Go to [platform.openai.com](https://platform.openai.com)
2. Create or use an existing API key
3. Ensure you have access to GPT-4.1 models

### 3. Install the PWA

1. Open your deployed site in Chrome on your Galaxy S25 Plus
2. Tap the menu (⋮) > "Add to Home screen"
3. Launch the app from your home screen

### 4. Configure & Play

1. Open Settings (⚙️)
2. Enter your OpenAI API key
3. Tap "New Session"
4. Begin your adventure!

## File Structure

```
infinity-engine/
├── index.html          # Main HTML entry point
├── manifest.json       # PWA manifest
├── sw.js              # Service worker for offline support
├── css/
│   └── styles.css     # Dark mode mobile-first styles
├── js/
│   ├── app.js         # Main application orchestration
│   ├── api/
│   │   └── client.js  # OpenAI Responses API client
│   ├── storage/
│   │   ├── database.js # Dexie.js IndexedDB wrapper
│   │   └── backup.js   # Export/import functionality
│   └── ui/
│       ├── streaming.js # Streaming response display
│       └── sessions.js  # Session list management
└── icons/
    ├── icon-192.png   # PWA icon (192x192)
    └── icon-512.png   # PWA icon (512x512)
```

## Technical Details

### API Configuration

The app uses OpenAI's **Responses API** with:
- `store: true` - Built-in conversation persistence (75% caching discount)
- `previous_response_id` - Conversation chaining
- Streaming enabled for real-time display

**Models:**
- **Narrative**: `ft:gpt-4.1-2025-04-14:personal:virtue-seekers-trn:CfRZ6lpL` (fine-tuned)
- **Utilities**: `gpt-4.1-nano` (20x cheaper for summarization)

### Storage

- **Dexie.js** - IndexedDB wrapper with migrations
- **StorageManager.persist()** - Protects data from browser cleanup
- **File System Access API** - Native file export on Chrome 132+

### Phase Roadmap

| Phase | Status | Features |
|-------|--------|----------|
| **Phase 1** | ✅ Complete | Chat, streaming, sessions, backup, PWA |
| **Phase 2** | 🚧 Planned | MemGPT memory, lorebook, summarization |
| **Phase 3** | 📋 Future | Client-side embeddings, character UI |

## Development

### Local Development

```bash
# Serve locally (any static server works)
npx serve .

# Or use Python
python -m http.server 8000
```

### Testing

1. Open in Chrome DevTools
2. Application tab > Service Workers
3. Check "Update on reload" during development

### Debugging

- Check Console for `[App]`, `[API]`, `[Storage]` prefixed logs
- Storage data in Application > IndexedDB > InfinityEngineDB

## Troubleshooting

### "Invalid API key"
- Verify your key at platform.openai.com
- Ensure you have GPT-4.1 model access

### "Storage quota exceeded"
- Export your backup
- Clear old sessions
- Check Chrome storage in Settings > Site Settings

### PWA not installing
- Must be served over HTTPS (GitHub Pages handles this)
- Check manifest.json is accessible
- Verify icons exist

## License

MIT License - Use freely for your own adventures!

## Credits

Built with:
- [Dexie.js](https://dexie.org) - IndexedDB wrapper
- [OpenAI Responses API](https://platform.openai.com/docs/api-reference) - AI backbone

---

*"The mists of creation swirl around you... Your story awaits."* 🐉
