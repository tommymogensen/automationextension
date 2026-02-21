# Click+Type Automator

A Chrome/Chromium extension to build simple click/type automation scripts and run them on the current page.

## Features
- Drag-and-drop step palette (Click, Type, Wait, Loop, End Loop)
- Capture targets from the page
- Save scripts and run them from the side panel
- View and edit raw JSON for advanced tweaks

## Install (unpacked)
1. Open `chrome://extensions` (or `edge://extensions`).
2. Enable **Developer mode**.
3. Click **Load unpacked** and select the `extension` folder in this repo.
4. Open the extension side panel and start building steps.

## Usage
1. Open a page you want to automate.
2. Open the extension side panel.
3. Drag steps into the list, use **Capture** to pick targets, then **Save**.
4. Click **Run** to execute the script on the current page.

## Permissions
- `storage` for saved scripts
- `tabs` and `sidePanel` for running scripts from the side panel
- `<all_urls>` to allow automation on any page

## Project Layout
- `extension/manifest.json` extension manifest
- `extension/sidepanel.html` main UI
- `extension/sidepanel.js` logic and automation
- `extension/content.js` page interaction

## Development
- Edit files under `extension/`
- Reload the extension in `chrome://extensions` to apply changes
