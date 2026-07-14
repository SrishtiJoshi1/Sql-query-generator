/**
 * geminiService.js
 * Wraps Google Gemini's free-tier API to:
 *  - Convert natural language -> one or more SQL queries (Module 3)
 *  - Explain generated queries in simple language (Module 4)
 *  - Estimate impact / rows affected (Module 5)
 *  - Validate & suggest optimizations (Module 6)
 *
 * Get a free API key: https://aistudio.google.com/app/apikey
 */

const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";
const GEMINI_URL = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;

if (!GEMINI_API_KEY) {
  console.warn(
    "[geminiService] WARNING: GEMINI_API_KEY is not set. Set it in backend/.env"
  );
}

/**
 * Calls Gemini with a prompt and returns the raw text response.
 */
async function callGemini(promptText) {
  if (!GEMINI_API_KEY) {
    throw new Error(
      "GEMINI_API_KEY missing. Add it to backend/.env (get a free key at https://aistudio.google.com/app/apikey)"
    );
  }

  const response = await fetch(`${GEMINI_URL}?key=${GEMINI_API_KEY}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [
        {
          role: "user",
          parts: [{ text: promptText }],
        },
      ],
      generationConfig: {
        temperature: 0.2,
        responseMimeType: "application/json",
      },
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Gemini API error (${response.status}): ${errText}`);
  }

  const data = await response.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;

  if (!text) {
    throw new Error("Gemini returned an empty response.");
  }

  return text;
}

/**
 * Strips markdown code fences if Gemini wraps JSON in ```json ... ```
 */
function cleanJson(text) {
  return text
    .trim()
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```\s*$/i, "")
    .trim();
}

/**
 * Builds the master prompt sent to Gemini. Forces structured JSON output
 * so the backend can render it reliably in the UI.
 */
function buildPrompt({ userRequest, schema, dialect }) {
  return `
You are an expert SQL assistant embedded in an application. A user will describe
a database requirement in plain English. Your job is to:

1. Generate 1 to 3 valid, runnable SQL query alternatives for the dialect: ${dialect}.
2. For each query, explain it in simple, non-technical language.
3. List the tables and columns/attributes involved.
4. Predict the impact of running the query (e.g. estimated rows returned/affected,
   whether it is a SELECT/read-only or a destructive/write operation like
   INSERT/UPDATE/DELETE, and any risk warning such as "no WHERE clause - will affect all rows").
5. Flag if the query looks syntactically invalid or risky.
6. Suggest one optimized/alternative version if relevant (or null if not needed).

Database schema (may be empty if unknown):
${schema && schema.trim() ? schema : "No schema provided. Make reasonable assumptions and clearly state them in the explanation."}

User request:
"${userRequest}"

Respond ONLY with valid JSON (no markdown fences, no preamble) matching exactly this shape:

{
  "queries": [
    {
      "id": "q1",
      "sql": "SELECT ...",
      "explanation": "Plain language explanation of what this query does.",
      "tables_used": ["TableName"],
      "columns_used": ["TableName.column"],
      "operation_type": "SELECT | INSERT | UPDATE | DELETE | OTHER",
      "impact": {
        "estimated_rows": "e.g. '~25 rows' or 'unknown - depends on data'",
        "is_destructive": false,
        "risk_warning": "null or a short warning string"
      },
      "is_valid": true,
      "validation_notes": "null or a short note about syntax/logic issues",
      "optimized_alternative": "null or an improved SQL string"
    }
  ],
  "ambiguity_note": "null or a short note if the request was ambiguous and multiple interpretations were generated"
}
`.trim();
}

/**
 * Main entry point: NL request -> structured SQL generation result.
 */
async function generateSqlFromNaturalLanguage({ userRequest, schema, dialect }) {
  const prompt = buildPrompt({ userRequest, schema, dialect });
  const rawText = await callGemini(prompt);
  const jsonText = cleanJson(rawText);

  let parsed;
  try {
    parsed = JSON.parse(jsonText);
  } catch (err) {
    throw new Error(
      "Failed to parse Gemini's response as JSON. Raw response: " +
        rawText.slice(0, 500)
    );
  }

  return parsed;
}

module.exports = {
  generateSqlFromNaturalLanguage,
};
