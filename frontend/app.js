const API_BASE = "http://localhost:5000/api";

const userRequestEl = document.getElementById("userRequest");
const schemaInputEl = document.getElementById("schemaInput");
const dialectSelectEl = document.getElementById("dialectSelect");
const generateBtn = document.getElementById("generateBtn");
const generateError = document.getElementById("generateError");
const resultsContainer = document.getElementById("resultsContainer");
const ambiguityNote = document.getElementById("ambiguityNote");
const loadSchemaBtn = document.getElementById("loadSchemaBtn");
const statusGemini = document.getElementById("statusGemini");
const statusDb = document.getElementById("statusDb");
const refreshHistoryBtn = document.getElementById("refreshHistoryBtn");
const historyContainer = document.getElementById("historyContainer");
const execModal = document.getElementById("execModal");
const execResultText = document.getElementById("execResultText");
const closeModalBtn = document.getElementById("closeModalBtn");

// ---------------------------------------------------------------------------
// Status check
// ---------------------------------------------------------------------------
async function checkStatus() {
  try {
    const res = await fetch(`${API_BASE}/status`);
    const data = await res.json();

    statusGemini.textContent = data.geminiConfigured ? "Gemini: connected" : "Gemini: not configured";
    statusGemini.className = "status-pill " + (data.geminiConfigured ? "ok" : "bad");

    statusDb.textContent = data.dbConfigured ? "Database: connected" : "Database: generate-only mode";
    statusDb.className = "status-pill " + (data.dbConfigured ? "ok" : "status-unknown");

    if (data.defaultDialect) dialectSelectEl.value = data.defaultDialect;
  } catch (err) {
    statusGemini.textContent = "Backend: unreachable";
    statusGemini.className = "status-pill bad";
    statusDb.textContent = "Backend: unreachable";
    statusDb.className = "status-pill bad";
  }
}

// ---------------------------------------------------------------------------
// Load schema from connected DB
// ---------------------------------------------------------------------------
loadSchemaBtn.addEventListener("click", async () => {
  loadSchemaBtn.textContent = "Loading…";
  try {
    const res = await fetch(`${API_BASE}/schema`);
    const data = await res.json();
    if (!data.configured) {
      schemaInputEl.value = "(No database connected — type your schema manually above.)";
    } else {
      schemaInputEl.value = data.text || "(Schema is empty.)";
    }
  } catch (err) {
    schemaInputEl.value = "Could not load schema: " + err.message;
  } finally {
    loadSchemaBtn.textContent = "↻ Load schema from connected database";
  }
});

