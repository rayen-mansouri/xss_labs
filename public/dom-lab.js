(() => {
  const form = document.getElementById("quote-form");
  const input = document.getElementById("quote-input");
  const preview = document.getElementById("quote-preview");
  if (!form || !input || !preview) return;

  function quoteFromLocation() {
    const fragment = window.location.hash.slice(1);
    const params = new URLSearchParams(fragment);
    return params.get("quote") || "";
  }

  function renderQuote() {
    const quote = quoteFromLocation();
    input.value = quote;

    if (!quote) {
      preview.innerHTML = '<span class="preview-ornament">“</span><p>Your words will find a place here.</p><span class="preview-footer">A NOTE IN THE MARGINS · PAPER &amp; QUILL</span>';
      return;
    }

    // INTENTIONALLY VULNERABLE: URL-fragment data flows into innerHTML.
    // This is the DOM-XSS source-to-sink path for Lab 03. Do not copy in production.
    preview.innerHTML = `<span class="preview-ornament">“</span><p>${quote}</p><span class="preview-footer">A NOTE IN THE MARGINS · PAPER &amp; QUILL</span>`;
  }

  form.addEventListener("submit", event => {
    event.preventDefault();
    const quote = input.value.slice(0, 500);
    const nextHash = `#quote=${encodeURIComponent(quote)}`;
    if (window.location.hash === nextHash) {
      renderQuote();
    } else {
      // The hashchange event will update the preview exactly once.
      window.location.hash = nextHash;
    }
  });

  window.addEventListener("hashchange", renderQuote);
  renderQuote();
})();
