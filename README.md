# QueryForge — Natural Language to SQL Query Generator

An intelligent assistant that converts plain-English requirements into SQL queries,
explains them in simple language, shows the tables/columns involved, predicts the
impact of running them, and lets you pick and execute the best one.

Built to match the **Project Objective: SQL Query Generator** spec:
- Natural language understanding → SQL generation (multiple alternatives on ambiguity)
- Plain-language explanation of each query
- Tables & attributes display
- Impact prediction (rows affected/returned, destructive-operation warnings)
- Query validation & optimization suggestions
- User selection + execution
- Query history

Uses the **free Google Gemini API** (no Claude/OpenAI cost) for the AI layer.

---

## 1. Get a free Gemini API key

1. Go to https://aistudio.google.com/app/apikey
2. Sign in with a Google account and click "Create API key".
3. Copy the key — you'll paste it into `backend/.env` below.

The free tier is rate-limited but plenty for development/demo use.

## 2. Project structure

```
sql-query-generator/
├── backend/
│   ├── server.js              # Express API server
│   ├── services/
│   │   ├── geminiService.js   # Module 3/4/5/6: AI generation, explanation, impact, validation
│   │   ├── dbService.js       # Module 2/7: schema reading + query execution (MySQL/Postgres)
│   │   └── historyService.js # Query history (SQLite, local file, zero setup)
│   ├── package.json
│   └── .env.example
└── frontend/
    ├── index.html
    ├── style.css
    └── app.js
```

## 3. Backend setup

```bash
cd backend
npm install
cp .env.example .env
```

Edit `.env`:

```
GEMINI_API_KEY=paste_your_key_here
PORT=5000
DEFAULT_DB_DIALECT=mysql
```

This is enough to run the app in **generate-only mode** (AI generates and explains
queries, but there's no real database to execute against yet).

### Optional: connect a real database to enable execution + schema auto-load

If you have a MySQL or PostgreSQL database, add to `.env`:

```
DB_TYPE=mysql            # or postgresql
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=yourpassword
DB_NAME=your_database
```

Then start the backend:

```bash
npm start
```

You should see:
```
SQL Query Generator backend running on http://localhost:5000
```

## 4. Frontend setup

The frontend is plain HTML/CSS/JS — no build step needed. Just open it with any
static server (or directly in a browser, since it calls the backend via fetch).

Easiest option, from the `frontend/` folder:

```bash
cd frontend
npx serve .
```

Or just double-click `frontend/index.html` to open it directly in your browser.

The frontend expects the backend at `http://localhost:5000` (see `API_BASE` at
the top of `app.js` — change it if you deploy the backend elsewhere).

## 5. Using the app

1. Type a request in plain English, e.g.
   *"Show all employees whose salary is greater than 50000"*
2. (Optional) Paste your table schema, or click **"Load schema from connected
   database"** if you configured a real DB.
3. Click **Generate SQL**.
4. Review the generated query option(s): SQL, plain-language explanation,
   tables/columns used, estimated impact, and any risk warnings.
5. Click **Execute this query** to run it against your connected database
   (only works if `DB_TYPE`/`DB_HOST`/etc. are set in `.env`).
6. Check the **Query history** panel to see everything generated/executed so far.

## 6. Notes on the free Gemini tier

- Model used: `gemini-1.5-flash` (fast, free-tier friendly). You can change it
  via the `GEMINI_MODEL` env var if you want to try `gemini-1.5-pro` etc.
- Gemini's free tier has request-per-minute limits — if you hit them, wait a
  minute and try again, or generate fewer alternatives per request.
- No queries are executed automatically — execution always requires you to
  click **Execute**, and destructive operations (UPDATE/DELETE/INSERT) are
  clearly flagged before you do.
