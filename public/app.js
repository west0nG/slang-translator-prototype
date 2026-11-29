"use strict";

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const icon = name => '<svg viewBox="0 0 24 24" aria-hidden="true">' + (iconPaths[name] || "") + "</svg>";
const mark = '<span class="footnote-mark" aria-hidden="true"><span>f</span><sup>1</sup></span>';
const escapeHTML = value => String(value).replace(/[&<>"']/g, char => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));

function iconButton(action, label, name, extraClass = "") {
  return `<button class="icon-button ${extraClass}" data-action="${action}" aria-label="${label}" title="${label}">${icon(name)}</button>`;
}

const dictionary = {
  cooked: {
    phrase: "I’m cooked", en: "I’m in serious trouble.", tone: "downbeat", label: "Bad news", note: 1,
    context: "Alex is joking that he’s in trouble because the exam is tomorrow and he has barely started studying.",
    example: "I left my charger at home before a nine-hour flight. I’m cooked.",
    pattern: /\bI[’']m cooked\b/gi
  },
  lockin: {
    phrase: "lock in", en: "Focus and give it your full attention.", tone: "neutral", label: "Focus", note: 2,
    context: "Jules is putting their phone away to study without distractions.",
    example: "Phone on silent. Time to lock in.",
    pattern: /\block in\b/gi
  },
  nocap: {
    phrase: "no cap", en: "I’m being completely honest.", tone: "neutral", label: "Sincere", note: 3,
    context: "Sam is emphasizing how much the practice questions really helped.",
    example: "That was the best coffee I’ve had all year, no cap.",
    pattern: /\bno cap\b/gi
  },
  goated: {
    phrase: "goated", en: "So good it ranks among the best.", tone: "upbeat", label: "Compliment", note: 4,
    context: "Nia is giving high praise to the person who shared the study guide.",
    example: "This playlist is goated. I’ve listened to it all week.",
    pattern: /\bgoated\b/gi
  },
  clutch: {
    phrase: "came in clutch", en: "Helped right when it mattered most.", tone: "upbeat", label: "Helpful", note: 5,
    context: "The deadline extension gave Maya extra time when she needed it.",
    example: "Your spare charger came in clutch during the presentation.",
    pattern: /\bcame in clutch\b/gi
  },
  bet: {
    phrase: "bet", en: "Sounds good. I’m in.", tone: "upbeat", label: "Agreement", note: 6,
    context: "Jules is agreeing to get coffee and confirming where to meet.",
    example: "Pizza after class? Bet.",
    pattern: /\bbet\b/gi
  },
  touchgrass: {
    phrase: "touch grass", en: "Take a break from being online.", tone: "downbeat", label: "A dig", note: 7,
    context: "Jules is teasing the group for spending too much time arguing online.",
    example: "You’ve been arguing with strangers all afternoon. Go touch grass.",
    pattern: /\btouch grass\b/gi
  }
};
const toneFilters = {all: "All", upbeat: "Upbeat", downbeat: "Downbeat", neutral: "Neutral"};
const markerStyles = {
  gold: "Gold marker",
  pencil: "Pencil underline",
  none: "Nothing"
};
const replies = [
  {id:"alex", name:"Alex Park", handle:"alexafterhours", time:"14m", avatar:"alex", text:"the exam is tomorrow and i just opened the slides. I’m cooked 😭", suggestion:"lol you’ll survive. lock in tonight", counts:[8,14,246]},
  {id:"jules", name:"Jules", handle:"julestudies", time:"12m", avatar:"jules", text:"phone is going in a drawer. time to lock in", suggestion:"same, let’s check in after an hour", counts:[3,7,128]},
  {id:"sam", name:"Sam Rivera", handle:"samscribbles", time:"10m", avatar:"sam", text:"those practice questions saved me last semester, no cap", suggestion:"okay, adding those to my study list", counts:[2,5,94]},
  {id:"nia", name:"Nia Brooks", handle:"notesbynia", time:"8m", avatar:"nia", text:"whoever put the study guide in the group chat is goated 🫶", suggestion:"whoever made this guide is goated fr", counts:[4,8,117]},
  {id:"maya", name:"Maya Chen", handle:"mayacreates", time:"5m", avatar:"maya", text:"update: the professor moved the deadline. that extra day came in clutch", suggestion:"seriously, that extra day saved me", counts:[6,12,182]},
  {id:"sam2", name:"Sam Rivera", handle:"samscribbles", time:"3m", avatar:"sam", text:"coffee after we all survive this?", counts:[1,0,26]},
  {id:"jules2", name:"Jules", handle:"julestudies", time:"2m", avatar:"jules", text:"bet. same spot as last week ☕", suggestion:"perfect, see you there ☕", counts:[0,1,18]}
];
const originalTweet = "finals week setup. 4 assignments, 2 exams, and one very questionable sleep schedule 🫠";
const storageKey = "slangpop.language-book.v1";
const onboardingKey = "slangpop.onboarding-complete.v1";
const markerStyleKey = "footnote.marker-style.v1";
function readStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch { return fallback; }
}
function writeStorage(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* Storage is optional in a prototype session. */ }
}

function readBook() {
  const source = readStorage(storageKey, {});
  return Object.fromEntries(Object.entries(source || {}).filter(([key, entry]) => Object.hasOwn(dictionary, key) && entry && typeof entry === "object"));
}
let book = readBook();
let enabled = readStorage("slangpop.detection.v1", true) !== false;
const savedMarkerStyle = readStorage(markerStyleKey, "gold");
let markerStyle = Object.hasOwn(markerStyles, savedMarkerStyle) ? savedMarkerStyle : "gold";
let phrasePress = null;
let view = "twitter";
let threadMode = "thread";
let deviceChoice = "desktop";
let activeTerm = "";
let selectedAnchor = null;
let popupDetailed = false;
let islandState = "summary";
let islandScrollOrigin = 0;
let autoOpenAfter = 0;
let userReplies = [];
let userTweets = [];
let seen = new Set();
let observer = null;
let detectionTimer;
let toastTimer;
let searchTerm = "";
let filter = "all";
let practice = null;
let detailWord = "";
let bookScrollTop = 0;
let onboardingStep = 0;
let replyTarget = "";
const socialState = new Map();
const smallScreen = window.matchMedia("(max-width: 700px)");
const isMobile = () => smallScreen.matches || deviceChoice === "mobile";
const threadScroller = $("#thread-scroller");
const islandMotion = new IslandMotion($("#island"), {
  collapse: side => setIslandState("peek", side),
  expand: () => setIslandState("detail")
});
const desktopNoteMotion = new DesktopNoteMotion($("#translator"), setPopupPosition);

function renderIcons(root = document) {
  $$("[data-icon]", root).forEach(node => { node.innerHTML = icon(node.dataset.icon); });
}
function notify(message, clippedWord = "") {
  const toast = $("#toast");
  const clipped = Boolean(clippedWord);
  (clipped && isMobile() ? $("#device") : document.body).append(toast);
  toast.classList.toggle("clip-ticket", clipped);
  toast.classList.toggle("phone-ticket", clipped && isMobile());
  toast.innerHTML = icon(clipped ? "paperclip" : "check") +
    `<span role="status">${escapeHTML(message)}</span>` +
    (clipped ? `<button class="primary-button" data-action="open-clipped-word" data-clipped-word="${clippedWord}">Open book</button>` : "");
  toast.hidden = false;
  enterFootnotePanel(toast, 20, 260);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    const leave = toast.animate(
      reduceMotion.matches ? [{opacity: 1}, {opacity: 0}] : [{opacity: 1}, {opacity: 0, translate: "0 9px"}],
      {duration: 150, easing: "ease-in"}
    );
    leave.onfinish = () => { toast.hidden = true; };
  }, clipped ? 4000 : 1800);
}
function footnoteNumber(word) {
  return `<sup class="note-number" aria-hidden="true">${word.note}</sup>`;
}
function clipButton(action, label, saved = false) {
  return `<button class="clip-button" data-action="${action}" aria-label="${label}" title="${label}" aria-pressed="${saved}">
    ${icon("paperclip")}
  </button>`;
}
function highlightText(text) {
  const matches = [];
  for (const [id, word] of Object.entries(dictionary)) {
    for (const match of text.matchAll(word.pattern)) matches.push({id, start:match.index, text:match[0]});
  }
  matches.sort((a, b) => a.start - b.start);
  let cursor = 0;
  let output = "";
  for (const match of matches) {
    if (match.start < cursor) continue;
    output += escapeHTML(text.slice(cursor, match.start));
    output += `<button class="slang" data-term="${match.id}" aria-label="Translate ${escapeHTML(match.text)}">${escapeHTML(match.text)}${footnoteNumber(dictionary[match.id])}</button>`;
    cursor = match.start + match.text.length;
  }
  return output + escapeHTML(text.slice(cursor));
}
function picture(name, size = "") {
  return `<img class="avatar ${size}" src="assets/${name}.jpg" alt="">`;
}
function badge() { return '<span class="verified" aria-label="Verified">' + icon("verified") + "</span>"; }
function socialButton(post, action, label, glyph, count) {
  const selected = socialState.get(post + ":" + action) || false;
  const stateClass = selected ? ({like:"liked",repost:"reposted",bookmark:"saved-tweet"}[action] || "") : "";
  const total = typeof count === "number" ? count + (selected ? 1 : 0) : null;
  const number = total === null ? "" : total >= 1000 ? (total/1000).toFixed(1) + "K" : total;
  const toggle = ["like","repost","bookmark"].includes(action) ? ` aria-pressed="${selected}"` : "";
  return `<button class="social-action ${stateClass}" data-post="${post}" data-social="${action}" aria-label="${label}" title="${label}"${toggle}>${icon(glyph)}<span>${number}</span></button>`;
}
function socialBar(post, counts, isMain = false) {
  return '<div class="tweet-actions">' + socialButton(post,"reply","Reply","reply",counts[0]) + socialButton(post,"repost","Retweet","repost",counts[1]) + socialButton(post,"like","Like","heart",counts[2]) + (isMain ? socialButton(post,"bookmark","Bookmark tweet","bookmark") : "") + socialButton(post,"share","Share tweet","share") + "</div>";
}
function replyHtml(post) {
  return `<article class="reply" id="post-${post.id}">${picture(post.avatar)}<div class="reply-body"><div class="reply-heading"><strong>${escapeHTML(post.name)}</strong>${post.id==="maya"?badge():""}<span class="handle">@${escapeHTML(post.handle)}</span><span class="handle">· ${post.time}</span><button class="icon-button more-button" data-menu="${post.id}" aria-label="Tweet options">${icon("more")}</button></div><p class="reply-copy">${highlightText(post.text)}</p>${socialBar(post.id, post.counts)}</div></article>`;
}
function primaryTweet(preview = false) {
  const heading = `<div class="tweet-author">${picture("maya")}<div class="author-names"><strong>Maya Chen ${badge()}</strong><span>@mayacreates</span></div><button class="icon-button more-button" data-menu="main" aria-label="Tweet options">${icon("more")}</button></div>`;
  return `<article class="tweet ${preview?"feed-preview":""}" id="post-main">${heading}<p class="tweet-copy">${originalTweet}</p><img class="tweet-media" src="assets/study-desk.webp" alt="A laptop, handwritten notes and coffee on a student's desk at night" tabindex="0" role="button" aria-label="Enlarge study desk photo"><div class="tweet-meta">10:42 PM <span>·</span> May 5, 2026 <span>·</span> <b>24.8K</b> Views</div>${preview?'<button class="feed-open" data-action="thread">Show this thread</button>':socialBar("main",[38+userReplies.length,126,1800],true)}</article>`;
}
function composer() {
  return `<form class="reply-compose" id="reply-form">${picture("weston")}<input id="reply-input" aria-label="Write a reply" placeholder="Tweet your reply" maxlength="280" autocomplete="off"><button class="reply-send" id="reply-send" disabled>Reply</button></form>`;
}
function renderThread(mode = "thread", query = "") {
  threadMode = mode;
  clearDetection();
  const timeline = $("#timeline");
  $("#thread-title").textContent = mode === "thread" ? "Thread" : mode === "feed" ? "Home" : mode === "bookmarks" ? "Bookmarks" : "Search";
  $("#replay-button").hidden = mode !== "thread";
  if (mode === "thread") {
    timeline.innerHTML = primaryTweet() + '<div class="replies-list">' + [...userReplies, ...replies].map(replyHtml).join("") + '</div>' + composer();
  } else if (mode === "bookmarks") {
    timeline.innerHTML = socialState.get("main:bookmark") ? primaryTweet(true) : '<div class="empty-search">' + icon("bookmark") + '<span>No bookmarked tweets yet</span></div>';
  } else if (mode === "feed") {
    timeline.innerHTML = '<div class="feed-heading">For you</div>' + userTweets.map(replyHtml).join("") + primaryTweet(true);
  } else {
    const q = query.trim().toLowerCase();
    const rootMatch = [originalTweet, "maya chen mayacreates study twitter coffee finals"].join(" ").toLowerCase().includes(q);
    const rows = [...userTweets, ...userReplies, ...replies].filter(row => (row.text + " " + row.handle + " " + row.name).toLowerCase().includes(q));
    timeline.innerHTML = '<div class="feed-heading">' + (query ? "“" + escapeHTML(query) + "”" : "Explore") + "</div>" + (rootMatch ? primaryTweet(true) : "") + rows.map(replyHtml).join("") + (!rows.length && !rootMatch ? '<div class="empty-search"><h2>No results</h2></div>' : "");
  }
  $("#thread-scroller").scrollTop = 0;
  scheduleDetection();
}
function clearDetection() {
  if (observer) observer.disconnect();
  clearTimeout(detectionTimer);
  cancelPhrasePress();
  seen = new Set();
  activeTerm = "";
  selectedAnchor = null;
  autoOpenAfter = 0;
  $$(".slang").forEach(node => node.classList.remove("selected-slang","detected"));
  renderTranslation();
}
function canDetect() {
  return enabled && markerStyle !== "none" && view === "twitter" && !$("#onboarding").open;
}
function scheduleDetection() {
  clearTimeout(detectionTimer);
  if (!canDetect()) return;
  detectionTimer = setTimeout(observeWords, 550);
}
function observeWords() {
  if (observer) observer.disconnect();
  if (!canDetect()) return;
  observer = new IntersectionObserver(entries => {
    if (!canDetect()) return;
    entries.forEach(entry => {
      if (entry.isIntersecting) entry.target.classList.add("detected");
    });
    const mobile = isMobile();
    if ($("#modal").open || performance.now() < autoOpenAfter) return;
    if (activeTerm && (!mobile || islandState !== "peek")) return;
    const bounds = threadScroller.getBoundingClientRect();
    const inView = node => {
      const rect = node.getBoundingClientRect();
      return rect.top >= bounds.top + 48 && rect.bottom <= bounds.bottom + 1;
    };
    if (selectedAnchor && activeTerm && inView(selectedAnchor)) return;
    const target = $$(".slang.detected", $("#timeline")).find(node => !seen.has(node) && inView(node));
    if (target) showTranslation(target);
  }, {root:$("#thread-scroller"),threshold:.86,rootMargin:"-50px 0px 0px 0px"});
  $$(".slang", $("#timeline")).forEach(node => observer.observe(node));
}
function showTranslation(anchor) {
  seen.add(anchor);
  activeTerm = anchor.dataset.term;
  selectedAnchor = anchor;
  popupDetailed = false;
  islandState = "summary";
  islandScrollOrigin = threadScroller.scrollTop;
  $$(".slang.selected-slang").forEach(node => node.classList.remove("selected-slang"));
  anchor.classList.add("detected","selected-slang");
  renderTranslation();
}
function setPopupPosition() {
  const popup = $("#translator");
  if (popup.hidden || !selectedAnchor || isMobile()) return;
  if (window.innerWidth <= 1000) {
    popup.style.removeProperty("top");
    return;
  }
  const bounds = $("#device").getBoundingClientRect();
  const anchor = selectedAnchor.getBoundingClientRect();
  const preferred = anchor.top - bounds.top - 85;
  const sheetHeight = $(".translation-sheet", popup).offsetHeight;
  popup.style.top = Math.max(16, Math.min(preferred, bounds.height - sheetHeight - 22)) + "px";
}
function renderTranslation(side = 0) {
  const popup = $("#translator");
  const word = dictionary[activeTerm];
  const mobile = isMobile();
  const translating = Boolean(word) && view === "twitter";
  if (!translating || !mobile) {
    islandMotion.render("idle", "", "", {immediate: !mobile || view !== "twitter"});
  }
  if (!translating || mobile) desktopNoteMotion.hide(mobile || view !== "twitter");
  if (!translating) return;
  const saved = Object.hasOwn(book, activeTerm);
  const saveLabel = saved ? "Remove from language book" : "Save to language book";
  if (mobile) {
    const html = islandState === "peek"
      ? `<button class="island-peek" data-action="expand" aria-label="Expand translation">${mark}<strong>${word.phrase}${footnoteNumber(word)}</strong>${icon("chevron")}</button>`
      : islandPanel(word, saveLabel, saved);
    islandMotion.render(islandState, activeTerm, html, {side});
    return;
  }
  popup.dataset.tone = word.tone;
  desktopNoteMotion.show(activeTerm, `
    <header class="translation-heading">
      <span class="translation-brand">${mark} footnote</span>
      ${iconButton("close-popup", "Close translation", "x")}
    </header>
    <div class="translation-main">
      <button class="translation-more" data-action="popup-more" aria-expanded="${popupDetailed}" aria-label="${popupDetailed ? "Hide context" : "Show context"}">
        <span class="translation-phrase">${word.phrase}${footnoteNumber(word)}</span>
        <span class="translation-en">${word.en}</span>
        <span class="translation-more-cue">${icon("chevron")}</span>
      </button>
      ${clipButton("save", saveLabel, saved)}
    </div>
    ${popupDetailed ? `<div class="translation-context">${translationContext(word)}</div>` : ""}
    <footer class="translation-footer">
      ${toneStamp(word)}
      ${iconButton("book", "Open language book", "book", "book-link")}
    </footer>`, popupDetailed);
}
function translationContext(word) {
  const post = activePost();
  const context = replies.includes(post) ? word.context : post?.text;
  return (context ? `<p>${escapeHTML(context)}</p>` : "") +
    `<p><strong>Example</strong> ${escapeHTML(word.example)}</p>` +
    (post?.suggestion ? `<p class="suggested-reply"><strong>Try:</strong> “${escapeHTML(post.suggestion)}”</p>` : "");
}
function islandPanel(word, saveLabel, saved) {
  const detailed = islandState === "detail";
  return `<div class="island-panel">
    <header class="island-heading">
      <span class="island-brand">${mark} footnote</span>
      ${iconButton("collapse", "Collapse translation", "chevron")}
    </header>
    <div class="island-main">
      <button class="island-more" data-action="island-more" aria-expanded="${detailed}" aria-label="${detailed ? "Hide context" : "Show context"}">
        <span class="island-phrase">${word.phrase}${footnoteNumber(word)}</span>
        <span class="island-meaning">${word.en}</span>
        <span class="island-more-cue">${icon("chevron")}</span>
      </button>
      ${clipButton("save", saveLabel, saved)}
    </div>
    ${detailed ? `<div class="island-details">${translationContext(word)}</div>` : ""}
    <footer class="island-footer">
      ${toneStamp(word)}
      ${iconButton("book", "Open language book", "book", "book-link")}
    </footer>
  </div>`;
}
function setIslandState(state, side = 0) {
  if (!activeTerm || view !== "twitter" || state === islandState) return;
  islandState = state;
  islandScrollOrigin = threadScroller.scrollTop;
  if (state === "peek") autoOpenAfter = performance.now() + 320;
  renderTranslation(side);
}
function handleThreadScroll() {
  if (view !== "twitter") return;
  const now = performance.now();
  if (now < autoOpenAfter) autoOpenAfter = now + 320;
  if (!activeTerm) return;
  if (isMobile()) {
    if (islandState !== "peek" && Math.abs(threadScroller.scrollTop - islandScrollOrigin) >= 120) {
      setIslandState("peek");
    }
    return;
  }
  const anchor = selectedAnchor.getBoundingClientRect();
  const viewport = threadScroller.getBoundingClientRect();
  const headerBottom = $(".thread-heading", threadScroller).getBoundingClientRect().bottom;
  if (anchor.bottom <= headerBottom || anchor.top >= viewport.bottom) {
    closeTranslation(false);
  } else {
    setPopupPosition();
  }
}
function updateBookDot() { $(".book-dot").hidden = !Object.keys(book).length; }
function toggleSaved(id, post, announce = true) {
  if (!Object.hasOwn(dictionary,id)) return;
  const saved = Object.hasOwn(book, id);
  if (saved) delete book[id];
  else {
    const source = post && {id: post.id, name: post.name, handle: post.handle, text: post.text};
    book[id] = {savedAt: Date.now(), learned: false, source};
  }
  writeStorage(storageKey, book);
  updateBookDot();
  renderTranslation();
  if (view === "book") renderBook();
  if (announce) notify(saved ? "Removed from language book" : "Clipped to your language book", saved ? "" : id);
  return !saved;
}
function activePost() {
  const id = selectedAnchor?.closest("article")?.id.slice("post-".length);
  return [...replies, ...userReplies, ...userTweets].find(post => post.id === id);
}
function applyDevice() {
  $("#stage").classList.toggle("mobile-mode",isMobile());
  $$("[data-device]").forEach(button => {
    const selected = button.dataset.device === (isMobile() ? "mobile" : "desktop");
    button.classList.toggle("selected",selected);
    button.setAttribute("aria-pressed",String(selected));
  });
  islandScrollOrigin = threadScroller.scrollTop;
  renderTranslation();
  if (view === "twitter") scheduleDetection();
}
function applyPower() {
  const button = $("#power-button");
  const manual = markerStyle === "none";
  const detecting = enabled && !manual;
  button.disabled = manual;
  button.setAttribute("aria-pressed", String(detecting));
  button.setAttribute("aria-label", manual ? "Automatic detection is paused in Nothing mode" :
    detecting ? "Pause automatic detection" : "Resume automatic detection");
  button.title = button.getAttribute("aria-label");
  const setting = $('[data-action="toggle-detection"]');
  if (setting) {
    setting.disabled = manual;
    setting.setAttribute("aria-pressed", String(detecting));
    $(".setting-state", setting).textContent = detecting ? "On" : "Off";
  }
}
function applyMarkerStyle(style) {
  if (!Object.hasOwn(markerStyles, style)) return;
  markerStyle = style;
  document.documentElement.dataset.markerStyle = style;
  applyPower();
  clearDetection();
  scheduleDetection();
}
function cancelPhrasePress(event) {
  if (!phrasePress || (event?.pointerId != null && event.pointerId !== phrasePress.id)) return;
  clearTimeout(phrasePress.timer);
  phrasePress = null;
}
function startPhrasePress(event) {
  if (markerStyle !== "none" || view !== "twitter" || !event.isPrimary || event.button !== 0) return;
  const anchor = event.target.closest(".slang");
  if (!anchor) return;
  cancelPhrasePress();
  phrasePress = {
    id: event.pointerId,
    x: event.clientX,
    y: event.clientY,
    timer: setTimeout(() => {
      phrasePress = null;
      if (anchor.isConnected && view === "twitter" && markerStyle === "none") showTranslation(anchor);
    }, 450)
  };
}
function toggleDetection() {
  enabled = !enabled;
  writeStorage("slangpop.detection.v1", enabled);
  applyPower();
  clearDetection();
  scheduleDetection();
}
function switchView(next, updateHash = true) {
  cancelPhrasePress();
  const previous = view;
  view = next;
  const reading = next === "twitter";
  $("#twitter-view").hidden = next !== "twitter";
  $("#book-view").hidden = reading;
  $("#twitter-button").classList.toggle("selected", reading);
  $("#book-button").classList.toggle("selected", !reading);
  $("#twitter-button").setAttribute("aria-pressed", String(reading));
  $("#book-button").setAttribute("aria-pressed", String(!reading));
  if (next !== "book") {
    practice = null;
    detailWord = "";
  }
  if (updateHash && location.hash !== "#" + next) location.hash = next;
  if (!reading) {
    $("#toast").hidden = true;
    observer?.disconnect();
    clearTimeout(detectionTimer);
    if (next === "settings") renderSettings();
    else renderBook();
    $("#book-view").scrollTop = 0;
    if (previous === "twitter" && next === "book") enterFootnotePanel($("#book-view"), 34, 300);
  } else {
    islandScrollOrigin = threadScroller.scrollTop;
    scheduleDetection();
  }
  renderTranslation();
}
function bookEntries() {
  return Object.keys(book).sort((a, b) => book[b].savedAt - book[a].savedAt);
}
function visibleBookEntries() {
  const query = searchTerm.trim().toLowerCase();
  return bookEntries().filter(id => {
    const word = dictionary[id];
    const source = book[id].source;
    const searchable = [word.phrase, word.en, word.label, source?.text, source?.handle];
    return (filter === "all" || word.tone === filter) &&
      searchable.some(value => value?.toLowerCase().includes(query));
  });
}
function toneStamp(word) {
  return `<span class="tone-stamp" data-tone="${word.tone}">${word.label}</span>`;
}
function bookDate(value) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "";
  const now = new Date();
  const yesterday = new Date();
  yesterday.setDate(now.getDate() - 1);
  const label = date.toDateString() === now.toDateString() ? "Today" :
    date.toDateString() === yesterday.toDateString() ? "Yesterday" :
    date.toLocaleDateString("en-US", {month: "short", day: "numeric", ...(date.getFullYear() !== now.getFullYear() && {year: "numeric"})});
  return `<time datetime="${date.toISOString()}">${label}</time>`;
}
function sourceLine(entry) {
  const handle = entry.source?.handle ? `@${escapeHTML(entry.source.handle)}` : "";
  return [handle, bookDate(entry.savedAt)].filter(Boolean).join(" · ");
}
function bookNavigation(active) {
  return `<nav class="notebook-nav" aria-label="Notebook">
    <button data-view="book" aria-current="${active === "book" ? "page" : "false"}"><span>Language book</span></button>
    <button data-view="settings" aria-current="${active === "settings" ? "page" : "false"}"><span>Settings</span></button>
  </nav>`;
}
function renderSettings() {
  const detecting = enabled && markerStyle !== "none";
  $("#book-view").innerHTML = `
    <div class="notebook-shell notebook-settings">
      <header class="notebook-header"><h1>Settings</h1></header>
      <div class="settings-list">
        <button class="settings-row" data-action="toggle-detection" aria-pressed="${detecting}" ${markerStyle === "none" ? "disabled" : ""}>
          <span>Automatic detection</span><span class="setting-state" aria-hidden="true">${detecting ? "On" : "Off"}</span>
        </button>
        <fieldset class="marker-settings">
          <legend>How slang is marked</legend>
          ${Object.entries(markerStyles).map(([style, label]) => `
            <label class="marker-option">
              <input type="radio" name="marker-style" value="${style}" ${style === markerStyle ? "checked" : ""}>
              <span>
                <span class="marker-option-label" data-preview="${style}">${label}</span>
                ${style === "none" ? '<small>Press and hold a phrase to look it up.</small>' : ""}
              </span>
            </label>`).join("")}
        </fieldset>
        <button class="settings-row" data-action="onboarding">
          <span>Replay onboarding</span>${icon("arrowRight")}
        </button>
      </div>
      ${bookNavigation("settings")}
    </div>`;
}
function renderBook() {
  if (practice) { renderPractice(); return; }
  if (detailWord && book[detailWord]) { renderWordDetail(); return; }
  detailWord = "";
  const counts = {all: 0, upbeat: 0, downbeat: 0, neutral: 0};
  for (const id of bookEntries()) {
    counts[dictionary[id].tone]++;
    counts.all++;
  }
  const tabs = Object.entries(toneFilters).map(([tone, label]) => `
    <button class="notebook-tab" data-filter="${tone}" data-tone="${tone}" aria-pressed="${tone === filter}">
      ${label}<span class="notebook-tab-count">${counts[tone]}</span>
    </button>`).join("");
  $("#book-view").innerHTML = `
    <div class="notebook-shell">
      <header class="notebook-header">
        <div>
          <h1 tabindex="-1">Language book</h1>
          <p class="notebook-count">${counts.all} saved ${counts.all === 1 ? "phrase" : "phrases"}</p>
        </div>
        ${iconButton("practice", "Practice flashcards", "cards", "notebook-practice")}
      </header>
      <label class="notebook-search">
        ${icon("search")}
        <input id="book-search" type="search" placeholder="Look something up…" aria-label="Search saved phrases" value="${escapeHTML(searchTerm)}">
      </label>
      <div class="notebook-tabs" role="group" aria-label="Filter by tone">${tabs}</div>
      <div id="book-entries" class="notebook-page"></div>
      ${bookNavigation("book")}
    </div>`;
  renderBookEntries();
}
function renderBookEntries() {
  const page = $("#book-entries");
  const entries = visibleBookEntries();
  $(".notebook-practice").disabled = entries.length === 0;
  if (entries.length === 0) {
    const hasSaved = Object.keys(book).length > 0;
    const text = hasSaved ? "No matching phrases" : "No saved phrases yet";
    page.innerHTML = `<div class="notebook-empty">
      ${icon(hasSaved ? "search" : "paperclip")}
      <p role="status">${text}</p>
      ${hasSaved ? "" : '<button class="primary-button" data-action="thread">Back to reading</button>'}
    </div>`;
    return;
  }
  const weekStart = new Date();
  weekStart.setHours(0, 0, 0, 0);
  weekStart.setDate(weekStart.getDate() - ((weekStart.getDay() + 6) % 7));
  const groups = {recent: [], earlier: []};
  for (const id of entries) {
    groups[book[id].savedAt >= weekStart.getTime() ? "recent" : "earlier"].push(id);
  }
  page.innerHTML = [["This week", groups.recent], ["Earlier", groups.earlier]]
    .filter(([, ids]) => ids.length)
    .map(([label, ids]) => `<section class="notebook-group">
      <h2>${label}</h2>
      <ul>${ids.map(id => `<li><button class="notebook-row" data-word="${id}">
        <span class="notebook-index-number" aria-hidden="true">${String(dictionary[id].note).padStart(2, "0")}</span>
        ${notebookEntry(dictionary[id], book[id])}
      </button></li>`).join("")}</ul>
    </section>`).join("");
}
function notebookEntry(word, entry) {
  const source = sourceLine(entry);
  return `<span class="notebook-entry">
    <span class="notebook-entry-heading">
      <span class="notebook-phrase">${word.phrase}</span>
      ${toneStamp(word)}
    </span>
    <span class="notebook-meaning">${word.en}</span>
    ${entry.source?.text || source ? `<span class="notebook-excerpt">
      ${entry.source?.text ? `“${escapeHTML(entry.source.text)}”` : ""}
      ${source ? `<span class="notebook-source">${source}</span>` : ""}
    </span>` : ""}
  </span>`;
}
function openWordDetail(id) {
  if (!book[id]) return;
  detailWord = id;
  bookScrollTop = $("#book-view").scrollTop;
  renderWordDetail();
  $("#book-view").scrollTop = 0;
  $("#word-detail-title").focus({preventScroll: true});
}
function renderWordDetail() {
  const word = dictionary[detailWord];
  const entry = book[detailWord];
  const source = entry.source;
  const original = replies.find(post => post.id === source?.id && post.text === source?.text);
  $("#book-view").innerHTML = `
    <div class="notebook-shell notebook-detail">
      <header class="notebook-detail-nav">
        <button class="notebook-back" data-action="back-to-book">${icon("arrowLeft")} Language book</button>
        <div class="notebook-detail-actions">
          <button class="notebook-copy" data-action="copy-meaning">${icon("copy")} <span>Copy meaning</span></button>
          ${iconButton("delete-word", "Remove from language book", "trash", "notebook-delete")}
        </div>
      </header>
      <article class="notebook-index">
        ${toneStamp(word)}
        <h1 id="word-detail-title" tabindex="-1">${word.phrase}${footnoteNumber(word)}</h1>
        <p class="notebook-definition">${word.en}</p>
        ${source?.text ? `<div class="notebook-context">
          <h2>Where you saw it</h2>
          <blockquote class="notebook-post">
            <p>“${escapeHTML(source.text)}”</p>
            <footer>${sourceLine(entry)}</footer>
          </blockquote>
          ${original ? `<p class="notebook-context-note">${word.context}</p>` : ""}
        </div>` : ""}
        <div class="notebook-context">
          <h2>Another example</h2>
          <p>${word.example}</p>
        </div>
        ${original?.suggestion ? `<div class="notebook-context">
          <h2>To say it back</h2>
          <p>“${escapeHTML(original.suggestion)}”</p>
        </div>` : ""}
        <button class="notebook-learned" data-learned="${detailWord}" aria-pressed="${Boolean(entry.learned)}">
          ${icon(entry.learned ? "checkCircle" : "check")}${entry.learned ? "Learned" : "Mark as learned"}
        </button>
      </article>
      ${bookNavigation("book")}
    </div>`;
}
async function copyMeaning() {
  const id = detailWord;
  const meaning = dictionary[id]?.en;
  if (!meaning) return;
  try {
    await navigator.clipboard.writeText(meaning);
    notify("Meaning copied");
  } catch {
    if (detailWord !== id || view !== "book") return;
    let field = $(".meaning-copy-field");
    if (!field) {
      field = document.createElement("input");
      field.className = "meaning-copy-field";
      field.readOnly = true;
      field.setAttribute("aria-label", "Meaning to copy");
      $(".notebook-definition").after(field);
    }
    field.value = meaning;
    field.focus();
    field.select();
    notify("Select and copy the meaning");
  }
}
function backToBook() {
  const id = detailWord;
  detailWord = "";
  renderBook();
  $("#book-view").scrollTop = bookScrollTop;
  ($(`[data-word="${id}"]`) || $(".notebook-header h1")).focus({preventScroll: true});
}
function startPractice() {
  const ids = visibleBookEntries();
  if (!ids.length) { notify("No cards in this set"); return; }
  practice = {ids, index:0, flipped:false};
  renderPractice();
  $("#book-view").scrollTop = 0;
}
function renderPractice() {
  const {ids,index,flipped} = practice;
  const header = `<div class="practice-heading">${iconButton("end-practice","Back to language book","arrowLeft")}<div class="practice-progress"><div style="width:${Math.round(index/ids.length*100)}%"></div></div><span class="practice-count">${Math.min(index+1,ids.length)} / ${ids.length}</span></div>`;
  if (index >= ids.length) {
    $("#book-view").innerHTML = `<div class="practice-area">${header}<div class="practice-done"><div class="done-icon">${icon("check")}</div><h2>Practice complete</h2><div class="done-actions">${iconButton("end-practice","Back to language book","book")}${iconButton("practice","Practice again","rotate")}</div></div></div>`;
    return;
  }
  const word = dictionary[ids[index]];
  $("#book-view").innerHTML = `<div class="practice-area">${header}<button class="flashcard" data-action="flip" aria-label="Flip flashcard" aria-pressed="${flipped}">${toneStamp(word)}<h2>${word.phrase}${footnoteNumber(word)}</h2>${flipped?`<p class="flashcard-en">${word.en}</p>`:'<span class="flip-cue">' + icon("flip") + '</span>'}</button><div class="practice-actions">${flipped?iconButton("again","Keep learning","rotate","again-button") + iconButton("known","Mark as learned","check","known-button"):iconButton("flip","Reveal meaning","eye")}</div></div>`;
}
function gradeCard(learned) {
  if (!practice || !practice.flipped || practice.index >= practice.ids.length) return;
  const id = practice.ids[practice.index];
  if (book[id]) book[id].learned = learned;
  writeStorage(storageKey, book);
  practice.index++;
  practice.flipped = false;
  renderPractice();
}
function openOnboarding() {
  observer?.disconnect();
  clearTimeout(detectionTimer);
  onboardingStep = 1;
  renderOnboarding();
  $("#onboarding").showModal();
  $("#onboarding-title").focus();
}
function renderOnboarding() {
  const word = dictionary.cooked;
  const post = replies[0];
  const steps = [
    {title: "Spot the slang", instruction: "The meaning pops up as you read.", action: "onboarding-next", label: "Continue", glyph: "arrowRight"},
    {title: "Clip a phrase", instruction: "Save it with the post where you found it.", action: "onboarding-save", label: "Save phrase", glyph: "paperclip"},
    {title: "Open your book", instruction: "Find the phrase you just saved.", action: "onboarding-finish", label: "Start reading", glyph: "arrowRight"}
  ];
  const step = steps[onboardingStep - 1];
  const markInPost = escapeHTML(post.text).replace(word.phrase, `<mark class="marker">${word.phrase}${footnoteNumber(word)}</mark>`);
  const translation = `<div class="onboarding-meaning" data-tone="${word.tone}">
    <div><strong>${word.phrase}${footnoteNumber(word)}</strong><p>${word.en}</p></div>
    ${onboardingStep === 2 ? clipButton("onboarding-save", "Clip sample phrase", Boolean(book.cooked)) : ""}
  </div>`;
  const preview = onboardingStep === 3 ?
    `<div class="onboarding-book">
      <div class="onboarding-book-title">${icon("book")} Language book</div>
      ${notebookEntry(word, book.cooked || {source: post})}
    </div>` :
    `<div class="onboarding-post">${picture(post.avatar)}<div>
      <strong>${post.name}</strong> <span>@${post.handle}</span>
      <p>${markInPost}</p>
    </div></div>${translation}`;
  $("#onboarding").innerHTML = `
    <div class="onboarding-header">
      <span class="onboarding-brand">${mark}<span>footnote</span></span>
      <span class="onboarding-progress" role="img" aria-label="Step ${onboardingStep} of 3">
        ${steps.map((_, index) => `<span class="${onboardingStep === index + 1 ? "current" : ""}"></span>`).join("")}
      </span>
      <button class="onboarding-skip" data-action="onboarding-skip">Skip</button>
    </div>
    <div class="onboarding-demo" data-step="${onboardingStep}">${preview}</div>
    <div class="onboarding-copy">
      <h1 id="onboarding-title" tabindex="-1">${step.title}</h1>
      <p>${step.instruction}</p>
      <button class="primary-button" data-action="${step.action}">${step.label}${icon(step.glyph)}</button>
    </div>`;
}
function advanceOnboarding() {
  if (onboardingStep === 2 && !Object.hasOwn(book, "cooked")) {
    toggleSaved("cooked", replies[0], false);
  }
  onboardingStep++;
  renderOnboarding();
  $("#onboarding-title").focus();
}
function finishOnboarding(startReading) {
  $("#onboarding").close();
  writeStorage(onboardingKey, true);
  if (startReading) {
    switchView("twitter");
    renderThread();
    $("#thread-title").focus({preventScroll: true});
  } else {
    scheduleDetection();
  }
}
function showModal(title, body, variant = "") {
  const dialog = $("#modal");
  dialog.className = "twitter-modal " + variant;
  $("#modal-content").innerHTML = iconButton("close-modal","Close","x","modal-close") + (title ? `<h2 class="modal-title">${escapeHTML(title)}</h2>` : "") + body;
  dialog.setAttribute("aria-label",title || "Study desk photo");
  if (!dialog.open) dialog.showModal();
}
function openCompose(target = "") {
  replyTarget = target;
  const reply = replies.find(post => post.id === target) || userReplies.find(post => post.id === target);
  const to = target && target !== "main" && reply ? "@" + reply.handle + " " : "";
  showModal(target?"Reply":"New Tweet",`<form id="compose-form"><textarea class="modal-tweet-input" id="compose-text" aria-label="Tweet text" maxlength="280" placeholder="${target?"Tweet your reply":"What’s happening?"}">${escapeHTML(to)}</textarea><div class="modal-bottom"><button class="reply-send" ${to?"":"disabled"}>${target?"Reply":"Tweet"}</button></div></form>`);
  $("#compose-text").focus();
  $("#compose-text").setSelectionRange(to.length,to.length);
}
function addPost(text, reply) {
  const row = {id:"local-" + Date.now().toString(36),name:"Weston",handle:"weston",avatar:"weston",time:"now",text,counts:[0,0,0]};
  if (reply) userReplies.unshift(row); else userTweets.unshift(row);
  renderThread(reply?"thread":"feed");
  $("#post-" + row.id)?.scrollIntoView({block:"nearest"});
}
function runSearch(query) {
  $("#modal").close();
  switchView("twitter");
  $("#twitter-search").value = query;
  renderThread("search",query);
}
function twitterNav(name) {
  if (name === "home") { switchView("twitter"); renderThread("feed"); }
  if (name === "bookmarks") { switchView("twitter"); renderThread("bookmarks"); }
  if (name === "explore") {
    showModal("Explore",`<form id="search-form"><label class="twitter-search">${icon("search")}<input id="explore-search" aria-label="Search Twitter" placeholder="Search Twitter" autofocus></label></form><div class="modal-list"><button class="trend" data-search="finals"><strong>#FinalsWeek</strong></button><button class="trend" data-search="coffee"><strong>Coffee</strong></button></div>`);
  }
  if (name === "notifications") showModal("Notifications",`<div class="modal-list-row">${picture("maya")}<p><b>Maya Chen</b> posted a thread.</p>${iconButton("thread","Open thread","arrowRight")}</div>`);
  if (name === "messages") showModal("Messages",'<div class="empty-search">' + icon("mail") + '<span>No messages yet</span></div>');
  if (name === "profile") showModal("Profile",`<div class="profile-hero"></div>${picture("weston","profile-avatar")}<div class="profile-info"><h2>Weston</h2><p>@weston</p><div class="profile-stats"><span><b>${userTweets.length}</b> Tweets</span><span><b>${userReplies.length}</b> Replies</span></div></div>`);
  if (name === "more") showModal("More",`<div class="modal-list"><button class="modal-list-row" data-action="book">${icon("book")} Language book</button><button class="modal-list-row" data-action="replay">${icon("rotate")} Replay detection</button></div>`);
}
function replay() {
  $("#modal").close();
  switchView("twitter");
  renderThread("thread");
  if (!enabled) { enabled=true; writeStorage("slangpop.detection.v1",true); applyPower(); }
  const anchor = $('.slang[data-term="cooked"]');
  if (anchor) {
    const scroller = $("#thread-scroller");
    const bottom = scroller.getBoundingClientRect().bottom;
    const rect = anchor.getBoundingClientRect();
    if (rect.bottom > bottom - 35) scroller.scrollTop += rect.bottom - bottom + 80;
    if (markerStyle === "none") showTranslation(anchor);
  }
  scheduleDetection();
}
function closeTranslation(restoreDesktopFocus = true) {
  if (isMobile()) {
    const restoreFocus = $("#island").contains(document.activeElement);
    setIslandState("peek");
    if (restoreFocus) $("#island .island-peek")?.focus({preventScroll: true});
    return;
  }
  const anchor = selectedAnchor;
  const popupHasFocus = $("#translator").contains(document.activeElement);
  activeTerm = "";
  anchor?.classList.remove("selected-slang");
  selectedAnchor = null;
  autoOpenAfter = performance.now() + 320;
  renderTranslation();
  if (restoreDesktopFocus && popupHasFocus) anchor?.focus({preventScroll: true});
}
function handleAction(name, button) {
  switch(name) {
    case "toggle-detection": toggleDetection(); break;
    case "onboarding": openOnboarding(); break;
    case "onboarding-next": case "onboarding-save": advanceOnboarding(); break;
    case "onboarding-skip": finishOnboarding(false); break;
    case "onboarding-finish": finishOnboarding(true); break;
    case "close-modal": $("#modal").close(); break;
    case "thread": $("#modal").close(); switchView("twitter"); renderThread("thread"); break;
    case "replay": replay(); break;
    case "close-popup": closeTranslation(); break;
    case "collapse": closeTranslation(); break;
    case "expand":
      setIslandState("summary");
      $("#island .island-more")?.focus({preventScroll: true});
      break;
    case "island-more":
      setIslandState(islandState === "detail" ? "summary" : "detail");
      $("#island .island-more")?.focus({preventScroll: true});
      break;
    case "popup-more":
      popupDetailed = !popupDetailed;
      renderTranslation();
      $("#translator .translation-more")?.focus({preventScroll: true});
      break;
    case "save": {
      const initialColor = getComputedStyle(button).color;
      const saved = toggleSaved(activeTerm, activePost());
      const clip = $(isMobile() ? '#island [data-action="save"]' : '#translator [data-action="save"]');
      clip?.focus({preventScroll: true});
      if (saved && !reduceMotion.matches) clip?.animate(
        [
          {scale: 1, color: initialColor},
          {scale: .83, offset: .25},
          {scale: 1.14, offset: .65},
          {scale: 1, color: getComputedStyle(clip).color}
        ],
        {duration: 260, easing: "ease-out"}
      );
      break;
    }
    case "open-clipped-word":
      switchView("book");
      openWordDetail(button.dataset.clippedWord);
      break;
    case "book": $("#modal").close(); switchView("book"); break;
    case "practice": startPractice(); break;
    case "end-practice": practice = null; renderBook(); $(".notebook-practice").focus(); break;
    case "flip": if (practice) { practice.flipped = !practice.flipped; renderPractice(); } break;
    case "again": gradeCard(false); break;
    case "known": gradeCard(true); break;
    case "back-to-book": backToBook(); break;
    case "copy-meaning": copyMeaning(); break;
    case "delete-word":
      if (book[detailWord]) {
        toggleSaved(detailWord);
        $("#book-view").scrollTop = bookScrollTop;
        $(".notebook-header h1").focus({preventScroll: true});
      }
      break;
  }
}
function toggleTweetAction(button) {
  const {post,social} = button.dataset;
  if (social === "reply") {openCompose(post);return;}
  if (social === "share") {
    showModal("Share tweet",`<div class="word-example">${escapeHTML(post === "main" ? originalTweet : ([...replies,...userReplies,...userTweets].find(p=>p.id===post)?.text || ""))}</div><button class="modal-list-row" data-copy="${post}">${icon("link")} Copy link</button>`);
    return;
  }
  const key = post + ":" + social;
  socialState.set(key,!socialState.get(key));
  const data = [...replies,...userReplies,...userTweets].find(p => p.id === post);
  const counts = post === "main" ? [38+userReplies.length,126,1800] : data?.counts || [0,0,0];
  button.closest(".tweet-actions").outerHTML = socialBar(post,counts,post === "main");
  if (social === "bookmark") notify(socialState.get(key)?"Tweet bookmarked":"Bookmark removed");
}

