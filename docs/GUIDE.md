# TabSnooze User Guide

Welcome to **TabSnooze** — a local-first Chrome extension that lets you snooze browser tabs like Alerts so you save RAM, eliminate distraction, and stay on schedule.

---

## 1. Quick Snooze (`Snooze` Tab)
Open TabSnooze from your toolbar icon or by pressing **`Alt+S`**:
1. **Choose Scope** (when multiple tabs or Chrome Tab Groups are open):
   - **This Tab:** Snoozes only the active tab.
   - **Chrome Tab Group (`● Group Name`):** Snoozes the entire colored Chrome Tab Group together and automatically recreates its group title and color when it wakes up.
   - **Selected:** Snoozes highlighted tabs (`Ctrl+Click` / `Shift+Click` multiple tabs in Chrome).
   - **All in Window:** Saves the entire window as a named **Workspace Bundle**.
2. **Add a Context Note (Optional):** Write *why* you're coming back (e.g., *"Review auth flow changes"*). Your note stays attached in the Timeline and appears inside the wake-up alert.
3. **Pick a Time:** Click any preset tile (or press keys `1`–`8`), or click **Custom / Repeat** to pick any exact date, time, and recurrence (`Once`, `Every day`, `Every workday`, `Every week`, or multi-select **`Custom days`**).

---

## 2. Managing Your Timeline (`Timeline` Tab & Side Panel)
You can inspect and manage everything directly inside the **Popup → Timeline** tab or pop it out into the **Chrome Side Panel** (`Alt+Shift+T`):
- **Click any card** to expand your full Note and URL(s).
- **Preview (`معاينة`):** Opens the tab so you can glance at it **without deleting it or changing its scheduled wake time**.
- **Open & Clear (`فتح وإزالة`):** Opens the tab and moves it out of **Upcoming** into **History**.
- **`+1h`:** Pushes the wake time forward by 1 hour.
- **Edit:** Update the title, note, scheduled date/time, or recurrence.
- **Delete:** Removes the entry without opening.

---

## 3. Floating Cross-Tab Wake Alerts
When a snoozed tab reaches its wake time:
- A frosted-glass alert appears in your chosen corner of the browser and **stays visible across tabs** until you dismiss or act on it (or auto-hides if you choose `Auto-hide after timer`).
- A live timer (`now` → `2m ago` → `1h ago`) shows how long ago it woke up.
- Click **Open Tab** to jump straight to the reopened tab, **Snooze +30m** to push it back half an hour, or **`×`** to dismiss it across all open tabs.

---

## 4. Customizing Everything (`Settings` Tab)
Inside **Settings**:
- **Appearance & Formats:** Language (`English` / `العربية`), Theme (`System`, `Dark`, `Light`), 5 Accent Colors, Date format (`DD/MM/YYYY`, `MM/DD/YYYY`, `YYYY-MM-DD`, `31 Dec 2026`), and Clock format (`12h` / `24h`).
- **Customize Quick Presets:** Rename, change minutes/hours, or hide any of the 7 preset tiles.
- **Schedule & Card Behavior:** Multi-select **Active Workdays** (`Sun..Sat` pills or presets like `Mon–Fri`, `Sun–Thu`, `Sat–Thu`), set custom `"This Weekend"` / `"Next Week"` target days (`Auto` or any weekday), choose how **Chrome Tab Groups** reopen on wake, and configure card click / toolbar badge behavior.
- **Wake Popup & Notifications:** Choose corner position (`Top Right`, `Top Left`, `Bottom Right`, `Bottom Left`), persistent vs. auto-hide duration, gentle wake chime toggle, note visibility, Windows/OS fallback alerts, and click **Preview Wake Alert** to test live on any webpage.
- **Backup & Reset:** Export/Import all snoozed tabs & settings as a single local `.json` file, or reset defaults anytime.
