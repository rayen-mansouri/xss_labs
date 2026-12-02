const express = require("express");
const session = require("express-session");
const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");

const app = express();
const PORT = process.env.PORT || 3000;

// Training-only flags. Rotate these before a new workshop/event.
const REFLECTED_FLAG = "Securinets{r3fl3kt3d_0nnnn_a7f92c}";
const STORED_FLAG = "Securinets{st0r3d_xss_n0t3s_4c72e1}";
const DOM_FLAG = "Securinets{d0m_xss_h4sh_tr4v3ls_91bd6f}";
const MAX_NOTE_LENGTH = 1200;
const MAX_NOTES_PER_SESSION = 5;

// Railway and other reverse proxies terminate HTTPS before forwarding to Express.
app.disable("x-powered-by");
app.set("trust proxy", 1);
app.use(express.urlencoded({ extended: false, limit: "8kb" }));
app.use(express.json({ limit: "8kb" }));

app.use(session({
  name: "paper_quill_lab",
  secret: process.env.SESSION_SECRET || crypto.randomBytes(32).toString("hex"),
  resave: false,
  saveUninitialized: true,
  cookie: {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 60 * 60 * 1000
  }
}));

app.use("/assets", express.static(path.join(__dirname, "public")));

// Per-session server-side note storage prevents one workshop participant's
// stored payload from automatically solving the challenge for every other participant.
const DATA_DIR = process.env.DATA_DIR || process.env.RAILWAY_VOLUME_MOUNT_PATH || path.join(__dirname, "data");
const NOTES_FILE = path.join(DATA_DIR, "reader-notes.json");

function readNoteStore() {
  try {
    const parsed = JSON.parse(fs.readFileSync(NOTES_FILE, "utf8"));
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch (error) {
    if (error.code !== "ENOENT") {
      console.error("Could not read reader notes:", error.message);
    }
    return {};
  }
}

function writeNoteStore(store) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const temporaryFile = `${NOTES_FILE}.tmp`;
  fs.writeFileSync(temporaryFile, JSON.stringify(store, null, 2), { mode: 0o600 });
  fs.renameSync(temporaryFile, NOTES_FILE);
}

// Escape ordinary text fields. The note body is intentionally NOT escaped
// at its output sink on /community; that is the stored-XSS teaching vulnerability.
function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, ch => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[ch]));
}

function ensureLabToken(req) {
  req.session.labToken ||= crypto.randomBytes(18).toString("hex");
  return req.session.labToken;
}

