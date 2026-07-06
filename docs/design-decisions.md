# Design Decisions Log

Each entry: the decision made, the alternatives considered, the tradeoff, and the rationale
for why the chosen option fit this system better than the alternatives.

## 1. Monolith vs microservices

**Decision:** Single Express monolith, organized into clearly separated modules
(models/controllers/routes/services) rather than physically separate services.

**Alternatives considered:** Per-domain microservices (Tasks service, RCA service,
Notifications service, etc.) behind an API gateway.

**Tradeoff:** Microservices would give independent deployability and scaling per domain, at
the cost of distributed-transaction complexity (e.g. "assign task -> log activity -> notify"
would span services) and much higher operational overhead for a team of this project's size.

**Rationale:** The core business rules here are tightly coupled - a task status change must
atomically update the task, write an activity log entry, and dispatch a notification. Keeping
those in one process makes that easy to get right and easy to audit. The codebase is already
modularized by domain (`services/notificationService.js`, `services/activityService.js`) so
individual pieces could be extracted into their own services later if a specific one (e.g.
notifications, under heavy fan-out) needed independent scaling - see "Future: high scale"
below.

## 2. MongoDB (NoSQL) vs a relational database

**Decision:** MongoDB with Mongoose.

**Alternatives considered:** PostgreSQL with a normalized relational schema.

**Tradeoff:** A relational database would give us foreign-key constraints and multi-table
transactions enforced by the database itself, rather than in application code. MongoDB gives
up that automatic enforcement in exchange for a document shape that matches how the frontend
actually consumes data (a task with its comments and attachments nested logically, even
though they're separate collections here) and easier horizontal scaling of the largest,
fastest-growing collections (Task, Notification, ActivityLog) independently of the smaller
ones (User, Project).

**Rationale:** Most of TeamFlow's relationships are one-to-many and read together (a
project's tasks, an RCA's sections) rather than requiring complex joins or strict relational
integrity across many tables. The one place true consistency matters most - the RCA
sign-off gate - is enforced in application logic (`reviewController.submitDecision`) rather
than relying on database constraints either way, so a relational engine wouldn't remove that
need. Given growing data volume was explicitly called out as a concern, Mongo's easier
sharding path for write-heavy collections (Notification, ActivityLog) was the deciding
factor.

## 3. Synchronous vs event-driven communication

**Decision:** Synchronous, in-process function calls (controller -> service) for this
submission, with the notification and activity-log services already isolated behind a single
function boundary (`notify()`, `logActivity()`) so they could be swapped for a message
queue later without touching controllers.

**Alternatives considered:** A message broker (e.g. RabbitMQ/SQS) publishing
`task.status_changed`, `rca.submitted`, etc., consumed asynchronously by separate
notification/activity workers.

**Tradeoff:** Synchronous calls mean a slow email provider could add latency to an API
request (mitigated by not blocking on email `await` failures - errors are caught and stored,
not retried inline). An event-driven design would decouple that dependency entirely and let
notification consumers scale independently, at the cost of eventual consistency (a
notification might not be logged for a few seconds) and needing to reason about at-least-once
delivery and idempotency.

**Rationale:** The product decision explicitly states "every alert is logged before
dispatch" - i.e. write-then-send is required, not eventual. A synchronous pipeline makes that
ordering trivial to guarantee. Because `notify()` is the single call site for every event
type, migrating to "publish an event, let a worker call notify()" later is a contained
change.

## 4. File storage strategy

**Decision:** Binary content lives in object storage (S3-compatible); MongoDB stores only an
`Attachment` document with `storageKey`, `fileName`, `mimeType`, `sizeBytes`.

**Alternatives considered:** Storing file bytes directly in MongoDB (via GridFS or a binary
field).

**Tradeoff:** Object storage requires an extra moving part (presigned upload URLs, a real
bucket) that this submission stubs out rather than fully wiring up. In exchange, MongoDB
document sizes stay small and predictable regardless of attachment volume, and file serving
can be handled by the storage provider/CDN directly rather than proxied through the API.

