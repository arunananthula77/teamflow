# TeamFlow

A full-stack collaborative platform for software engineering teams to plan, execute, and
investigate work in one place: multi-project Kanban/calendar/list views, task lifecycle with
dependencies, structured Root Cause Analysis with mandatory multi-reviewer sign-off, a single
in-app + email notification pipeline with duplicate suppression, live analytics, and CSV export.

This repository is the reference implementation submitted for the TeamFlow Systems Engineering
Assignment. See `docs/` for the ERD, architecture diagram, and design decisions log referenced
in Part 1, Part 2, and Part 5 of the assignment.

## Project overview

- **Backend**: Node.js / Express / MongoDB (Mongoose). A single well-factored monolith (see
  `docs/design-decisions.md` for the monolith-vs-microservices tradeoff analysis).
- **Frontend**: React (Vite), plain CSS with light/dark theme tokens, no UI framework
  dependency so styling stays fully under our control.
- **Auth**: JWT bearer tokens, password hashing with bcrypt.
- **Notifications**: one event pipeline for both in-app and email, with a 5-minute dedup
  window and per-user email opt-out.
- **File storage**: attachments are metadata-only in MongoDB; binary content is modeled as
  living in S3-compatible object storage behind a presigned-URL flow (stubbed in this
  submission - see Assumptions).

## Repository layout

```
teamflow/
├── backend/          Express API (see backend/README.md for endpoint-level detail)
│   ├── src/
│   │   ├── models/       Mongoose schemas (one file per entity)
│   │   ├── controllers/  Route handlers / business logic
│   │   ├── routes/       Express routers
│   │   ├── middleware/   Auth + project-membership guards
│   │   ├── services/     Notification pipeline, activity log, dependency warnings
│   │   └── utils/        Shared constants (status enums, transition rules), seed script
│   └── test/smoke.js     End-to-end smoke test covering the core business rules
├── frontend/         React SPA (Kanban/calendar/list board, RCA workflow, dashboard)
└── docs/             ERD, architecture diagram, RCA/task lifecycle diagrams, design log
```

## Setup instructions

### Prerequisites
- Node.js 18+
- A MongoDB instance (local `mongod`, Docker, or MongoDB Atlas)

### Backend

```bash
cd backend
cp .env.example .env      # fill in MONGO_URI / JWT_SECRET at minimum
npm install
npm run seed               # optional: creates a demo project + users
npm run dev                # starts on http://localhost:5000
```

Demo login after seeding: `arun@teamflow.dev` / `password123` (also `priya@teamflow.dev`,
`rahul@teamflow.dev`, same password).

### Frontend

```bash
cd frontend
cp .env.example .env       # VITE_API_URL, defaults to http://localhost:5000/api
npm install
npm run dev                 # starts on http://localhost:5173
```

## Environment variables

