# FraudGPT by Meharish — Chrome Extension (Manifest V3)

Use your local FraudGPT AI assistant directly in Chrome's **Side Panel** alongside any webpage.

## Features
- **One-tap webpage actions:** Summarize page, Key points, Explain in Tamil (`தமிழ்`)
- **Ask about any tab:** Toggle *"Include current page text"* (only reads the page when you click a button)
- **Live streaming replies + Stop button**
- **Tamil & English read-aloud** (auto-detects Tamil script)
- **Privacy-first:** Temporary session only (no database storage), minimal permissions (`sidePanel`, `activeTab`, `scripting`), no `<all_urls>` access, zero `innerHTML`

## Install in Chrome (3 steps)
1. Open `chrome://extensions` in Chrome and enable **Developer mode** (top right).
2. Click **Load unpacked** and select this `chrome-extension/` folder.
3. Copy the **Extension ID** shown on the card (32 lowercase letters) and add `chrome-extension://<your-extension-id>` to `FRAUDGPT_CORS_ALLOWED_ORIGINS` when starting your backend (comma-separated with your Tailscale origin), then restart Spring Boot.

Click the **FraudGPT by Meharish** icon in Chrome's toolbar (pin it for quick access) to open the Side Panel.
