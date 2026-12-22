# TinyEnginy: codebase improvements and roadmap

**Status:** Proposed

## Summary

The core flows work: import, email verification, phone enrichment and message generation. What stands between this and production is mainly that **anyone who can reach the API can read or delete every lead**, there is **no automated check on changes**, and the app **will not cope with larger lead lists**.

I suggest securing and guarding first, then scaling, then tidying the structure as we touch it.

Priority: **P0** before real customer data, **P1** next, **P2** when nearby. Size: **S**, **M**, **L**.

## Roadmap

| Phase | Goal | Items |
|---|---|---|
| Now | Safe to run with real data | 1, 2, 3, 4 |
| Next | Works with thousands of leads | 5, 6, 7, 8 |
| Later | Faster to change | 9, 10, 11 |

## Now

### 1. Add authentication and restrict access (P0, M)
**Problem:** No endpoint requires a login, and CORS allows any origin. Leads are personal data.
**Proposal:** Authentication on all endpoints, an allow-list of origins, and records scoped to an account.
**Done when:** An unauthenticated request gets 401.

### 2. Clean up secrets and data in the repository (P0, S)
**Problem:** `backend/prisma/dev.db` is committed, so local lead data ends up in diffs. Provider keys are written in the README. `.env.sample` shows a MySQL URL, while the schema hardcodes SQLite.
**Proposal:** Untrack the database, add a seed script, rotate the keys and share them through a secret store, and read `DATABASE_URL` from the environment.
**Done when:** A fresh clone contains no lead data or keys, and can be seeded with one command.

### 3. Run checks on every pull request (P0, S)
**Problem:** There is no CI. `pnpm lint` fails to start because ESLint 9 no longer reads `.eslintrc.cjs`. Both packages specify Node 22 in `.nvmrc`, but nothing enforces it or pins pnpm.
**Proposal:** CI running type check, lint, tests and build. Migrate to `eslint.config.js`, and set `engines` and `packageManager`. Work through the open dependency update pull requests once CI can vouch for them.
**Done when:** A failing test or type error blocks a merge.

### 4. Validate input and handle errors consistently (P1, M)
**Problem:**
- `PATCH /leads/:id` writes the text `"undefined"` to a name or email left out of the request.
- The frontend calls it with `PUT`, which the backend does not define (the call is unused today).
- Several routes have no error handling, so deleting a missing lead returns a generic 500.
- `POST /leads` skips the duplicate and format checks that import applies.

**Proposal:** Validate every request against a schema (for example zod), add one error handler, and use the same rules for create, update and import.
**Done when:** Bad input gets a 400 naming the field, and a missing lead gets a 404.

## Next

### 5. Make large imports work (P1, M)
**Problem:** The API accepts only 100 KB of JSON (the Express default), so an import of a few hundred leads can fail with a generic error. A 2 MB file limit is defined in the frontend but never used. Leads are inserted one at a time.
**Proposal:** Enforce a clear file limit, send in batches and insert in bulk. Show which rows failed and why.
**Done when:** A 10,000 row file imports with progress and a result summary.

### 6. Enforce unique emails in the database (P1, S)
**Problem:** Import now skips repeated emails, but it loads every stored email to compare, two imports at once can still both insert, and `POST /leads` does not check.
**Proposal:** Clean existing duplicates, store emails in lower case and add a unique index. Decide whether re-importing a lead should update it; today new values are ignored.
**Done when:** The database refuses a second lead with the same email.

### 7. Paginate, search and filter the leads table (P1, M)
**Problem:** Every lead is loaded and rendered at once, and reloaded every 1.5 seconds while phone enrichment runs. There are now many columns.
**Proposal:** Server-side pagination, search and filters, and a way to choose columns.
**Done when:** The table stays responsive with 10,000 leads.

### 8. Run long operations as background jobs (P1, M)
**Problem:**
- Email verification holds the browser request open, so a reload loses the progress display.
- A phone search terminated from outside stays "running" on the lead.
- The Temporal workers run inside the API process, and the Temporal address is hardcoded.

**Proposal:** Verify emails the way phones are enriched (start, save status, poll). Reconcile stale statuses with Temporal. Run workers as their own process, configured from the environment, with metrics on provider success, latency and cost.
**Done when:** Workers can be deployed and scaled without restarting the API.

## Later

### 9. Define lead fields once (P2, M)
**Problem:** Adding a field means editing the schema, API types, parser, both import validators, preview, table and two message field lists. Validators are copied between frontend and backend, and the message preview repeats the backend's substitution rules (a test compares the two).
**Proposal:** A shared package with the field definitions, validation and types, used by both sides.
**Done when:** A new text field needs a migration and one definition.

### 10. Split the large files (P2, M)
**Problem:** All routes live in `index.ts`, and `LeadsList.tsx` and `CsvImportModal.tsx` are each over 400 lines.
**Proposal:** Routes and services by feature. Separate the table, toolbar and actions. Remove unused API helpers, or use them consistently.

### 11. Test the parts users touch (P2, M)
**Problem:** Tests cover utilities, the enrichment workflow and the message preview. API routes, email verification and the other UI components are untested, and no test clicks through the UI.
**Proposal:** API tests against a temporary database, and a few end-to-end tests for import, verify and enrich.

## Product questions to settle

- Can a company website be guessed from a business email domain? It is assumed today, and a wrong guess could return the wrong person's number.
- Should a re-import update existing leads?
- Should users see which provider supplied a number, and how much each search costs?
- How long do we keep lead data, and what is our basis for sending it to third-party providers?
