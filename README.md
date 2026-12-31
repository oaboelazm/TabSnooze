# TabSnooze — Smart Tab Reminder & Workspace (Chrome MV3)

Snooze browser tabs like emails with quick presets, recurring schedules, context notes, and multi-tab workspace bundles. **100% local, zero cloud, zero tracking, zero host permissions (`<all_urls>` not required).**

## Features
- **One-click & keyboard-first snoozing (`Alt+S`, keys `1`–`8`):** Quick Nap, In 2 Hours, This Evening, Tomorrow AM, This Weekend, Next Week, In 1 Month, or Custom Date & Repeat.
- **Snooze Multi-Tab Bundles:** Snooze just the active tab, highlighted tabs, or all tabs in the current window as a named workspace bundle.
- **Context Notes & Notifications:** Add a quick note explaining *why* you saved a tab; TabSnooze shows it in your Timeline and wake-up notification.
- **Recurring Schedules:** Daily, Workdays (supports both Mon–Fri and Sun–Thu), and Weekly routines with pause/resume.
- **Chrome Side Panel Timeline:** Search, live countdowns, `+1h` bump, inline edit modal, wake history, estimated RAM freed, and local JSON backup import/export.
- **Bilingual & Theme-ready:** Instant English / Arabic (RTL) toggle and Dark / Light / System themes.

## Install Locally in Chrome
1. Open `chrome://extensions` in Google Chrome.
2. Enable **Developer mode** (top-right toggle).
3. Click **Load unpacked** and select this folder: `C:\Users\dell\Desktop\Projects\26\TabSnooze`.
4. Pin **TabSnooze** to your toolbar or press `Alt+S` on any webpage.

## Run Tests
```bash
node --test tests/time.test.mjs
```
