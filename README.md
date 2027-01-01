<div align="center">

<img src="icons/icon128.png" alt="TabSnooze Logo" width="84" height="84" />

# TabSnooze

**Snooze browser tabs like Alerts — free up gigabytes of RAM, eliminate visual distraction, and organize your time with precision.**

[![Manifest V3](https://img.shields.io/badge/Manifest-V3-6366f1?style=flat-square)](manifest.json)
[![100% Local](https://img.shields.io/badge/Privacy-100%25_Local-10b981?style=flat-square)](PRIVACY.md)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue?style=flat-square)](LICENSE)
[![Bilingual](https://img.shields.io/badge/Languages-English_%26_%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9-8b5cf6?style=flat-square)](src/shared/i18n.js)

**[Official Landing Page](https://oaboelazm.github.io/TabSnooze/)** · **[User Guide](docs/GUIDE.md)** · **[Privacy Policy](PRIVACY.md)**

</div>

---

## Why TabSnooze?

Every knowledge worker hits the same browser trap:
- Keep **45+ tabs open** until favicons turn into tiny mystery icons, eat gigabytes of RAM, and fracture your attention.
- Stash links into **bookmarks** or static tab lists that instantly become a graveyard with no sense of time.
- Install existing tab snoozers only to hit **paywalls** for custom dates, recurring schedules, or telemetry.

**TabSnooze** fixes this cleanly in Manifest V3: **save RAM, cut distraction, and organize your day — 100% free, 100% local, zero accounts, and zero tracking.**

---

## Screenshots

<table>
  <tr>
    <td align="center"><strong>Quick Snooze Popup (<code>Alt+S</code>)</strong></td>
    <td align="center"><strong>Built-In Timeline &amp; Notes</strong></td>
    <td align="center"><strong>Customize Everything</strong></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/popup-snooze.png" alt="Popup Snooze" width="270" /></td>
    <td><img src="docs/screenshots/popup-timeline.png" alt="Popup Timeline" width="270" /></td>
    <td><img src="docs/screenshots/popup-settings.png" alt="Popup Settings" width="270" /></td>
  </tr>
  <tr>
    <td align="center"><strong>Light Mode &amp; Emerald Accent</strong></td>
    <td align="center"><strong>Cross-Tab Wake Alerts</strong></td>
    <td align="center"><strong>Full Arabic RTL Side Panel</strong></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/popup-light-emerald.png" alt="Light Mode Emerald" width="270" /></td>
    <td><img src="docs/screenshots/cross-tab-alerts.png" alt="Cross-Tab Wake Alerts" width="270" /></td>
    <td><img src="docs/screenshots/sidepanel-arabic-rtl.png" alt="Arabic RTL Side Panel" width="270" /></td>
  </tr>
</table>

---

## Key Features

### 1. All-in-One Fast Popup (`Snooze` · `Timeline` · `Settings`)
Everything lives right inside the compact toolbar popup (`Alt+S`) so you never need to leave your flow—plus an optional Chrome **Side Panel** pop-out whenever you want a wider workspace.

### 2. Instant Presets & Locale-Aware Calendar Picker
- **8 Tactile Presets (`1`–`8` keyboard shortcuts):** Quick Nap (`30m`), In 2 Hours, This Evening, Tomorrow AM, This Weekend, Next Week, In 1 Month, and Custom / Repeat.
- **Locale-Friendly Date & Time Formats:** Switch between `DD/MM/YYYY`, `MM/DD/YYYY`, `YYYY-MM-DD`, or `31 Dec 2026` and `12h` / `24h` clocks—applied consistently across presets, timeline cards, and the custom calendar picker.
- **Last-Tab Protection:** Snoozing the only remaining tab in a window automatically opens a fresh New Tab first so your Chrome window never closes unexpectedly.

### 3. Preview vs. Open & Clear (Never Lose a Reminder by Peeking)
- Click any card in the Timeline to expand its full **Note / Comment** and **URL(s)**.
- **Preview (`معاينة`):** Opens the tab purely to inspect it while keeping its scheduled wake time and reminder intact.
- **Open & Clear (`فتح وإزالة`):** Opens the tab and clears it from Upcoming into History.
- **Delete (`حذف`):** Removes the item without opening.

### 4. Persistent Cross-Tab Wake Alerts & Gentle Chime
When a snoozed tab's scheduled time arrives, compact frosted-glass alerts appear in your chosen screen corner (`Top Right`, `Top Left`, `Bottom Right`, or `Bottom Left`)—matching your **Dark / Light / System** theme and **Accent Color**, accompanied by a soft crystalline chime sound (toggleable in Settings):
- **Follows You Across Tabs:** Stays visible even when you switch tabs or open new pages until you dismiss or act on it (configurable to auto-hide after custom seconds).
- **Live Age Counter:** Updates cleanly from `now` → `2m ago` → `1h ago`.
- **One-Click Actions:** `Open Tab`, `Snooze +30m`, or `×` Dismiss (syncing across all open tabs instantly).
- **Smart OS Notifications:** Defaults to `Fallback only` so Windows/OS alerts appear only if you're on an internal `chrome://` page.

### 5. Native Chrome Tab Groups, Workspace Bundles & Custom Routines
- Snooze **This Tab**, a live **Chrome Tab Group** (preserving its exact title & color dot), **Selected Tabs**, or **All Tabs in Window**—with optional automatic Chrome Tab Group recreation on wake.
- Schedule **Daily**, **Custom Active Workdays** (multi-select any combination of weekdays: 4-day, 5-day `Mon–Fri`/`Sun–Thu`, 6-day `Sat–Thu`, etc.), **Weekly**, or **Custom Selected Days** per snooze with Pause/Resume.

### 6. Everything Customizable
- Rename, toggle visibility, or change the duration/time of every quick preset tile.
- Pick from **5 Accent Colors** (`Indigo`, `Blue`, `Emerald`, `Rose`, `Amber`) + `Dark / Light / System` themes.
- Customize what clicking a card title does (`Preview`, `Expand Note`, or `Open & Clear`), multi-select **Active Workdays**, custom `This Weekend` / `Next Week` target days, Chrome Tab Group restoration mode, wake corner, sound chime, auto-hide timer, and badge count.
- Full **English & العربية (RTL)** support inside Settings + local **JSON Export / Import** & **Reset Defaults**.

---

## Keyboard Shortcuts

| Shortcut | Action |
| --- | --- |
| `Alt+S` | Open TabSnooze quick popup |
| `1` – `8` *(inside Snooze tab)* | Trigger preset tile 1 through 8 |
| `Alt+Shift+S` | Instant snooze active tab (This Evening / Tomorrow AM) |
| `Alt+Shift+T` | Open TabSnooze Timeline in Chrome Side Panel |

> You can customize all shortcuts anytime in **Settings → Customize Shortcuts in Chrome** (or visit `chrome://extensions/shortcuts`).

---

## Official Stores & Browser Support

| Browser / Store | Status | Notes |
| --- | --- | --- |
| **Google Chrome (`Chrome Web Store`)** | Publishing v1.3.0 | MV3 Side Panel, Tab Groups, Alarms, Notifications, Scripting, Offscreen |
| **Microsoft Edge (`Edge Add-ons`)** | Store Package Ready | Works natively with Chromium MV3 & Side Panel |
| **Brave / Arc / Vivaldi** | Full Support | Install via Chrome Web Store or unpacked v1.3.0 |
| **Opera (`Opera Add-ons`)** | Compatible | Works natively on Chromium MV3 builds |
| **Mozilla Firefox (`Firefox Add-ons`)** | Planned | Needs minor adapter (`sidebar_action` instead of `sidePanel`) |

---

## Installation (Early Release / Developer Mode)

1. Download or clone this repository:
   ```bash
   git clone https://github.com/oaboelazm/TabSnooze.git
   ```
2. Open `chrome://extensions` in Chrome (or `edge://extensions` in Edge).
3. Enable **Developer mode** (top-right toggle).
4. Click **Load unpacked** and select the `TabSnooze` folder.
5. Pin **TabSnooze** to your browser toolbar or press `Alt+S` on any webpage.

---

## Development & Tests

```bash
# Run unit tests (Node 20+ native test runner)
node --test tests/time.test.mjs
```

---

## Documentation

- [User Guide (`docs/GUIDE.md`)](docs/GUIDE.md)
- [Privacy Policy (`PRIVACY.md`)](PRIVACY.md)
- [MIT License (`LICENSE`)](LICENSE)
