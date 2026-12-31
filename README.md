# TabSnooze — Smart Tab Reminder & Workspace (Chrome MV3)

Snooze browser tabs like emails with quick presets, recurring schedules, context notes, customizable date/time formats, and an unmistakable in-page side wake popup. **100% local, zero cloud, zero tracking.**

## Features
- **All-in-One Fast Popup (`Snooze` | `Timeline` | `Settings`):** Access quick presets, the full interactive Timeline, and every customization setting directly inside the toolbar popup (`Alt+S`) or pop out to the Chrome Side Panel anytime.
- **Everything Customizable:** Rename, hide, or change the duration/time of every quick preset; pick accent theme colors (`Indigo`, `Blue`, `Emerald`, `Rose`, `Amber`); choose Dark/Light/System; configure `DD/MM/YYYY`, `MM/DD/YYYY`, `YYYY-MM-DD`, or `31 Dec 2026` dates with `12h`/`24h` clocks; and customize what clicking a card title does (`Preview`, `Expand Note`, or `Open & Clear`).
- **Preview vs. Open & Clear:** Clicking **Preview** opens the tab to inspect without changing its snooze countdown; **Open & Clear** opens and completes/removes it; **Delete** removes without opening. Click any card to inspect its full note and URL(s).
- **macOS-Style Stacked Side Wake Banners:** When snoozed tabs wake up, frosted-glass banners slide into your chosen screen corner (`Top Right`, `Top Left`, `Bottom Right`, or `Bottom Left`)—configured to stay until dismissed or auto-hide after a custom duration—with one-click **Open Tab** and **Snooze +30m**.
- **Workspace Bundles & Recurring Routines:** Snooze selected tabs or whole windows together; set Daily, Workdays (`Mon–Fri` or `Sun–Thu`), or Weekly routines.
- **Shortcuts:** `Alt+S` opens the popup, `Alt+Shift+S` instant-snoozes the current tab, and `Alt+Shift+T` opens the Side Panel (customizable at `chrome://extensions/shortcuts`).

## Install Locally in Chrome
1. Open `chrome://extensions` in Google Chrome.
2. Enable **Developer mode** (top-right toggle).
3. Click **Load unpacked** and select `C:\Users\dell\Desktop\Projects\26\TabSnooze`.
4. Pin **TabSnooze** to your toolbar for 1-click access, or use `Alt+S`.

## Run Tests
```bash
node --test tests/time.test.mjs
```
