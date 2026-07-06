# TeamFlow API (backend)

Express + MongoDB REST API. See the root `README.md` for setup instructions and
`docs/api-overview.md` (repo root) for the full endpoint table and service call graph.

## Scripts

```bash
npm run dev     # nodemon, auto-restart on change
npm start       # plain node
npm run seed    # wipes and repopulates demo data (project "TFL", 3 users, 5 tasks, 1 RCA)
```

## Folder guide

- `src/models/` - one Mongoose schema per entity from the ERD.
- `src/utils/constants.js` - the single source of truth for status enums and the task status
  transition graph. Read this first to understand the enforced business rules.
- `src/services/` - `notificationService` (single event pipeline + dedup),
  `activityService` (append-only audit log), `taskWarnings` (dependency/overload warnings).
- `src/controllers/` - one file per resource; each mutating action follows
  validate → apply → log → notify → respond.
- `src/middleware/auth.js` / `resourceAuth.js` - JWT auth and project-membership checks
  (including membership checks derived from a task/RCA id when the route is keyed that way).

## Testing

`test/smoke.js` runs the core business flows end-to-end against an in-memory MongoDB
(`mongodb-memory-server`). Requires outbound internet on first run to fetch the `mongod`
binary; if that's unavailable, run against a real local MongoDB instead (point `MONGO_URI`
at it and adapt the script to skip starting `MongoMemoryServer`).