// ---------------------------------------------------------------------------
// Generate queries
// ---------------------------------------------------------------------------
generateBtn.addEventListener("click", async () => {
  const userRequest = userRequestEl.value.trim();
  generateError.textContent = "";

  if (!userRequest) {
    generateError.textContent = "Please describe what you need first.";
    return;
  }

  generateBtn.disabled = true;
  generateBtn.textContent = "Generating…";
  resultsContainer.innerHTML = `<div class="empty-state"><p>Thinking through your request…</p></div>`;
  ambiguityNote.textContent = "";

  try {
    const res = await fetch(`${API_BASE}/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        userRequest,
        schema: schemaInputEl.value.trim(),
        dialect: dialectSelectEl.value,
      }),
    });

    const data = await res.json();

    if (!res.ok) {
      throw new Error(data.error || "Generation failed.");
    }

    renderResults(data);
    loadHistory();
  } catch (err) {
    generateError.textContent = err.message;
    resultsContainer.innerHTML = `<div class="empty-state"><p>Generation failed.</p></div>`;
  } finally {
    generateBtn.disabled = false;
    generateBtn.textContent = "Generate SQL →";
  }
});

function renderResults(data) {
  resultsContainer.innerHTML = "";

  if (data.ambiguity_note) {
    ambiguityNote.textContent = "⚠ " + data.ambiguity_note;
  }

  if (!data.queries || data.queries.length === 0) {
    resultsContainer.innerHTML = `<div class="empty-state"><p>No queries were generated.</p></div>`;
    return;
  }

  data.queries.forEach((q) => {
    const card = document.createElement("div");
    card.className = "query-card";

    const opClass = ["SELECT", "INSERT", "UPDATE", "DELETE"].includes(q.operation_type)
      ? `op-${q.operation_type}`
      : "op-OTHER";

    card.innerHTML = `
      <div class="query-card-header">
        <span class="query-id">${q.id || ""}</span>
        <span class="op-badge ${opClass}">${q.operation_type || "OTHER"}</span>
      </div>
      <div class="sql-block">${escapeHtml(q.sql || "")}</div>
      <div class="explanation">${escapeHtml(q.explanation || "")}</div>
      <div class="meta-row">
        ${(q.tables_used || []).map((t) => `<span class="meta-chip">📋 ${escapeHtml(t)}</span>`).join("")}
        ${(q.columns_used || []).map((c) => `<span class="meta-chip">▸ ${escapeHtml(c)}</span>`).join("")}
      </div>
      <div class="impact-line">
        Impact: ${escapeHtml(q.impact?.estimated_rows || "unknown")}
        ${q.impact?.is_destructive ? " · ⚠ destructive operation" : ""}
      </div>
      ${q.impact?.risk_warning ? `<div class="risk-warning">⚠ ${escapeHtml(q.impact.risk_warning)}</div>` : ""}
      ${q.is_valid === false ? `<div class="risk-warning">✕ Validation issue: ${escapeHtml(q.validation_notes || "")}</div>` : ""}
      ${q.optimized_alternative ? `<details><summary class="muted" style="cursor:pointer;font-size:12px;margin-top:6px;">Suggested optimized version</summary><div class="sql-block">${escapeHtml(q.optimized_alternative)}</div></details>` : ""}
      <div class="card-actions">
        <button class="execute-btn" data-sql="${encodeURIComponent(q.sql)}">▶ Execute this query</button>
      </div>
    `;

    resultsContainer.appendChild(card);
  });

  document.querySelectorAll(".execute-btn").forEach((btn) => {
    btn.addEventListener("click", () => executeQuery(decodeURIComponent(btn.dataset.sql)));
  });
}

// ---------------------------------------------------------------------------
// Execute query
// ---------------------------------------------------------------------------
async function executeQuery(sql) {
  if (!confirm("Run this query against the connected database?\n\n" + sql)) return;

  try {
    const res = await fetch(`${API_BASE}/execute`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sql }),
    });
    const data = await res.json();

    if (!res.ok) throw new Error(data.error || "Execution failed.");

    execResultText.textContent = JSON.stringify(data, null, 2);
  } catch (err) {
    execResultText.textContent = "Error: " + err.message;
  } finally {
    execModal.classList.remove("hidden");
    loadHistory();
  }
}

closeModalBtn.addEventListener("click", () => execModal.classList.add("hidden"));

// ---------------------------------------------------------------------------
// History
// ---------------------------------------------------------------------------
async function loadHistory() {
  try {
    const res = await fetch(`${API_BASE}/history`);
    const rows = await res.json();

    if (!rows.length) {
      historyContainer.innerHTML = `<p class="muted">No history yet.</p>`;
      return;
    }

    historyContainer.innerHTML = rows
      .map(
        (r) => `
        <div class="history-row">
          <span class="sql">${escapeHtml(r.sql_text)}</span>
          <span>${r.operation_type || ""} · ${r.was_executed ? "executed" : "generated"} · ${new Date(r.created_at).toLocaleString()}</span>
        </div>`
      )
      .join("");
  } catch (err) {
    historyContainer.innerHTML = `<p class="muted">Could not load history.</p>`;
  }
}

refreshHistoryBtn.addEventListener("click", loadHistory);

function escapeHtml(str) {
  if (!str) return "";
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

// Init
checkStatus();
loadHistory();
