# SS LEGAL FIRM: static website

This is a plain HTML, CSS and TypeScript version of the original React (Vite) build.
It needs no framework, no bundler and no Node runtime to serve. Every page is a real HTML file.

## Structure

```
index.html                    Home (hero, about, practice, gallery, experience, FAQ, appointment, contact)
articles.html                 Article listing (filter, search, pagination)
articles/*.html               8 article pages
practice-areas/*.html         8 practice-area pages
privacy-policy.html, terms.html, disclaimer.html, 404.html
css/styles.css                All styles (original compiled CSS plus a small "static-site additions" block at the end)
fonts/                        Inter and Cormorant Garamond web fonts
images/                       Images
ts/main.ts                    Source for all interactive behaviour
js/main.js                    Compiled output of ts/main.ts (this is what the pages load)
tsconfig.json                 TypeScript config
```

## Editing the TypeScript

```bash
npx tsc            # compiles ts/main.ts -> js/main.js
npx tsc --watch    # recompiles on save
```

## What main.ts does

- Makes the header solid once you scroll, and highlights the current section in the menu on the home page
- Opens and closes the mobile menu
- Shows the Bar Council disclaimer pop-up once per browser (remembered in localStorage)
- Runs the scroll-reveal animations
- Opens and closes the FAQ accordion
- Runs the gallery lightbox (arrow keys, Esc, previous and next buttons)
- Validates and sends the appointment form, with the same rules and messages as the original
- Filters, searches and paginates the article list, keeping the state in the URL (`?category=`, `?q=`, `?page=`)

## Appointment form

The form POSTs JSON to `CONFIG.enquiryEndpoint` (default `/api/enquiry`), the same as the original.
On a purely static host there is no endpoint, so the form shows the original message
"Online appointment requests are not yet enabled. Please call … or email …".
To make it work, point `enquiryEndpoint` in `ts/main.ts` at a form service
(your own API, Formspree, a serverless function and so on), then run `npx tsc`.

## Hosting

Upload the folder to any static host (Netlify, Vercel, GitHub Pages, cPanel, S3 and so on).
Links are relative, so you can also open `index.html` straight from disk.
`404.html` is picked up automatically by most static hosts.
`sitemap.xml` still uses the placeholder domain `www.example.com`. Replace it with the real domain.
