# TabSnooze — Smart Tab Reminder & Workspace (Chrome MV3)

Snooze browser tabs like emails with quick presets, recurring schedules, context notes, customizable date/time formats, and an unmistakable in-page side wake popup. **100% local, zero cloud, zero tracking.**

## Features
- **Quick Keyboard & Popup Snoozing (`Alt+S`, keys `1`–`8`):** Quick Nap, In 2 Hours, This Evening, Tomorrow AM, This Weekend, Next Week, In 1 Month, or Custom / Repeat.
- **Custom Date & Time Formats:** Choose `DD/MM/YYYY`, `MM/DD/YYYY`, `YYYY-MM-DD`, or `31 Dec 2026` plus `12h` / `24h` clock in Settings—applied across presets, timeline, and the custom calendar picker.
- **Preview vs. Open & Clear:** Clicking a card's title or **Preview** opens the tab to inspect without changing its snooze countdown; **Open & Clear** opens and completes/removes it; **Delete** removes without opening. Click any card to view its full note and URL(s).
- **Live Side Wake Popup + OS Notification:** When a snoozed tab wakes up, an interactive Shadow DOM card appears right in the corner of your active webpage (showing your note, **Open Tab**, and **Snooze +30m**) alongside Chrome notifications.
- **Workspace Bundles & Recurring Routines:** Snooze selected tabs or whole windows together; set Daily, Workdays (`Mon–Fri` or `Sun–Thu`), or Weekly routines.
- **Shortcuts:** `Alt+S` opens the quick popup, `Alt+Shift+S` instant-snoozes the current tab, and `Alt+Shift+T` opens the Timeline Side Panel (customizable anytime at `chrome://extensions/shortcuts`).

## Install Locally in Chrome
1. Open `chrome://extensions` in Google Chrome.
2. Enable **Developer mode** (top-right toggle).
3. Click **Load unpacked** and select `C:\Users\dell\Desktop\Projects\26\TabSnooze`.
4. Pin **TabSnooze** to your toolbar for 1-click access, or use `Alt+S`.

## Run Tests
```bash
node --test tests/time.test.mjs
```
