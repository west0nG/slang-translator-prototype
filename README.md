# footnote

An interactive classroom prototype for reading English slang in a simulated Twitter thread. When a supported phrase scrolls into view, a desktop pop-up or simulated mobile Dynamic Island shows its meaning in plain English.

In mobile preview, tap the meaning or pull down to open its context. Swipe up or sideways to tuck the translation back into the island. The island also tucks away as you scroll down the thread.

The first visit opens a short walkthrough. The question mark in the toolbar replays it. Tap the paperclip to save a phrase with its source post. The language book lets you search, filter by tone, and review saved phrases with flashcards.

Open `public/index.html` in a browser, or run `python3 -m http.server 8000 --directory public` from the repository root. Saved phrases and learning progress are stored in the current browser.

Vercel serves the static files in `public/` and deploys updates from `main`.
