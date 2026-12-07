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

## V2 (`/v2/`)
A second version that lives alongside V1 and shares the same saved progress, notes and highlights in your browser. It focuses on the flow of learning:
- **Concept animations:** 29 step-by-step animations with play, pause and step controls, each placed right after the step it explains. They cover the hash index, B-tree split, LSM tree, isolation anomalies, 2PL deadlock, replication, quorums, partitioning, 2PC, consistent hashing, Raft, MapReduce, Kafka, caching, CDNs, load balancing, TCP/UDP and WebSockets.
- **Animated diagrams:** every diagram builds in the order data flows, then briefly shows the direction of flow (↻ Replay on each).
- **Guided mode:** reveals the technical breakdown one point at a time (Space or → to advance).
- **Reading aids:** points fade in as you scroll, and "Broken" and "Fix" points are marked in red and green.
- **Learning-flow aids:**
  - Module intros (goal, outcomes, why it comes here).
  - Bridge notes where the playlist order jumps.
  - "Builds on / Comes back in" links on every lecture, and linked lecture references.
- **Active recall:**
  - Flip cards at the end of each lecture, built from its trade-off table.
  - A review mode for each module.
- The ✦ button turns animations off. The site also respects the system's reduced-motion setting.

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
