# CHANGE V

**CHANGE V** is a bilingual Arabic/English prototype for discovering possible exchanges between gaming and social-platform accounts.

## Supported categories
- eFootball
- Free Fire
- Instagram
- TikTok
- Facebook

## Current prototype
- Responsive dark interface for mobile and desktop
- Arabic / English language switch
- Category filters, search, and sorting
- Demo offer creation
- Demo listings stored in the current browser with `localStorage`

## Run locally
Open `index.html` in a modern browser. No build step is required.

## Publish with GitHub Pages
1. Open the repository's **Settings → Pages**.
2. Under **Build and deployment**, choose **GitHub Actions** as the source.
3. Push a change to the `main` branch (or run the Pages workflow manually from **Actions**).
4. When the workflow succeeds, GitHub will show the published site URL in **Settings → Pages**.

The workflow is in `.github/workflows/pages.yml`.

## Important: what this is not
This repository currently contains a **front-end demo**, not a production exchange service. Offers are saved only in the browser that created them; visitors do not share a live marketplace. There is no real user authentication, shared database, private messaging, ownership verification, escrow, payment handling, or dispute-resolution service.

Never request or store passwords, recovery codes, one-time codes, or private email credentials. Do not attempt to bypass a platform's security or transfer restrictions. Some platforms may prohibit account transfers; users must check the current terms and use only platform-approved processes.

## Before a public launch
Read [SECURITY.md](SECURITY.md) and [ROADMAP.md](ROADMAP.md). A real multi-user service requires a backend, database, abuse reporting, moderation, privacy controls, and a legally reviewed safety model. These cannot be made real by front-end code alone.
