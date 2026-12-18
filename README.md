# Create Media Studio Companion

A lightweight, standalone Windows desktop companion app featuring a **2D illustrated Studio Condenser Mic mascot** with 60fps spring physics, cursor-tracking eyes, typing mirror (laptop & lyric notebook), Stage Mode spotlight, custom session timer, and smart vocal/stretch reminders.

## Features
- **Transparent Always-On-Top Overlay:** Click-through everywhere except the mascot, speech bubble, and timer pill.
- **60fps Spring Physics & Modular 2D Vector SVG:** Chunky `3.5px` `#111111` outlines, matte charcoal (`#18181B`), brushed silver (`#E4E4E7`), warm cream (`#FFF8E7`), studio tube amber (`#FFB703`), and `ON-AIR` red (`#EF233C`).
- **Studio Interactions:**
  - **Hover / Rub Head:** Hype-up mode with faster head-nodding and amber headphone glow (rubbing 4+ times triggers playful irritation).
  - **Single Click:** Poke recoil + `REC` flash.
  - **Double Click:** 6-second **LIVE ON STAGE** mode with warm amber spotlight cone, mini mic, and musical notes.
  - **Drag & Drop:** Dangling sneakers and crisp landing bounce (fast toss triggers dizzy swirl eyes).
  - **Typing Mirror:** Automatically pulls out a tiny laptop (Create Media work) or lyric notebook + pen while you type, and tucks away after 4 seconds of silence.
- **Onboarding, Interactive Tutorial & Task Timer:** Asks what to call you on first launch, walks through a 5-step skippable tutorial, and includes a Stopwatch / Countdown task timer with a live dark-and-amber pill badge.
- **System Tray Menu:** Right-click the tray icon for *Trigger Stage Mode*, *Start Task Timer*, *Test Water Break (90m)*, *Test Stretch Break (2h)*, *Smart Reminders*, *Mute / Unmute Chimes*, *Change Name*, *Replay Tutorial*, *Reset Position*, *Launch on Startup*, and *Quit*.

## Running Locally
1. Install Node.js (v18 or newer).
2. Open a terminal in this folder and install dependencies:
   ```bash
   npm install
   ```
3. Launch the companion:
   ```bash
   npm start
   ```

## Building the Windows `.exe`
To package the standalone Windows installer (`.exe`) and portable executable into the `dist/` folder:
```bash
npm run dist
```

## Running & Building on macOS
1. Copy the project folder to a Mac with Node.js (v18+) installed.
2. Install dependencies and launch:
   ```bash
   npm install
   npm start
   ```
   *(Optional: To enable global typing detection across other apps on macOS, grant Accessibility permission to the app/terminal in **System Settings → Privacy & Security → Accessibility**.)*
3. Package the macOS `.dmg` and `.zip` (Apple Silicon `arm64` & Intel `x64`) into `dist/`:
   ```bash
npx electron-builder --mac --publish never
   ```
   *(Note: macOS `.dmg` builds must be run on macOS because Apple's `hdiutil` and macOS packaging tools are only available on Mac.)*
