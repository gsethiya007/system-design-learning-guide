# System Design 2.0 — Learning Guide

An interactive study site for the 60-lecture *Systems Design 2.0* course (Jordan has no life, YouTube). It's built from the complete learning guide.

## Features
- **All 60 lectures in playlist order.** Each has core concepts, a step-by-step technical breakdown, trade-offs, "beyond the lecture" notes, key terms, Mermaid diagrams and a link to the video.
- **Progress tracking.** Each lecture can be marked To do, In progress or Done. The sidebar shows status dots, filters and search, and there is a progress bar and a daily streak.
- **Study timeline.**
  - Set a start date, a pace (lectures per study day) and your study weekdays, or pick a target date and let it fit the pace.
  - Every lecture gets a planned date.
  - The dashboard shows a planned-vs-actual chart, an ahead/behind badge, a projected finish date and the next lectures due.
- **Highlights and notes.**
  - Select any text to highlight it in 4 colours, attach a note, or ask Claude about it.
  - Each lecture has its own notes pane, which supports Markdown.
  - *My notebook* collects all your notes and highlights. You can export them to Markdown.
- **Ask Claude.**
  - A chat tutor in the side panel that sees the current lecture, your notes and your highlights.
  - Quick prompts: quiz me, explain simply, likely interview questions.
  - Any answer can be saved into your notes with one click.
- Dark and light themes, keyboard shortcuts (← → to move between lectures), and a mobile layout.

## Ask Claude setup
The tutor calls the Anthropic API directly from your browser with **your own API key**:
1. Create a key at https://console.anthropic.com/settings/keys. Setting a spending limit is a good idea.
2. Open the **Ask Claude** tab and paste the key.

The key is stored only in your browser's `localStorage` and is sent only to `api.anthropic.com`. It is never committed or exported. Don't save it on a shared computer.

## Your data
Progress, plan, highlights, notes and chats are stored in your browser's `localStorage`. Use **Dashboard → Export backup** to move them to another browser or device, then **Import backup** there.

## Running locally
```
python3 -m http.server 8000   # then open http://localhost:8000
```
The page needs to be served over HTTP; opening `index.html` directly from disk won't work. Libraries (marked, DOMPurify, Mermaid) are bundled in `vendor/`.

## Files
- `index.html`, `styles.css`, `app.js`: the app
- `content/guide.md`: the full learning guide. Edit it to change the content.
- `vendor/`: bundled libraries
