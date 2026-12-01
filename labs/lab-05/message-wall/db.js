const path = require('path');
const sqlite3 = require('sqlite3').verbose();

const DB_PATH = path.join(__dirname, 'messages.db');

const db = new sqlite3.Database(DB_PATH, (err) => {
  if (err) {
    console.error('Failed to connect to SQLite database:', err.message);
  }
});

/**
 * Wraps sqlite3 db.run in a Promise and returns { lastID, changes }.
 */
function runQuery(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function onRun(err) {
      if (err) {
        reject(err);
        return;
      }
      resolve({ lastID: this.lastID, changes: this.changes });
    });
  });
}

/**
 * Wraps sqlite3 db.get in a Promise and returns a single row.
 */
function getQuery(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => {
      if (err) {
        reject(err);
        return;
      }
      resolve(row);
    });
  });
}

/**
 * Wraps sqlite3 db.all in a Promise and returns an array of rows.
 */
function allQuery(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => {
      if (err) {
        reject(err);
        return;
      }
      resolve(rows);
    });
  });
}

/**
 * Creates the messages table if it does not already exist.
 */
async function initDb() {
  const createTableSql = `
    CREATE TABLE IF NOT EXISTS messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      content TEXT NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `;

  try {
    await runQuery(createTableSql);
  } catch (err) {
    console.error('Error initializing messages table:', err.message);
    throw err;
  }
}

/**
 * Inserts a new message and returns the saved row (id, content, created_at).
 */
async function saveMessage(content) {
  try {
    const result = await runQuery(
      'INSERT INTO messages (content) VALUES (?)',
      [content]
    );
    const savedRow = await getQuery(
      'SELECT id, content, created_at FROM messages WHERE id = ?',
      [result.lastID]
    );
    return savedRow;
  } catch (err) {
    console.error('Error saving message:', err.message);
    throw err;
  }
}

/**
 * Retrieves all messages ordered from newest to oldest.
 */
async function getAllMessages() {
  try {
    return await allQuery(
      'SELECT id, content, created_at FROM messages ORDER BY id DESC'
    );
  } catch (err) {
    console.error('Error retrieving messages:', err.message);
    throw err;
  }
}

module.exports = {
  initDb,
  saveMessage,
  getAllMessages,
  db,
};