**Rationale:** Task/RCA attachments are explicitly a first-class, expected-to-grow feature
("file attachments... from day one"). Keeping large binary blobs out of the primary database
is standard practice for exactly that growth profile, and the presigned-URL pattern (request
a slot, upload directly, register the result) is what the two-step `requestUploadSlot` /
`createAttachment` API models even though the actual bucket isn't provisioned here.

## 5. Task status lifecycle as an explicit transition graph

**Decision:** A single `TASK_TRANSITIONS` adjacency map in `utils/constants.js` is the only
place that decides whether a status change is legal; the controller rejects anything not
listed with a 409 and the allowed next states.

**Alternatives considered:** Free-form status field with no transition validation (any status
value could be set from any other).

**Tradeoff:** A fixed transition graph is less flexible - an edge case workflow the graph
didn't anticipate needs a code change rather than just a new value being set. Unconstrained
status changes would allow that flexibility but at the direct cost of the "cleaner project
history" the product doc names as the goal.

**Rationale:** The evaluation scenarios and product decisions explicitly prioritize
"enforceable business rules" and trustworthy operational history over ad-hoc flexibility.
Centralizing the rule in one exported constant (rather than duplicating it in the frontend
and backend) means the frontend's `<select>` of allowed values and the backend's guard can
never drift out of sync as long as both read from the same source of truth going forward
(currently the frontend duplicates the label map for display; a follow-up would be exposing
`TASK_TRANSITIONS` via an API endpoint so the client always reflects the exact current rule
set).

## 6. RCA reviewer-unavailable / mixed-decision handling

**Decision:** An RCA stays `under_review` indefinitely until every assigned reviewer has
submitted a `Review`; if all decide, the RCA closes `closed_rejected` if *any* reviewer
rejected, otherwise `closed_approved`.

**Alternatives considered:** (a) auto-approve/timeout an unresponsive reviewer after N days;
(b) require unanimous agreement to close at all, leaving mixed-decision RCAs permanently
open; (c) let the RCA creator manually force-close over an objection.

**Tradeoff:** Never auto-timing-out a reviewer means a genuinely unavailable reviewer (out
sick, left the company) can leave an RCA open indefinitely - a real operational risk this
design accepts rather than solves. The alternative (auto-expiring their vote) risks an
incident closing as "approved" without a human ever actually reviewing it, which is a worse
failure mode for something the org treats as accountability-critical. Letting one rejection
veto approval, rather than requiring the creator to adjudicate a tie or majority, means a
single reviewer with a valid objection can't be procedurally overruled.

**Rationale:** The requirements are explicit that "no RCA can be dismissed without documented
sign-off" - silently timing out a reviewer breaks that guarantee. Manual reassignment of a
stuck reviewer (removing them from `assignedReviewers` and adding a replacement) is the
intended escape hatch for a genuinely unavailable reviewer, and is listed as a natural
extension point (configurable approval chains, in Future Improvements) rather than solved
implicitly here.

## 7. Notification deduplication window

**Decision:** A 5-minute rolling dedup window keyed on `(recipient, event, entityId)`, rather
than deduplicating only exact-timestamp duplicates or deduplicating forever.

**Alternatives considered:** Exact-match dedup only (same millisecond); permanent dedup (a
recipient can never be notified about the same entity+event twice, ever).

**Tradeoff:** A time-boxed window can still let a genuinely new event through as a duplicate
right at the boundary, and can still suppress a legitimately-repeated event if it recurs
inside the window (e.g. a task bounces between two statuses twice in three minutes - the
second round of notifications is suppressed). Permanent dedup would avoid the boundary
problem entirely but would mean a task that's reassigned back to the same person weeks later
never re-notifies them.

**Rationale:** The scenario this is protecting against is a processing-lag-induced retry
firing the same logical event twice within seconds, not a legitimately recurring event weeks
apart. Five minutes comfortably covers realistic retry/lag windows without meaningfully
risking suppressing a real, separate event.

## 8. Dependency conflicts and assignee overload as warnings, not blocks

**Decision:** `getDependencyWarnings` / `getAssigneeOverloadWarning` are advisory - they're
returned alongside a successful save, never used to reject a request.

