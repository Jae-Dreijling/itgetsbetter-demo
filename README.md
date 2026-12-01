# ItGetsBetter: web demo

**A personal health and study app for Android, offline-first, with an optional game built in.**
This repository holds a public, browser-only demo of it, a few chosen source files, and how the app is built. The app itself is a private, personal project.

**[▶ Try the demo](https://jae-dreijling.github.io/itgetsbetter-demo/demo/)** (best at phone size)

React · TypeScript · Vite · Tailwind CSS · Dexie (IndexedDB) · Capacitor (Android) · Java · PWA · Vitest · Playwright · GitHub Actions

![The Plan screen in three visual styles](images/hero-three-styles.png)

## What the app is

A phone app for everyday health and study: habits, tasks, mood, sleep, meals, water, exercise, flashcards, notes, a calendar and more than 30 other tools. It's built for people who give up on health apps through stress and guilt, so it **never punishes a missed day** ("18 of the last 21 days", never "streak broken"), **every feature is optional**, and **all data stays on the phone**: no server, no accounts, no tracking.

On top sits an optional pixel-art game: a town to walk around, with characters who have their own daily routines. Logging real life earns progress in the game.

| | |
|---|---|
| **Platforms** | Android app (Capacitor) and installable web app (PWA) |
| **Size** | ~115,000 lines of TypeScript, plus native Android code in Java |
| **Quality** | ~1,700 unit tests, scripted device tests on a real phone, CI on every push |
| **Data** | IndexedDB on the device, 46 schema versions, encrypted backups |

## The demo

The demo is the real app, built for the web with a few differences:

- **Made-up data.** Four weeks of sample logs, counted back from today, so the graphs and history have something to show. Today is left for you to tick off.
- **Nothing leaves your browser.** It has its own database; outside requests are refused. *Reset demo* (in the Demo menu) starts over.
- **A smaller set of features.** Pages that need the phone (backups, notifications, the phone calendar) say "Available in the app".
- **A little town** in place of the game: walk around, say hello to the three neighbours as they go about their day, and Biscuit the cat tags along now and then. Change your look under 🎨.

![The demo's town](images/town.png)

It's one build of the same code: `npm run build:demo` switches on a demo mode (`IS_DEMO`), and Vite drops everything demo-only from the real app's build, and everything app-only from the demo's.

## How it's built

![Layered, offline-first architecture](images/architecture.png)

| Layer | Folder | What it does |
|---|---|---|
| Presentation | `features/`, `components/` | One folder per feature, shared UI building blocks, React Router |
| Data access | `hooks/` | Dexie's `useLiveQuery`: a screen re-renders when the data it reads changes |
| Business logic | `lib/` | Plain TypeScript with no UI: rules, scheduling, calculations, all unit-tested |
| Storage | `db.ts` | The Dexie schema over IndexedDB, with every migration |

**Data that never gets lost.** Every schema change is a new Dexie `version()` with an upgrade that carries the old data over. Backups are every table as JSON, encrypted with AES-GCM (256-bit) using a key derived from your password with PBKDF2 (100,000 iterations, random salt). Old backups get "row fix-ups" on restore, since restored rows skip Dexie's upgrades.

![Encrypted backup and restore](images/backup.png)

**Flashcards with spaced repetition.** FSRS scheduling per card side, a daily stack that puts the cards you're most likely to have forgotten first, levels from easy to hard, exam mode and Anki import (an `.apkg` is a zip with an SQLite database inside, read on the phone with sql.js).

**The game layer.** Grid maps with breadth-first-search pathfinding, a game clock with a 3 AM day boundary, characters with daily routines, story scenes as data checked by an automatic story checker, save slots with undo.

**Quality.** Type checking, ESLint and Vitest run on every push in GitHub Actions; work happens on a `Development` branch and merges to `main` only when it all passes. A Playwright-based runner drives the real app on an Android phone over `adb` to check things like where characters end up.

![Quality pipeline](images/pipeline.png)

## The source files here

A handful of files from the app, unchanged apart from a few names. They import other parts of the app, so they're here to read, not to build.

| File | What to look at |
|---|---|
| [`src/db.ts`](source/src/db.ts) | The whole schema history: 46 versions, each with the upgrade that carries data over |
| [`src/lib/data/backup.ts`](source/src/lib/data/backup.ts) | Encrypted backup and restore (Web Crypto: PBKDF2 + AES-GCM), row fix-ups for old backups |
| [`src/lib/data/saveSlots.ts`](source/src/lib/data/saveSlots.ts) | The game's save slots on top of the app's data |
| [`src/lib/cards/stack.ts`](source/src/lib/cards/stack.ts) | The flashcards' daily stack, with its tests in [`cards.test.ts`](source/src/lib/cards/cards.test.ts) |
| [`src/demo/town/townLife.ts`](source/src/demo/town/townLife.ts) | The demo town: BFS pathfinding, the neighbours' days, the cat; pure, so the tests run whole days ([`town.test.ts`](source/src/demo/town/town.test.ts)) |
| [`src/demo/town/figure.ts`](source/src/demo/town/figure.ts) | Dressing a plain pixel-art figure per look by repainting its pixels |
| [`src/lib/core/demo.ts`](source/src/lib/core/demo.ts) | The demo mode switch and what it leaves out |
| [`src/lib/core/date.ts`](source/src/lib/core/date.ts) | The "logical day": logging at 1 AM still counts for the evening before |
| [`src/lib/core/themes.ts`](source/src/lib/core/themes.ts) | Five visual styles, each light and dark, all colours as CSS variables |

## How it was made

I designed the app, its rules and every feature, wrote the plans and tested everything on my own phone, where I use it every day. Much of the code was written together with an AI coding assistant (Claude Code), working from a written rulebook and plan; I directed the design, reviewed the work and checked each step on the device. One feature at a time, from a prioritised backlog.

## Credits

Art in the demo: [Kenney](https://kenney.nl) (Tiny Town, Tiny Farm and more, CC0), Sprout Lands by [Cup Nooble](https://cupnooble.itch.io), character template by [Eris Esra](https://erisesra.itch.io/character-templates-pack), Pet Cats Pack (CC0). Fonts: Nunito, Fredoka, Lora, Caveat and Pixelify Sans (SIL Open Font License, through Fontsource).

## Licence

All rights reserved: you're welcome to read the code and try the demo, but not to reuse them. See [LICENSE](LICENSE). The art belongs to its makers, under their own licences.
