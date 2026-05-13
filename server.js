const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const sqlite3 = require('sqlite3').verbose();

const app = express();
app.use(cors());
app.use(express.json());

const dataFile = path.join(__dirname, 'db.json');
const dbRaw = fs.readFileSync(dataFile, 'utf-8');
const jsonData = JSON.parse(dbRaw);

const sqliteFile = path.join(__dirname, 'database.db');
const sqlDb = new sqlite3.Database(sqliteFile);

const initializeSqlite = () => {
  sqlDb.serialize(() => {
    sqlDb.run(`CREATE TABLE IF NOT EXISTS categories (id TEXT PRIMARY KEY, title TEXT, description TEXT)`);
    sqlDb.run(`CREATE TABLE IF NOT EXISTS items (id INTEGER PRIMARY KEY AUTOINCREMENT, category_id TEXT, query TEXT, title TEXT, description TEXT, ingredients TEXT, type TEXT, img TEXT, FOREIGN KEY(category_id) REFERENCES categories(id))`);
    sqlDb.run(`CREATE TABLE IF NOT EXISTS feedback (id INTEGER PRIMARY KEY AUTOINCREMENT, request TEXT, rating INTEGER, comment TEXT, receivedAt TEXT)`);

    sqlDb.get(`SELECT COUNT(*) AS cnt FROM categories`, (err, row) => {
      if (err) {
        console.error('SQLite categories count failed:', err);
        return;
      }
      if (row.cnt === 0) {
        const catStmt = sqlDb.prepare(`INSERT INTO categories (id, title, description) VALUES (?, ?, ?)`);
        const itemStmt = sqlDb.prepare(`INSERT INTO items (category_id, query, title, description, ingredients, type, img) VALUES (?, ?, ?, ?, ?, ?, ?)`);

        jsonData.categories.forEach(category => {
          catStmt.run(category.id, category.title, category.description);
          category.items.forEach(item => {
            itemStmt.run(
              category.id,
              item.query || '',
              item.title || '',
              item.description || '',
              item.ingredients || '',
              item.type || '',
              item.img || ''
            );
          });
        });

        catStmt.finalize();
        itemStmt.finalize();
        console.log('SQLite initialized from db.json');
      }
    });
  });
};

initializeSqlite();

function searchAll(query) {
  const term = (query || '').toLowerCase();
  const results = [];

  if (!term) return results;

  db.categories.forEach(category => {
    category.items.forEach(item => {
      const text = `${item.query} ${item.title} ${item.description} ${category.title}`.toLowerCase();
      if (text.includes(term)) {
        results.push({
          category: category.id,
          title: item.title,
          desc: item.description,
          type: item.type,
          source: category.title
        });
      }
    });
  });

  return results;
}

app.get('/api/query', (req, res) => {
  const q = (req.query.q || '').toLowerCase().trim();
  if (!q) return res.json({ query: q, results: [], accuracy: 'No query', timestamp: new Date().toISOString() });

  const sql = `SELECT items.title, items.description, items.type, items.query, categories.title AS category
               FROM items JOIN categories ON items.category_id = categories.id
               WHERE lower(items.query) LIKE ? OR lower(items.title) LIKE ? OR lower(items.description) LIKE ? OR lower(categories.title) LIKE ?`;
  const qtag = `%${q}%`;
  sqlDb.all(sql, [qtag, qtag, qtag, qtag], (err, rows) => {
    if (err) {
      console.error('API query failed', err);
      const fallback = searchAll(q);
      return res.json({ query: q, results: fallback, accuracy: 'Fallback from in-memory data', timestamp: new Date().toISOString() });
    }
    if (!rows.length) {
      const fallback = searchAll(q);
      return res.json({ query: q, results: fallback, accuracy: 'Fallback from in-memory data', timestamp: new Date().toISOString() });
    }
    res.json({ query: q, results: rows.map(r => ({ title: r.title, desc: r.description, type: r.type, source: r.category })), accuracy: 'Database query results', timestamp: new Date().toISOString() });
  });
});

app.get('/api/fitness/:sport', (req, res) => {
  const sport = (req.params.sport || '').toLowerCase();
  const sql = `SELECT items.title, items.description, items.type FROM items WHERE category_id='fitness' AND lower(query)=?`;
  sqlDb.get(sql, [sport], (err, row) => {
    if (err || !row) {
      const category = jsonData.categories.find(c => c.id === 'fitness');
      const item = category?.items?.find(i => i.query.toLowerCase() === sport);
      if (!item) return res.status(404).json({ error: 'Sport not found in fitness category' });
      return res.json({ item, accuracy: 'Fallback from static JSON (in-memory)' });
    }
    res.json({ item: row, accuracy: 'SQLite query results' });
  });
});

app.get('/api/:category/:key', (req, res) => {
  const category = req.params.category.toLowerCase();
  const key = (req.params.key || '').toLowerCase();
  const sql = `SELECT items.title, items.description, items.type, items.query FROM items WHERE category_id=? AND (lower(query)=? OR lower(type)=?)`;
  sqlDb.get(sql, [category, key, key], (err, row) => {
    if (err || !row) {
      const cat = jsonData.categories.find(c => c.id === category);
      const item = cat?.items?.find(i => i.query.toLowerCase() === key || i.type === key);
      if (!item) return res.status(404).json({ error: 'Key not found in category' });
      return res.json({ item, accuracy: 'Fallback from static JSON (in-memory)' });
    }
    res.json({ item: row, accuracy: 'SQLite query results' });
  });
});

app.get('/api/categories', (req, res) => {
  const categories = db.categories.map(c => ({id:c.id, title:c.title, description:c.description}));
  res.json({ categories });
});

app.post('/api/feedback', (req, res) => {
  const feedback = req.body;
  const feedbackPath = path.join(__dirname, 'feedback.json');
  let existing = [];
  if (fs.existsSync(feedbackPath)) {
    try { existing = JSON.parse(fs.readFileSync(feedbackPath)); } catch(e) { existing = []; }
  }
  const entry = { ...feedback, receivedAt: new Date().toISOString() };
  existing.push(entry);
  fs.writeFileSync(feedbackPath, JSON.stringify(existing, null, 2));
  res.json({ status: 'ok', entry });
});

app.use(express.static(path.join(__dirname)));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`DailyCare backend listening on http://localhost:${PORT}`));