function page({ title, body, labToken = "" }) {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="#17231f">
  <title>${title} — Paper &amp; Quill</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Playfair+Display:wght@500;600;700&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="/assets/styles.css">
  ${labToken ? `<script>window.__LAB_TOKEN = ${JSON.stringify(labToken)};</script>` : ""}
</head>
<body>
  <div class="announcement">A good book changes the way you see the world <span>✦</span> Free delivery on orders over 80 TND</div>
  <header class="site-header">
    <a class="brand" href="/"><span class="brand-mark">P<span>&</span>Q</span><span class="brand-name">paper <i>&</i> quill</span></a>
    <nav class="main-nav"><a href="/">Discover</a><a href="/#bestsellers">Bestsellers</a><a href="/community">Reader notes</a><a href="/book-club">Book club</a><a href="/#about">Our story</a></nav>
    <a class="header-action" href="/search">Search the shelves <span>↗</span></a>
  </header>
  ${body}
  <footer class="footer"><a class="brand footer-brand" href="/"><span class="brand-mark">P<span>&</span>Q</span><span class="brand-name">paper <i>&</i> quill</span></a><span>Independent reads. Thoughtful living.</span><span>© 2026 Paper &amp; Quill · Training environment</span></footer>
</body>
</html>`;
}

const books = [
  { title: "The Midnight Library", author: "Matt Haig", price: "42 TND", tag: "Reader favourite", cover: "midnight" },
  { title: "Before the Coffee Gets Cold", author: "Toshikazu Kawaguchi", price: "38 TND", tag: "Quietly moving", cover: "coffee" },
  { title: "Atomic Habits", author: "James Clear", price: "49 TND", tag: "Bestseller", cover: "habits" },
  { title: "The Art of Doing Nothing", author: "Veronique Vienne", price: "45 TND", tag: "Slow living", cover: "art" }
];

function bookCards(items) {
  return items.map(b => `<article class="book-card">
    <div class="book-cover ${b.cover}"><span class="cover-kicker">PAPER &amp; QUILL EDITIONS</span><span class="cover-title">${b.title}</span><span class="cover-author">${b.author}</span><span class="cover-seal">✳</span></div>
    <div class="book-meta"><span class="book-tag">${b.tag}</span><h3>${b.title}</h3><p>${b.author}</p><div class="book-bottom"><strong>${b.price}</strong><span>♡</span></div></div>
  </article>`).join("");
}

app.get("/", (req, res) => {
  res.send(page({
    title: "A little more wonder",
    body: `<main>
      <section class="hero">
        <div class="hero-copy"><span class="eyebrow"><span class="eyebrow-line"></span> THE BOOKSHOP FOR THE CURIOUS</span>
          <h1>Find your next<br><em>favourite chapter.</em></h1>
          <p>Stories to get lost in, ideas to grow with, and pages worth keeping. Your next great read is waiting.</p>
          <a class="primary-button" href="/search">Explore the shelves <span>↗</span></a>
          <div class="hero-note"><span class="note-stars">★★★★★</span><span>Loved by readers across Tunisia</span></div>
        </div>
        <div class="hero-art"><div class="sun-disc"></div><div class="hero-book book-one"><span>THE<br>GARDEN<br>OF IDEAS</span></div><div class="hero-book book-two"><span>SMALL<br>WONDERS</span></div><div class="hero-book book-three"><span>THE<br>LONG WAY<br>HOME</span></div><div class="art-caption">A WORLD BETWEEN<br>THE COVERS <span>✳</span></div></div>
      </section>
      <section class="benefits"><div><span>01</span><p>Curated with care</p></div><div><span>02</span><p>Local delivery across Tunisia</p></div><div><span>03</span><p>Something for every kind of reader</p></div></section>
      <section class="bestsellers" id="bestsellers"><div class="section-heading"><div><span class="eyebrow">THE WELL-READ LIST</span><h2>Readers are loving</h2></div><a href="/search">View all books ↗</a></div><div class="book-grid">${bookCards(books)}</div></section>
      <section class="community-promo"><div><span class="eyebrow">THE READING ROOM</span><h2>Every reader has<br><em>a story to share.</em></h2><p>Leave a note about the book that stayed with you. Browse your reading-room notes whenever you return.</p><a class="text-link" href="/community">Visit the reading room ↗</a></div><div class="promo-mark">“</div></section>
      <section class="dom-promo"><div class="dom-promo-mark">✳</div><div><span class="eyebrow">THE BOOK CLUB</span><h2>A quote worth<br><em>keeping close.</em></h2><p>Collect a line from a favourite book and preview it in your personal reading space.</p><a class="text-link" href="/book-club">Visit the book club ↗</a></div></section>
      <section class="newsletter" id="about"><span class="eyebrow">A NOTE FROM THE BOOKSHOP</span><h2>Make room for<br><em>a good story.</em></h2><p>Thoughtful recommendations, new arrivals, and little reminders to slow down.</p><a href="/search" class="text-link">Find a book to love ↗</a></section>
    </main>`
  }));
});

// LAB 01 — Reflected XSS: q is reflected into an HTML context without encoding.
app.get("/search", (req, res) => {
  const q = String(req.query.q || "").slice(0, 300);
  const token = ensureLabToken(req);
  const resultBody = q
    ? `<section class="search-results">
        <div class="eyebrow">YOUR SEARCH</div>
        <!-- INTENTIONALLY VULNERABLE: reflected-XSS sink for Lab 01. -->
        <h1 class="results-title">Results for: ${q}</h1>
        <p class="results-subtitle">A few thoughtful reads from our shelves.</p>
        <div class="book-grid">${bookCards(books.slice(0, 2))}</div>
       </section>`
    : `<section class="search-empty"><span class="eyebrow">THE SHELVES ARE YOURS</span><h1>What are you<br><em>in the mood for?</em></h1><p>Search by title, author, or the feeling you're looking for.</p></section>`;

  res.send(page({
    title: "Search the shelves",
    labToken: token,
    body: `<main class="search-page">
      <section class="search-banner"><div><span class="eyebrow">A WORLD OF STORIES</span><h1>Search the shelves.</h1><p>Follow a curiosity. See where it takes you.</p></div><div class="banner-flower">✳</div></section>
      <form class="search-form" action="/search" method="GET">
        <label for="q">What would you like to read?</label>
        <div class="search-input-wrap"><span>⌕</span><input id="q" name="q" type="text" maxlength="300" placeholder="Try “The Midnight Library”..." value="${escapeHtml(q)}"><button type="submit">Search <span>↗</span></button></div>
      </form>
      ${resultBody}
      <div class="lab-hint"><span>✳</span><p><strong>Reader's note</strong> — Search results are generated from your query. Something look unusual? Trust your curiosity.</p></div>
    </main>`
  }));
});

