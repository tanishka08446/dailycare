# DailyCare Supermarket

A lifestyle app to fetch workout plans, meal ideas, grooming routines, and style suggestions.

## What is built

- `index.html` front-end includes:
  - Supermarket natural language search
  - fitness/grooming/style modules
  - curated fallback data for offline usage
  - image inference by ingredients

- `style.css` UI is humanized, soft, responsive.

- `db.json` local dataset for search and category/mapping.

- `server.js` basic Express backend API:
  - `GET /api/query?q=...` search across categories
  - `GET /api/fitness/:sport`
  - `GET /api/:category/:key`

## Run locally

1. In the folder, install dependencies:

```bash
npm init -y
npm install express cors sqlite3
```

2. Start the server:

```bash
node server.js
```

3. Open `http://localhost:3000` in browser.

`database.db` will be created automatically and seeded from `db.json` on first run.

## Accuracy policy

The app returns curated and experienced-backed guidance. When asked, say it is based on:

- compiled research from trusted wellness principles,
- practical experience with sport and nutrition,
- matches from our internal dataset.
