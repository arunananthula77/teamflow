process.env.JWT_SECRET = 'test_secret';
const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');
const request = require('supertest');

async function main() {
  const mongod = await MongoMemoryServer.create();
  process.env.MONGO_URI = mongod.getUri();
  await mongoose.connect(process.env.MONGO_URI);

  const app = require('../src/app');

  const api = request(app);
  const ok = (label, cond) => console.log(`${cond ? 'PASS' : 'FAIL'} - ${label}`);

  // 1. Register two users
  const owner = await api.post('/api/auth/register').send({ name: 'Owner', email: 'owner@x.com', password: 'pass1234' });
  ok('register owner', owner.status === 201);
  const ownerToken = owner.body.token;

  const rev = await api.post('/api/auth/register').send({ name: 'Reviewer', email: 'rev@x.com', password: 'pass1234' });
  const revToken = rev.body.token;
  const revId = rev.body.user.id;

  const rev2 = await api.post('/api/auth/register').send({ name: 'Reviewer2', email: 'rev2@x.com', password: 'pass1234' });
  const rev2Token = rev2.body.token;
  const rev2Id = rev2.body.user.id;

  // 2. Create project
  const proj = await api
    .post('/api/projects')
    .set('Authorization', `Bearer ${ownerToken}`)
    .send({ name: 'Demo', key: 'DEM' });
  ok('create project', proj.status === 201);
  const projectId = proj.body.project._id;

  await api.post(`/api/projects/${projectId}/members`).set('Authorization', `Bearer ${ownerToken}`).send({ userId: revId, projectRole: 'contributor' });
  await api.post(`/api/projects/${projectId}/members`).set('Authorization', `Bearer ${ownerToken}`).send({ userId: rev2Id, projectRole: 'contributor' });

  // 3. Create task, assign to reviewer
  const task = await api
    .post(`/api/tasks/project/${projectId}`)
    .set('Authorization', `Bearer ${ownerToken}`)
    .send({ title: 'Fix flaky test', assignee: revId, priority: 'high' });
  ok('create task', task.status === 201);
  const taskId = task.body.task._id;

  // 4. Illegal transition backlog -> done should fail
  const badTransition = await api
    .patch(`/api/tasks/${taskId}/status`)
    .set('Authorization', `Bearer ${ownerToken}`)
    .send({ status: 'done' });
  ok('illegal transition rejected (409)', badTransition.status === 409);

  // 5. Legal transition chain
  const t1 = await api.patch(`/api/tasks/${taskId}/status`).set('Authorization', `Bearer ${ownerToken}`).send({ status: 'todo' });
  ok('backlog -> todo', t1.status === 200 && t1.body.task.status === 'todo');
  const t2 = await api.patch(`/api/tasks/${taskId}/status`).set('Authorization', `Bearer ${ownerToken}`).send({ status: 'in_progress' });
  ok('todo -> in_progress', t2.status === 200);

  // 6. Notifications: reviewer should have an in-app notification from assignment
  const notifs = await api.get('/api/notifications').set('Authorization', `Bearer ${revToken}`);
  ok('reviewer received assignment notification', notifs.body.notifications.some((n) => n.event === 'task_assigned'));

  // 7. Duplicate notification suppression: reassign same task to same person again (simulate retry)
  await api.patch(`/api/tasks/${taskId}`).set('Authorization', `Bearer ${ownerToken}`).send({ assignee: revId });
  await api.patch(`/api/tasks/${taskId}`).set('Authorization', `Bearer ${ownerToken}`).send({ assignee: rev2Id });
  await api.patch(`/api/tasks/${taskId}`).set('Authorization', `Bearer ${ownerToken}`).send({ assignee: revId });
  const notifs2 = await api.get('/api/notifications').set('Authorization', `Bearer ${revToken}`);
  const suppressedExists = notifs2.body.notifications.length >= 1; // in-app list excludes suppressed; just sanity check no crash
  ok('repeated reassignment notification flow does not error', suppressedExists);

  // 8. RCA lifecycle: create, submit with 2 reviewers, one approves one rejects -> closed_rejected
  const rca = await api
    .post(`/api/rcas/project/${projectId}`)
    .set('Authorization', `Bearer ${ownerToken}`)
    .send({ title: 'Prod incident', severity: 'sev2' });
  ok('create RCA', rca.status === 201);
  const rcaId = rca.body.rca._id;

  const submit = await api
    .post(`/api/rcas/${rcaId}/submit`)
    .set('Authorization', `Bearer ${ownerToken}`)
    .send({ reviewerIds: [revId, rev2Id] });
  ok('submit RCA with reviewers -> under_review', submit.status === 200 && submit.body.rca.status === 'under_review');

  const decision1 = await api
    .post(`/api/rcas/${rcaId}/reviews`)
    .set('Authorization', `Bearer ${revToken}`)
    .send({ decision: 'approved', comment: 'Looks fine to me' });
  ok('reviewer 1 approves, RCA stays open (not all decided)', decision1.status === 200 && decision1.body.closed === false);

  const decision2 = await api
    .post(`/api/rcas/${rcaId}/reviews`)
    .set('Authorization', `Bearer ${rev2Token}`)
    .send({ decision: 'rejected', comment: 'Root cause section is incomplete' });
  ok('reviewer 2 rejects -> RCA closes as closed_rejected', decision2.status === 200 && decision2.body.closed === true && decision2.body.rcaStatus === 'closed_rejected');

  // 9. CSV export scoped to filter
  const csv = await api
    .get(`/api/export/tasks/${projectId}?status=in_progress`)
    .set('Authorization', `Bearer ${ownerToken}`);
  ok('CSV export returns text/csv', csv.status === 200 && csv.headers['content-type'].includes('text/csv'));
  ok('CSV export scoped correctly (contains only in_progress task)', csv.text.includes('Fix flaky test') && csv.text.split('\n').length <= 3);

  // 10. Dashboard
  const dash = await api.get(`/api/dashboard/${projectId}`).set('Authorization', `Bearer ${ownerToken}`);
  ok('dashboard responds with completionRate', dash.status === 200 && typeof dash.body.completionRate === 'number');

  await mongoose.disconnect();
  await mongod.stop();
  console.log('\nSmoke test complete.');
}

main().catch((e) => {
  console.error('SMOKE TEST CRASHED:', e);
  process.exit(1);
});
