# API & Service Interaction Overview

Base URL: `http://localhost:5000/api` (see `backend/.env.example`). All routes except
`/auth/register` and `/auth/login` require `Authorization: Bearer <token>`. Project-scoped
routes additionally require the caller to be a member of that project.

## Auth
| Method | Path | Purpose |
|---|---|---|
| POST | `/auth/register` | Create a user, returns a JWT |
| POST | `/auth/login` | Returns a JWT |
| GET | `/auth/me` | Current user |
| PATCH | `/auth/me/preferences` | Update `theme` / `emailOptOut` |

## Projects
| Method | Path | Purpose |
|---|---|---|
| POST | `/projects` | Create a project (caller becomes `owner`) |
| GET | `/projects` | List the caller's projects |
| GET | `/projects/:projectId` | Project detail + caller's membership row |
| POST | `/projects/:projectId/members` | Add a member (owner/manager only) |
| PATCH | `/projects/:projectId/view-preference` | Persist the caller's Kanban/calendar/list choice for this project |

## Tasks
| Method | Path | Purpose |
|---|---|---|
| GET | `/tasks/project/:projectId` | List tasks (query: `status`, `assignee`, `priority`, `from`, `to`, `search`) - backs all three view modes |
| POST | `/tasks/project/:projectId` | Create a task |
| GET / PATCH / DELETE | `/tasks/:id` | Read / update / delete a task |
| PATCH | `/tasks/:id/status` | Transition status; 409 + `allowedNextStatuses` if illegal; returns non-blocking `warnings[]` |
| POST | `/tasks/relations` | Create a `blocks` dependency edge |
| GET | `/tasks/:taskId/relations` | List blockers/blocked + live dependency warnings |
| DELETE | `/tasks/relations/:id` | Remove a dependency edge |
| POST/GET | `/tasks/:id/comments` | Comment thread (parses `@mentions`) |
| POST | `/tasks/attachments/upload-slot` | Get a (stubbed) presigned upload slot |
| POST/GET | `/tasks/:id/attachments` | Register / list attachments |

## RCAs
| Method | Path | Purpose |
|---|---|---|
| GET | `/rcas/project/:projectId` | List RCAs (query: `status`, `severity`) |
| POST | `/rcas/project/:projectId` | Create a draft RCA (auto-creates 4 empty sections) |
| GET | `/rcas/:id` | RCA + its sections |
| PATCH | `/rcas/:rcaId/sections/:type` | Edit a section (draft only) |
| POST | `/rcas/:id/submit` | Assign reviewers, move to `under_review` |
| POST | `/rcas/:rcaId/reviews` | Reviewer records a decision + mandatory comment; closes the RCA once every reviewer has decided |
| GET | `/rcas/:rcaId/reviews` | List recorded reviews |
| POST/GET | `/rcas/:id/comments`, `/rcas/:id/attachments` | Same shared comment/attachment endpoints as tasks |

## Notifications
| Method | Path | Purpose |
|---|---|---|
| GET | `/notifications` | Caller's in-app notifications + unread count |
| PATCH | `/notifications/:id/read` | Mark one read |
| PATCH | `/notifications/read-all` | Mark all read |

## Reporting
| Method | Path | Purpose |
|---|---|---|
| GET | `/dashboard/:projectId` | Live-computed completion rate, status breakdown, workload, RCA volume, velocity, overdue count |
| GET | `/export/tasks/:projectId` | CSV export, scoped by the same filters as the task list query |

## Service interaction (who calls whom)

```
Controller (e.g. taskController.transitionStatus)
   │
   ├─▶ activityService.logActivity()     -- always, on every mutating action
   ├─▶ taskWarnings.getDependencyWarnings()  -- read-only, returned to caller
   └─▶ notificationService.notify()      -- on events with a recipient
             │
             ├─▶ Notification.create()   -- in-app row, written before send
             └─▶ emailService.sendEmail() -- only if !user.emailOptOut,
                                             failure caught and stored on the record
```

Every controller that mutates state follows the same shape: validate → apply the change →
log it → fire any resulting notifications → respond with the updated resource plus any
non-blocking warnings. That consistency is what Part 3 (business rules) and Part 5 (decision
log) are describing in prose; this file is the same rules expressed as call graph and route
table.