document.addEventListener("click", async event => {
  const button = event.target.closest("button, a, .tweet-media");
  if (!button) return;
  const d = button.dataset;
  if (button.classList.contains("tweet-media")) {showModal("",'<img src="assets/study-desk.webp" alt="Study desk at night">',"photo-modal");return;}
  if (button.matches('a[href="#twitter"]')) { event.preventDefault();switchView("twitter");renderThread("thread");return; }
  if (d.device) {deviceChoice = d.device;applyDevice();return;}
  if (d.view) {switchView(d.view);return;}
  if (d.term) {
    if (markerStyle !== "none" || event.detail === 0) showTranslation(button);
    return;
  }
  if (d.action) {handleAction(d.action, button);return;}
  if (d.twitterNav) {twitterNav(d.twitterNav);return;}
  if (d.social) {toggleTweetAction(button);return;}
  if (d.search) {runSearch(d.search);return;}
  if (d.follow) {
    const following = button.classList.toggle("following");
    button.textContent = following?"Following":"Follow";
    button.setAttribute("aria-pressed",String(following));
    return;
  }
  if (d.menu) {
    showModal("Tweet options",`<div class="modal-list"><button class="modal-list-row" data-copy="${d.menu}">${icon("link")} Copy link</button><button class="modal-list-row" data-menu-reply="${d.menu}">${icon("reply")} Reply</button></div>`);
    return;
  }
  if (d.menuReply) {openCompose(d.menuReply);return;}
  if (d.copy) {
    const url = new URL(location.href);
    url.hash = "post-" + d.copy;
    try {await navigator.clipboard.writeText(url.href);$("#modal").close();notify("Link copied");}
    catch {showModal("Tweet link",`<input style="width:100%" readonly aria-label="Tweet link" value="${escapeHTML(url.href)}">`);$("#modal input").select();}
    return;
  }
  if (d.filter) {
    filter = d.filter;
    $$(".notebook-tab").forEach(tab => tab.setAttribute("aria-pressed", String(tab.dataset.filter === filter)));
    renderBookEntries();
    return;
  }
  if (d.word) {openWordDetail(d.word);return;}
  if (d.learned && book[d.learned]) {
    book[d.learned].learned = !book[d.learned].learned;
    writeStorage(storageKey, book);
    renderWordDetail();
    $(".notebook-learned").focus({preventScroll: true});
    return;
  }
  if (button.id==="power-button") {
    toggleDetection();
    return;
  }
  if (button.id==="compose-button") {openCompose();return;}
  if (button.id==="replay-button") {replay();return;}
  if (button.id==="thread-back") {renderThread(threadMode==="thread"?"feed":"thread");}
});
document.addEventListener("input",event=>{
  if(event.target.id==="reply-input") $("#reply-send").disabled=!event.target.value.trim();
  if(event.target.id==="compose-text") $("#compose-form .reply-send").disabled=!event.target.value.trim();
  if(event.target.id==="book-search"){searchTerm=event.target.value;renderBookEntries();}
});
document.addEventListener("change", event => {
  if (event.target.name !== "marker-style") return;
  applyMarkerStyle(event.target.value);
  writeStorage(markerStyleKey, markerStyle);
});
threadScroller.addEventListener("pointerdown", startPhrasePress);
document.addEventListener("pointermove", event => {
  if (phrasePress?.id === event.pointerId &&
      Math.hypot(event.clientX - phrasePress.x, event.clientY - phrasePress.y) > 9) {
    cancelPhrasePress(event);
  }
}, {passive: true});
document.addEventListener("pointerup", cancelPhrasePress);
document.addEventListener("pointercancel", cancelPhrasePress);
threadScroller.addEventListener("scroll", () => cancelPhrasePress(), {passive: true});
document.addEventListener("submit",event=>{
  if(!["reply-form","compose-form","search-form"].includes(event.target.id)) return;
  event.preventDefault();
  if(event.target.id==="search-form"){runSearch($("#explore-search").value.trim());return;}
  const inModal=event.target.id==="compose-form";
  const text=(inModal?$("#compose-text"):$("#reply-input")).value.trim();
  if(!text)return;
  if(inModal)$("#modal").close();
  addPost(text,inModal?Boolean(replyTarget):true);
});
document.addEventListener("keydown",event=>{
  if(event.key==="Enter" && event.target.id==="twitter-search") runSearch(event.target.value.trim());
  if((event.key==="Enter" || event.key===" ") && event.target.classList.contains("tweet-media")){event.preventDefault();event.target.click();}
  if(event.key==="Escape" && !$("#modal").open && !$("#onboarding").open && activeTerm) closeTranslation();
});
$("#modal").addEventListener("click",event=>{if(event.target===$("#modal")){const r=$("#modal").getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)$("#modal").close();}});
$("#onboarding").addEventListener("cancel", event => {
  event.preventDefault();
  finishOnboarding(false);
});
threadScroller.addEventListener("scroll", handleThreadScroll, {passive: true});
window.addEventListener("resize",setPopupPosition);
window.addEventListener("blur", () => cancelPhrasePress());
smallScreen.addEventListener("change",applyDevice);
window.addEventListener("storage",event=>{if(event.key===storageKey){book=readBook();updateBookDot();if(view==="book"){practice=null;renderBook();}renderTranslation();}});
function readRoute() {
  const hash=location.hash.slice(1);
  if (hash === "book" || hash === "settings") {
    if (view !== hash) switchView(hash, false);
    return;
  }
  if(view!=="twitter")switchView("twitter",false);
  if(hash.startsWith("post-")){
    renderThread("thread");
    const post=document.getElementById(hash);
    if(post)post.scrollIntoView({block:"center"});
  }
}
window.addEventListener("hashchange",readRoute);
renderIcons();
document.documentElement.dataset.markerStyle = markerStyle;
$$(".icon-button[aria-label], .power-button, .nav-item, .practice-button").forEach(node=>{if(!node.title)node.title=node.getAttribute("aria-label");});
applyDevice();applyPower();updateBookDot();renderThread();readRoute();
if (!readStorage(onboardingKey, false)) openOnboarding();