**Alternatives considered:** Hard-block a status transition to done/in-review while a blocker
is unresolved; hard-cap the number of active tasks a person can be assigned.

**Tradeoff:** Advisory warnings mean the two problems these checks exist to catch can still
happen - someone can close a task ahead of its blocker, or take on a sixth active task. A
hard block would prevent both outright, at the cost of stopping a real, deliberate exception
(a manager genuinely does want to close this out-of-order, a specialist genuinely is the only
person who can take a sixth ticket this week).

**Rationale:** This mirrors the product document's own explicit tradeoff ("less ad-hoc
flexibility, but..." is the pattern used everywhere *except* here, where the doc instead
says "surfaced as warnings without blocking saves") - it's the one place the requirements
choose flexibility over enforcement, on the judgment that dependency/workload conflicts are
frequently legitimate exceptions rather than errors.

## 9. Reporting: live queries vs pre-aggregated rollups

**Decision:** Every dashboard figure is computed with a live Mongo aggregation at request
time; nothing is pre-computed into a cached summary collection.

**Alternatives considered:** A scheduled job that periodically materializes per-project
summary documents (completion rate, workload counts, etc.) that the dashboard reads instead.

**Tradeoff:** Live aggregation means dashboard load time scales with project size (an
explicitly documented limitation) instead of being a fast, constant-time read of a
precomputed row. Pre-aggregation would fix that, at the cost of the numbers being stale
between refresh cycles.

**Rationale:** The product decision is explicit: "Dashboard figures reflect live data at the
time of the request... Always current, but very large projects may see slower loads." This
is a deliberate choice to prioritize trustworthy, current numbers for a system whose other
core value (RCA accountability, audit trail) already leans hard on "the record is always
correct" - a stale dashboard would be an inconsistency with that principle. Precomputed
rollups are the natural next step once a specific project's load time is measured to be a
real problem, not before.

## 10. Cross-project task tracking

**Decision:** A task has one canonical `project` plus an optional `linkedProjects[]` array;
list/board queries match on `project` OR membership in `linkedProjects`, rather than
duplicating the task per project.

**Alternatives considered:** A separate `TaskProjectLink` join collection; duplicating a
"shadow" task row per additional project.

**Tradeoff:** An embedded array is simpler to query for the common case (a handful of linked
projects per task) but doesn't scale as gracefully to a task linked into hundreds of projects
as a normalized join collection would, and Mongo doesn't enforce referential integrity on the
array's contents.

**Rationale:** In practice a task tracked across multiple projects is tracked across a small,
bounded number of them (a handful of squads sharing a platform task), so the simpler embedded
array avoids an extra collection and extra query for the overwhelmingly common case while
still keeping a single canonical task record - never a duplicate that could drift out of
sync with itself.

## Future: handling scale, cost, compliance, offline-first, multi-region (walkthrough notes)

These aren't implemented, but are the answers this system's structure is meant to make
straightforward to add if asked in an interview walkthrough:

- **High scale**: shard the `Task`, `Notification`, and `ActivityLog` collections on
  `project` (the natural query boundary for almost every read); move the Notification
  service behind a queue so email-provider latency/outages can't back-pressure the API.
- **Low cost**: the monolith's biggest cost lever is the live-dashboard aggregation - add a
  short (e.g. 60s) cache per project for dashboard reads before reaching for pre-aggregation.
- **Compliance**: the append-only `ActivityLog` and mandatory-comment `Review` records are
  already compliance-shaped; a compliance mode would mainly need retention/immutability
  guarantees at the infrastructure level (e.g. write-once storage) rather than schema changes.
- **Multi-region**: MongoDB Atlas global clusters with a project's data pinned to a "home"
  region based on its owning org, and the API deployed regionally behind a router that
  forwards each project's requests to its home region - avoids the harder problem of
  multi-region write conflicts on a single project's data.
- **Offline-first**: would require the frontend to hold a local queue of pending
  mutations (status changes, comments) and reconcile against `updatedAt`/version fields on
  reconnect; the append-only ActivityLog is a natural conflict-resolution log for that.
