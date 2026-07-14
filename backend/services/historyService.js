/**
 * historyService.js
 * Maintains a persistent history of generated/executed queries (functional
 * requirement: "Maintain query history") using a local SQLite file so no
 * external database setup is required for this feature.
 */
const path = require("path");
const sqlite3 = require("sqlite3").verbose();

const DB_PATH = path.join(__dirname, "..", "history.sqlite");
const db = new sqlite3.Database(DB_PATH);

db.serialize(() => {
  db.run(`
    CREATE TABLE IF NOT EXISTS history (
      id TEXT PRIMARY KEY,
      user_request TEXT,
      sql_text TEXT,
      operation_type TEXT,
      was_executed INTEGER DEFAULT 0,
      result_summary TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    )
  `);
});

function addEntry({ id, userRequest, sqlText, operationType }) {
  return new Promise((resolve, reject) => {
    db.run(
      `INSERT INTO history (id, user_request, sql_text, operation_type) VALUES (?, ?, ?, ?)`,
      [id, userRequest, sqlText, operationType],
      (err) => (err ? reject(err) : resolve())
    );
  });
}

function markExecuted(id, resultSummary) {
  return new Promise((resolve, reject) => {
    db.run(
      `UPDATE history SET was_executed = 1, result_summary = ? WHERE id = ?`,
      [resultSummary, id],
      (err) => (err ? reject(err) : resolve())
    );
  });
}

function getAll() {
  return new Promise((resolve, reject) => {
    db.all(
      `SELECT * FROM history ORDER BY created_at DESC LIMIT 100`,
      (err, rows) => (err ? reject(err) : resolve(rows))
    );
  });
}

module.exports = { addEntry, markExecuted, getAll };
