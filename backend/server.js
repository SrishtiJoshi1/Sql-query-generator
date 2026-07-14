require("dotenv").config();
const express = require("express");
const cors = require("cors");
const { v4: uuidv4 } = require("uuid");

const geminiService = require("./services/geminiService");
const dbService = require("./services/dbService");
const historyService = require("./services/historyService");

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 5000;
const DEFAULT_DIALECT = process.env.DEFAULT_DB_DIALECT || "mysql";

// ---------------------------------------------------------------------------
// Module 2: Database Schema Understanding
// GET /api/schema -> reads schema from the connected real DB (if configured)
// ---------------------------------------------------------------------------
app.get("/api/schema", async (req, res) => {
  try {
    const schema = await dbService.readSchema();
    res.json(schema);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ---------------------------------------------------------------------------
// Module 1 + 3 + 4 + 5 + 6: Prompt processing -> AI query generation ->
// explanation -> impact analysis -> validation, all in one call via Gemini.
// POST /api/generate { userRequest, schema, dialect }
// ---------------------------------------------------------------------------
app.post("/api/generate", async (req, res) => {
  try {
    const { userRequest, schema, dialect } = req.body;

    if (!userRequest || !userRequest.trim()) {
      return res.status(400).json({ error: "userRequest is required." });
    }

    const result = await geminiService.generateSqlFromNaturalLanguage({
      userRequest,
      schema: schema || "",
      dialect: dialect || DEFAULT_DIALECT,
    });

    // Save each generated alternative into history (Module 7: maintain history)
    for (const q of result.queries || []) {
      try {
        await historyService.addEntry({
          id: uuidv4(),
          userRequest,
          sqlText: q.sql,
          operationType: q.operation_type,
        });
      } catch (e) {
        console.error("History save failed:", e.message);
      }
    }

    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// ---------------------------------------------------------------------------
// Module 7: User Selection and Execution
// POST /api/execute { sql }
// ---------------------------------------------------------------------------
app.post("/api/execute", async (req, res) => {
  try {
    const { sql } = req.body;
    if (!sql || !sql.trim()) {
      return res.status(400).json({ error: "sql is required." });
    }

    const result = await dbService.executeQuery(sql);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ---------------------------------------------------------------------------
// Query history
// ---------------------------------------------------------------------------
app.get("/api/history", async (req, res) => {
  try {
    const rows = await historyService.getAll();
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Health/info endpoint - tells the frontend whether real DB execution is available
app.get("/api/status", (req, res) => {
  res.json({
    dbConfigured: dbService.isConfigured(),
    geminiConfigured: !!process.env.GEMINI_API_KEY,
    defaultDialect: DEFAULT_DIALECT,
  });
});

app.listen(PORT, () => {
  console.log(`SQL Query Generator backend running on http://localhost:${PORT}`);
  if (!process.env.GEMINI_API_KEY) {
    console.warn("⚠️  GEMINI_API_KEY not set. Copy .env.example to .env and add your free key.");
  }
});