function renderReaderNotes(notes) {
  if (!notes.length) {
    return `<div class="notes-empty"><span>✳</span><h3>Your reading room is waiting.</h3><p>Share a thought about a book. Your note will be saved and shown here when you return.</p></div>`;
  }

  return notes.map(note => {
    const author = escapeHtml(note.author || "Anonymous Reader");
    const date = escapeHtml(new Date(note.createdAt).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" }));
    return `<article class="reader-note">
      <div class="reader-note-head"><div class="reader-avatar">${author.slice(0, 1).toUpperCase()}</div><div><strong>${author}</strong><span>${date}</span></div><span class="note-sparkle">✳</span></div>
      <!-- INTENTIONALLY VULNERABLE: stored-XSS sink for Lab 02. The saved note body is rendered as HTML. -->
      <div class="reader-note-body">${note.body}</div>
    </article>`;
  }).join("");
}

// LAB 02 — Stored XSS: a note is saved server-side and rendered on later page views.
// Notes are isolated by session so one participant's payload does not solve it for everyone.
app.get("/community", (req, res) => {
  const token = ensureLabToken(req);
  const store = readNoteStore();
  const notes = Array.isArray(store[req.sessionID]) ? store[req.sessionID] : [];

  res.send(page({
    title: "The Reading Room",
    labToken: token,
    body: `<main class="community-page">
      <section class="community-hero">
        <div><span class="eyebrow">A QUIET CORNER FOR READERS</span><h1>The Reading<br><em>Room.</em></h1><p>Some books ask to be shared. Leave a note about a story, a line, or an idea that stayed with you.</p></div>
        <div class="community-hero-art"><div class="hero-art-circle"></div><span>READ<br>REFLECT<br>REPEAT</span><b>✳</b></div>
      </section>
      <section class="community-layout">
        <div class="note-compose">
          <span class="eyebrow">LEAVE A LITTLE SOMETHING</span><h2>Write a reader's note.</h2>
          <p>Your note is saved to your reading-room profile and appears below whenever you return.</p>
          <form action="/community/notes" method="POST" class="note-form">
            <label for="author">Your name</label>
            <input id="author" name="author" maxlength="40" placeholder="e.g. A curious reader">
            <label for="note">Your note</label>
            <textarea id="note" name="note" maxlength="${MAX_NOTE_LENGTH}" required placeholder="A book I keep thinking about is..."></textarea>
            <div class="note-form-bottom"><span>Up to ${MAX_NOTE_LENGTH} characters</span><button type="submit">Publish note <span>↗</span></button></div>
          </form>
        </div>
        <div class="notes-column"><div class="notes-heading"><div><span class="eyebrow">YOUR SAVED THOUGHTS</span><h2>On the bookshelf</h2></div><span class="notes-count">${notes.length} / ${MAX_NOTES_PER_SESSION}</span></div>
          <div class="reader-notes">${renderReaderNotes(notes)}</div>
        </div>
      </section>
      <div class="lab-hint community-hint"><span>✳</span><p><strong>A reader's note</strong> — Published notes are saved and rendered when the reading room is opened again. Your words stay on the shelf.</p></div>
    </main>`
  }));
});

app.post("/community/notes", (req, res) => {
  const author = String(req.body.author || "Anonymous Reader").trim().slice(0, 40) || "Anonymous Reader";
  const body = String(req.body.note || "").slice(0, MAX_NOTE_LENGTH);

  if (!body.trim()) {
    return res.status(400).type("text/plain").send("Please write a note before publishing.");
  }

  const store = readNoteStore();
  const existing = Array.isArray(store[req.sessionID]) ? store[req.sessionID] : [];
  const updated = [{
    id: crypto.randomUUID(),
    author,
    body,
    createdAt: new Date().toISOString()
  }, ...existing].slice(0, MAX_NOTES_PER_SESSION);

  store[req.sessionID] = updated;
  writeNoteStore(store);
  req.session.hasStoredNote = true;
  res.redirect(303, "/community");
});

// LAB 03 — DOM-based XSS: the server serves a normal page. Client-side code
// reads the URL fragment and unsafely inserts it into the DOM using innerHTML.
app.get("/book-club", (req, res) => {
  const token = ensureLabToken(req);
  req.session.domLabOpened = true;

  res.send(page({
    title: "The Book Club",
    labToken: token,
    body: `<main class="dom-lab-page">
      <section class="dom-lab-hero">
        <div><span class="eyebrow">A SPACE FOR LINES THAT LAST</span><h1>The Book<br><em>Club.</em></h1><p>Some sentences follow us long after the final page. Save a favourite line in your personal quote preview.</p></div>
        <div class="dom-lab-art"><div class="dom-orbit orbit-one"></div><div class="dom-orbit orbit-two"></div><span>“</span><b>✳</b><small>WORDS TO<br>RETURN TO</small></div>
      </section>
      <section class="dom-lab-content">
        <div class="dom-intro"><span class="eyebrow">YOUR MARGIN NOTES</span><h2>A line that stayed with you.</h2><p>Write or paste a favourite quote below and preview how it will look on your reading card. Your preview is created in your browser and is not saved as a reader note.</p></div>
        <form id="quote-form" class="quote-form">
          <label for="quote-input">Your favourite line</label>
          <textarea id="quote-input" maxlength="500" placeholder="“There is no such thing as a failed experiment...”"></textarea>
          <div class="quote-form-bottom"><span>Preview only · Up to 500 characters</span><button type="submit">Preview my quote <span>↗</span></button></div>
        </form>
        <div class="quote-preview-wrap"><div class="quote-preview-heading"><span class="eyebrow">LIVE PREVIEW</span><span class="preview-status">LOCAL PREVIEW</span></div><div id="quote-preview" class="quote-preview"><span class="preview-ornament">“</span><p>Your words will find a place here.</p><span class="preview-footer">A NOTE IN THE MARGINS · PAPER &amp; QUILL</span></div></div>
      </section>
      <div class="lab-hint community-hint"><span>✳</span><p><strong>A little technical curiosity</strong> — This preview is assembled by your browser from the page URL. It does not require a new server response when the quote changes.</p></div>
    </main>
    <script src="/assets/dom-lab.js" defer></script>`
  }));
});

function validChallengeRequest(req) {
  const expectedOrigin = `${req.protocol}://${req.get("host")}`;
  return Boolean(
    req.session.labToken &&
    req.get("origin") === expectedOrigin &&
    req.get("x-lab-token") === req.session.labToken
  );
}

app.get("/challenge/flag", (_req, res) => {
  res.status(403).type("text/plain").send("Not here. Retrieve the reflected-XSS challenge flag through the in-page exercise.");
});

app.post("/challenge/flag", (req, res) => {
  if (!validChallengeRequest(req)) {
    return res.status(403).type("text/plain").send("Access denied.");
  }
  res.set("Cache-Control", "no-store").type("text/plain").send(REFLECTED_FLAG);
});

app.get("/challenge/stored/flag", (_req, res) => {
  res.status(403).type("text/plain").send("Not here. Retrieve the stored-XSS challenge flag through the in-page exercise.");
});

app.post("/challenge/stored/flag", (req, res) => {
  if (!validChallengeRequest(req) || !req.session.hasStoredNote) {
    return res.status(403).type("text/plain").send("Access denied.");
  }
  res.set("Cache-Control", "no-store").type("text/plain").send(STORED_FLAG);
});

app.get("/challenge/dom/flag", (_req, res) => {
  res.status(403).type("text/plain").send("Not here. Retrieve the DOM-XSS challenge flag through the in-page exercise.");
});

app.post("/challenge/dom/flag", (req, res) => {
  if (!validChallengeRequest(req) || !req.session.domLabOpened) {
    return res.status(403).type("text/plain").send("Access denied.");
  }
  res.set("Cache-Control", "no-store").type("text/plain").send(DOM_FLAG);
});

app.get("/health", (_req, res) => res.json({ status: "ok" }));

app.listen(PORT, "0.0.0.0", () => {
  console.log(`Paper & Quill XSS labs listening on port ${PORT}`);
});
