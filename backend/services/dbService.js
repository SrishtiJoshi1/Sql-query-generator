/**
 * dbService.js
 * Handles real database connections for:
 *  - Module 2: Reading schema (tables/columns/relationships)
 *  - Module 7: Executing the user-selected query
 *
 * Supports MySQL and PostgreSQL. If no DB env vars are configured,
 * the app still works in "generate only" mode (no execution).
 */

let mysql, pg;

function isConfigured() {
  return !!(process.env.DB_TYPE && process.env.DB_HOST && process.env.DB_NAME);
}

async function getConnection() {
  const type = (process.env.DB_TYPE || "").toLowerCase();

  if (type === "mysql") {
    mysql = mysql || require("mysql2/promise");
    return await mysql.createConnection({
      host: process.env.DB_HOST,
      port: process.env.DB_PORT || 3306,
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      database: process.env.DB_NAME,
    });
  }

  if (type === "postgresql" || type === "postgres") {
    pg = pg || require("pg");
    const client = new pg.Client({
      host: process.env.DB_HOST,
      port: process.env.DB_PORT || 5432,
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      database: process.env.DB_NAME,
    });
    await client.connect();
    return client;
  }

  throw new Error(
    `Unsupported or unset DB_TYPE: "${process.env.DB_TYPE}". Use "mysql" or "postgresql".`
  );
}

/**
 * Reads the schema (tables + columns) of the connected database.
 * Returns a plain-text representation suitable for feeding into the AI prompt,
 * plus a structured version for the UI.
 */
async function readSchema() {
  if (!isConfigured()) {
    return { configured: false, text: "", structured: [] };
  }

  const type = (process.env.DB_TYPE || "").toLowerCase();
  const conn = await getConnection();

  try {
    let rows;
    if (type === "mysql") {
      const [result] = await conn.query(
        `SELECT TABLE_NAME as table_name, COLUMN_NAME as column_name, DATA_TYPE as data_type
         FROM INFORMATION_SCHEMA.COLUMNS
         WHERE TABLE_SCHEMA = ?
         ORDER BY TABLE_NAME, ORDINAL_POSITION`,
        [process.env.DB_NAME]
      );
      rows = result;
    } else {
      const result = await conn.query(
        `SELECT table_name, column_name, data_type
         FROM information_schema.columns
         WHERE table_schema = 'public'
         ORDER BY table_name, ordinal_position`
      );
      rows = result.rows;
    }

    const structured = {};
    for (const row of rows) {
      const t = row.table_name;
      if (!structured[t]) structured[t] = [];
      structured[t].push({ column: row.column_name, type: row.data_type });
    }

    const text = Object.entries(structured)
      .map(
        ([table, cols]) =>
          `Table ${table} (${cols.map((c) => `${c.column} ${c.type}`).join(", ")})`
      )
      .join("\n");

    return { configured: true, text, structured };
  } finally {
    if (type === "mysql") await conn.end();
    else await conn.end();
  }
}

/**
 * Executes a user-approved query against the real database.
 * Returns rows (for SELECT) or affectedRows (for INSERT/UPDATE/DELETE).
 */
async function executeQuery(sql) {
  if (!isConfigured()) {
    throw new Error(
      "No database is configured. Set DB_TYPE, DB_HOST, DB_USER, DB_PASSWORD, DB_NAME in backend/.env to enable execution."
    );
  }

  const type = (process.env.DB_TYPE || "").toLowerCase();
  const conn = await getConnection();

  try {
    if (type === "mysql") {
      const [result] = await conn.query(sql);
      const isSelect = Array.isArray(result);
      return {
        rows: isSelect ? result : [],
        rowCount: isSelect ? result.length : result.affectedRows || 0,
        isSelect,
      };
    } else {
      const result = await conn.query(sql);
      const isSelect = sql.trim().toLowerCase().startsWith("select");
      return {
        rows: isSelect ? result.rows : [],
        rowCount: isSelect ? result.rowCount : result.rowCount,
        isSelect,
      };
    }
  } finally {
    await conn.end();
  }
}

module.exports = { isConfigured, readSchema, executeQuery };
