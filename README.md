# Paper & Quill — Reflected XSS training lab

A deliberately vulnerable bookshop application for a controlled SecuriNets training exercise.

## Run locally

Requirements: Node.js 20+

```bash
npm install
SESSION_SECRET="replace-this-with-a-long-random-secret" npm start
```

Open http://localhost:3000 and go to **Search the shelves**.

## Challenge scenario

Participants investigate a fictional bookshop search feature. The `q` query parameter is reflected into an HTML heading without output encoding. The intended learning path is:

1. Identify the `q` parameter.
2. Confirm that the value is reflected into the HTML response.
3. Demonstrate JavaScript execution in the shop's origin.
4. Use the page's same-origin browser context to retrieve the challenge flag.
5. Submit the flag to the organizer.

## Intended flag retrieval

The flag is not returned by a normal `GET /challenge/flag` navigation. After confirming JavaScript execution on `/search`, participants can use the challenge page's per-session token to make the intended in-page request:

```javascript
fetch('/challenge/flag', {
  method: 'POST',
  headers: { 'X-Lab-Token': window.__LAB_TOKEN }
}).then(r => r.text()).then(flag => alert(flag));
```

The endpoint checks the session cookie, same-origin `Origin` header, and per-session token. The session cookie is HttpOnly; the XSS does not need to read it because the browser sends it automatically with the same-origin request.

**Important honesty note:** no web server can cryptographically prove that a request was caused by XSS rather than a participant using DevTools or reproducing the browser request. This mechanic makes the flag unavailable through ordinary direct navigation and demonstrates the impact of same-origin script execution; it is not a robust anti-cheat boundary.

## Deployment on Railway

1. Push this folder to a GitHub repository.
2. In Railway, create a project and choose **Deploy from GitHub repo**.
3. Select the repository. Railway detects the Dockerfile.
4. In the service's Variables, set `SESSION_SECRET` to a long random value.
5. In Settings → Networking, generate a public domain.
6. Visit the generated HTTPS URL and test `/health`.

Railway should detect the `PORT` environment variable automatically.

## Organizer safety checklist

- Deploy only as an isolated training service. Do not run it on a workstation containing sensitive services.
- Do not add real accounts, real customer data, real credentials, or production integrations.
- Keep the flag unique to this event and rotate it before reuse.
- Restrict access or scale down/delete the service after the event.
- This app intentionally has no CSP and contains an intentional reflected-XSS sink. Do not reuse its vulnerable rendering pattern in production.
- Use a persistent session store if you scale to multiple replicas; the default in-memory session store is for a small demonstration only.