**backend/.env**
| Variable | Purpose |
|---|---|
| `PORT` | API port (default 5000) |
| `MONGO_URI` | MongoDB connection string |
| `JWT_SECRET` | Secret used to sign auth tokens |
| `JWT_EXPIRES_IN` | Token lifetime, e.g. `7d` |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASS` | Optional; if unset, the email
  service logs to the console instead of sending, so the notification pipeline is fully
  exercisable without real SMTP credentials |
| `EMAIL_FROM` | From-address for outgoing email |
| `CLIENT_ORIGIN` | CORS origin allowed to call the API |

**frontend/.env**
| Variable | Purpose |
|---|---|
| `VITE_API_URL` | Base URL of the backend API |

## Features implemented

- **Visualisation modes**: Kanban (grouped by status), calendar (grouped by due date), and
  flat list (sort/filter), all reading from the same task query - switching views never
  requires a refresh. View preference is stored per-user-per-project and persists across
  sessions.
- **Task management**: title/description/priority/assignee/due date, parent/subtask links,
  cross-project linking (`linkedProjects`), comments with `@mention` notifications, and an
  attachment-registration flow.
- **Dependencies**: directional "blocks" edges between tasks; moving a task toward
  done/in-review while a blocker is unresolved surfaces a non-blocking warning rather than
  rejecting the save. Immediate two-node cycles are rejected at creation time.
- **Task lifecycle**: status changes are constrained to a defined transition graph
  (`backend/src/utils/constants.js`); every change is written to an append-only
  `ActivityLog` with actor + before/after context.
- **RCA workflow**: draft → submitted → under_review → closed_approved/closed_rejected.
  Four fixed structured sections (timeline, contributing factors, corrective actions,
  preventive measures). An RCA cannot close until every assigned reviewer has recorded a
  decision (each with a mandatory comment); it closes rejected if any reviewer rejected,
  approved only if all approved.
- **Notifications**: one pipeline for task assignment, status changes, RCA submission, and
  review decisions, delivered in-app and by email; duplicate alerts for the same
  (recipient, event, entity) within a 5-minute window are suppressed and the suppression
  itself is logged; per-user email opt-out is respected.
- **Reporting/analytics**: live-queried dashboard (completion rate, status breakdown,
  workload by assignee, RCA volume by status, 8-week velocity, overdue count).
- **CSV export**: list-view export reuses the exact same filter-building logic as the
  list query, so the export is always scoped to what's on screen.
- **Theming**: light/dark toggle, applied instantly via a `data-theme` attribute and
  persisted per user.

## Assumptions

- Object storage (S3 or equivalent) is not actually provisioned for this submission;
  `POST /api/tasks/attachments/upload-slot` returns a synthetic storage key/URL standing in
  for a presigned-upload step, and attachment records only ever store that key + metadata.
- Email delivery falls back to console logging when SMTP env vars are unset, so reviewers
  can exercise the full notification pipeline without configuring a real mail provider.
- `@mention` resolution matches a comment's `@firstname` tokens against the project's
  member list case-insensitively; it does not support a full mention-picker UI or disambiguate
  duplicate first names.
- Single MongoDB deployment, no read replicas/sharding configured (see
  `docs/design-decisions.md` for how this would change at higher scale).

## Known limitations

- In-app notifications are polled by the client every 15s rather than pushed over a socket,
  so there is a short, bounded delay before an alert appears - consistent with the product
  doc's documented limitation.
- Email failures are surfaced on the notification record (`status: 'failed'`) rather than
  retried automatically in the background.
- Attachment content is not scanned; only type and size are recorded.
- The calendar view is a due-date-grouped agenda list rather than a full drag-and-drop month
  grid (listed under Future Improvements in the assignment doc).
- Dependency-cycle detection only rejects an immediate 2-node cycle at creation time, not
  arbitrary N-node cycles.
- Theme preference is stored per user account (server-side), not per browser, which is an
  intentional improvement over the "browser-bound" limitation called out in the original
  product document - worth flagging explicitly in a walkthrough since it's a deliberate
  deviation from that doc.

## Testing

`backend/test/smoke.js` is an end-to-end smoke test (via `supertest` + `mongodb-memory-server`)
that exercises: illegal vs legal task status transitions, assignment notifications, the RCA
submit → mixed-decision → closed_rejected sign-off gate, CSV export scoping, and the dashboard
endpoint. Run with:

```bash
cd backend
npm install
node test/smoke.js
```

> Note: `mongodb-memory-server` downloads a `mongod` binary on first run and needs outbound
> internet access to `fastdl.mongodb.org`. If that's blocked in your environment, point
> `MONGO_URI` at a real local/Atlas MongoDB instance and adapt the test to connect to it
> instead of spinning up an in-memory server.

## Diagrams

See `docs/`:
- `architecture.png` - system architecture
- `erd.png` - entity relationship diagram
- `task-lifecycle.png` - task status transition graph
- `rca-lifecycle.png` - RCA submission → sign-off → closure state diagram
- `design-decisions.md` - Part 5 decisions log (alternatives, tradeoffs, rationale)
- `api-overview.md` - Part 2/6 API & service interaction overview
