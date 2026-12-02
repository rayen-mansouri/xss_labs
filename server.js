const express = require("express");
const session = require("express-session");
const crypto = require("node:crypto");
const path = require("node:path");

const app = express();
app.set("trust proxy", 1);
const PORT = process.env.PORT || 3000;

// Training-only flag. Replace this value before running a new event.
const FLAG = "Securinets{r3fl3kt3d_0nnnn_a7f92c}";

app.disable("x-powered-by");
app.use(express.urlencoded({ extended: false, limit: "8kb" }));
app.use(express.json({ limit: "8kb" }));

app.use(session({
  name: "techsouk_lab",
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

// Escape user input when it is placed in an HTML attribute.
// The intentional vulnerability is only the unescaped reflection in the H1 below.
function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, ch => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[ch]));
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
</head>
<body>
  <div class="announcement">A good book changes the way you see the world <span>✦</span> Free delivery on orders over 80 TND</div>
  <header class="site-header">
    <a class="brand" href="/"><span class="brand-mark">P<span>&</span>Q</span><span class="brand-name">paper <i>&</i> quill</span></a>
    <nav class="main-nav"><a href="/">Discover</a><a href="/#bestsellers">Bestsellers</a><a href="/#about">Our story</a></nav>
    <a class="header-action" href="/search">Search the shelves <span>↗</span></a>
  </header>
  ${labToken ? `<script>window.__LAB_TOKEN = ${JSON.stringify(labToken)};</script>` : ""}
  ${body}
  <footer class="footer"><a class="brand footer-brand" href="/"><span class="brand-mark">P<span>&</span>Q</span><span class="brand-name">paper <i>&</i> quill</span></a><span>Independent reads. Thoughtful living.</span><span>© 2026 Paper &amp; Quill · Training environment</span></footer>
  ${labToken ? `<script>window.__LAB_TOKEN = ${JSON.stringify(labToken)};</script>` : ""}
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
      <section class="newsletter" id="about"><span class="eyebrow">A NOTE FROM THE BOOKSHOP</span><h2>Make room for<br><em>a good story.</em></h2><p>Thoughtful recommendations, new arrivals, and little reminders to slow down.</p><a href="/search" class="text-link">Find a book to love ↗</a></section>
    </main>`
  }));
});

app.get("/search", (req, res) => {
  const q = String(req.query.q || "").slice(0, 300);
  req.session.labToken ||= crypto.randomBytes(18).toString("hex");
  const token = req.session.labToken;
  const resultBody = q
    ? `<section class="search-results">
        <div class="eyebrow">YOUR SEARCH</div>
        <!-- INTENTIONALLY VULNERABLE: reflected XSS sink. Do not copy this pattern into production. -->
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

// Deliberately refuses ordinary top-level navigation. This is a training gate,
// not proof that a request can only originate from an XSS exploit.
app.get("/challenge/flag", (req, res) => {
  res.status(403).type("text/plain").send("Not here. The challenge flag is available through the intended in-page exercise.");
});

// Challenge retrieval: same session + POST + same-origin Origin + per-session header token.
// A learner who achieves script execution in this page can read window.__LAB_TOKEN and call this endpoint.
// This is a lab mechanic, not a security boundary against a determined participant with browser/devtools access.
app.post("/challenge/flag", (req, res) => {
  const expectedOrigin = `${req.protocol}://${req.get("host")}`;
  const suppliedOrigin = req.get("origin");
  const suppliedToken = req.get("x-lab-token");

  if (!req.session.labToken || suppliedOrigin !== expectedOrigin || suppliedToken !== req.session.labToken) {
    return res.status(403).type("text/plain").send("Access denied.");
  }

  res.set("Cache-Control", "no-store");
  res.type("text/plain").send(FLAG);
});

app.get("/health", (_req, res) => res.json({ status: "ok" }));

app.listen(PORT, "0.0.0.0", () => {
  console.log(`Paper & Quill XSS lab listening on port ${PORT}`);
});
