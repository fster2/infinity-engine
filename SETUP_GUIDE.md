# 🎮 Infinity Engine Setup Guide
## A Step-by-Step Guide for Complete Beginners

**Time needed:** ~15 minutes  
**Difficulty:** Easy (just clicking and copy-pasting)  
**Cost:** Free (except OpenAI API usage)

---

## What You'll End Up With

A gaming app on your phone's home screen that:
- Runs your custom AI Game Master
- Remembers everything from previous sessions
- Works offline (for reading old sessions)
- Looks like a real app, not a website

---

## PART 1: Get Your OpenAI API Key

You need this to pay OpenAI for the AI responses. It's pay-as-you-go (usually $1-5/month for casual gaming).

### Step 1.1: Create OpenAI Account
1. Go to **https://platform.openai.com**
2. Click **Sign Up** (or Log In if you have one)
3. Verify your email

### Step 1.2: Add Payment Method
1. Click your profile icon (top right)
2. Click **Settings**
3. Click **Billing** in the left sidebar
4. Click **Add payment method**
5. Add a credit card
6. (Optional) Set a monthly spending limit like $10

### Step 1.3: Get Your API Key
1. Go to **https://platform.openai.com/api-keys**
2. Click **+ Create new secret key**
3. Name it "Infinity Engine" (or whatever)
4. Click **Create secret key**
5. **IMPORTANT:** Copy the key now! It starts with `sk-`
6. Save it somewhere safe (Notes app, password manager, etc.)

⚠️ **You can only see this key ONCE.** If you lose it, you'll need to create a new one.

---

## PART 2: Set Up GitHub (Free File Hosting)

GitHub will host your app files for free and give you a web address.

### Step 2.1: Create GitHub Account
1. Go to **https://github.com**
2. Click **Sign Up**
3. Follow the prompts (free account is fine)
4. Verify your email

### Step 2.2: Create a New Repository
1. Click the **+** icon (top right) → **New repository**
2. Fill in:
   - **Repository name:** `infinity-engine` (or whatever you want)
   - **Description:** `My AI RPG Game Master` (optional)
   - **Public** ← Select this (required for free hosting)
   - ✅ Check **Add a README file**
3. Click **Create repository**

### Step 2.3: Upload the Game Files
1. Download the `infinity-engine-final.zip` file I'm giving you
2. Unzip it on your computer
3. On your GitHub repository page, click **Add file** → **Upload files**
4. Drag ALL the files and folders from inside the unzipped folder:
   - `index.html`
   - `manifest.json`
   - `sw.js`
   - `css` folder
   - `js` folder
   - `icons` folder
5. Scroll down and click **Commit changes**

### Step 2.4: Enable GitHub Pages (Free Hosting)
1. On your repository page, click **Settings** (tab at the top)
2. In the left sidebar, click **Pages**
3. Under "Source", select **Deploy from a branch**
4. Under "Branch", select **main** and **/ (root)**
5. Click **Save**
6. Wait 1-2 minutes, then refresh the page
7. You'll see: **"Your site is live at https://YOUR-USERNAME.github.io/infinity-engine/"**

🎉 **Copy that URL! That's your app's address.**

---

## PART 3: Install on Your Phone

### For Android (Samsung, Pixel, etc.)

1. Open **Chrome** on your phone
2. Go to your GitHub Pages URL (the one from Step 2.4)
3. Wait for the page to fully load
4. Tap the **⋮** menu (three dots, top right)
5. Tap **"Add to Home screen"** or **"Install app"**
6. Tap **Install** or **Add**
7. The app icon appears on your home screen!

### For iPhone

1. Open **Safari** on your phone (must be Safari, not Chrome)
2. Go to your GitHub Pages URL
3. Tap the **Share** button (square with arrow)
4. Scroll down and tap **"Add to Home Screen"**
5. Tap **Add**
6. The app icon appears on your home screen!

---

## PART 4: First Launch Setup

1. Open the Infinity Engine app from your home screen
2. Tap **⚙️ Settings** (in the sidebar)
3. Paste your OpenAI API Key (the `sk-...` from Part 1)
4. Tap **Save**
5. Close settings
6. Tap **+ New Session**
7. Type your first action and hit send!

---

## 🎮 You're Done! Start Playing!

Try typing something like:
- "I am a wandering knight seeking adventure"
- "I wake up in a dark forest with no memory"
- "Begin a new story where I'm a young mage"

---

## Troubleshooting

### "Invalid API key"
- Make sure you copied the FULL key (starts with `sk-`)
- Make sure you added a payment method to OpenAI
- Try creating a new API key

### App won't install
- Make sure you're using Chrome (Android) or Safari (iPhone)
- The site must be loaded via HTTPS (GitHub Pages does this automatically)
- Try refreshing and waiting 10 seconds before installing

### "Network error"
- Check your internet connection
- OpenAI might be having issues (check status.openai.com)

### Site says "404 Not Found"
- Wait 2-3 minutes for GitHub Pages to deploy
- Make sure you uploaded files to the correct repository
- Make sure GitHub Pages is enabled (Part 2, Step 2.4)

### Files are in wrong place
Your repository should look like this:
```
infinity-engine/
├── index.html      ← Must be at the ROOT, not in a subfolder
├── manifest.json
├── sw.js
├── css/
│   └── styles.css
├── js/
│   └── (javascript files)
└── icons/
    └── (icon files)
```

If your files are inside another folder like `infinity-engine/infinity-engine/index.html`, that's wrong. The `index.html` must be directly in the repository root.

---

## FAQ

### How much does this cost?
- GitHub hosting: **Free**
- OpenAI API: **~$1-5/month** for casual use (a few sessions per week)
- Heavy use might be $10-20/month

### Is my data safe?
- Your conversations are stored **only on your device**
- Your API key is stored **only on your device**
- Nothing is sent to any server except OpenAI (for AI responses)

### Can I use this on multiple devices?
- Yes, but each device has separate saved sessions
- Use **💾 Backup** to export and **📂 Import** to transfer between devices

### How do I update the app?
- Upload new files to GitHub (same process as Part 2.3)
- On your phone, open the app and refresh (pull down on the screen)

### Can I customize the AI's personality?
- The AI is already fine-tuned for fantasy RPG
- For deeper customization, you'd need to modify the system prompt in `js/api/client.js`

---

## Quick Reference

| What | Where |
|------|-------|
| OpenAI API Keys | https://platform.openai.com/api-keys |
| OpenAI Billing | https://platform.openai.com/settings/organization/billing |
| Your App URL | https://YOUR-USERNAME.github.io/infinity-engine/ |
| GitHub Repository | https://github.com/YOUR-USERNAME/infinity-engine |

---

**Enjoy your adventures!** 🐉⚔️
