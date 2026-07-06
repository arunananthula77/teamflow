require('dotenv').config();
const connectDB = require('../config/db');
const User = require('../models/User');
const Project = require('../models/Project');
const Task = require('../models/Task');
const RCA = require('../models/RCA');
const RCASection = require('../models/RCASection');

async function seed() {
  await connectDB();

  console.log('[seed] clearing existing demo data...');
  await Promise.all([User.deleteMany({}), Project.deleteMany({}), Task.deleteMany({}), RCA.deleteMany({}), RCASection.deleteMany({})]);

  const users = [];
  for (const u of [
    { name: 'Arun Kumar', email: 'arun@teamflow.dev' },
    { name: 'Priya Sharma', email: 'priya@teamflow.dev' },
    { name: 'Rahul Verma', email: 'rahul@teamflow.dev' },
  ]) {
    const user = new User({ name: u.name, email: u.email });
    await user.setPassword('password123');
    await user.save();
    users.push(user);
  }
  console.log('[seed] created users (password: password123 for all)');

  const project = await Project.create({
    name: 'TeamFlow Platform',
    description: 'Internal dogfood project for TeamFlow itself',
    key: 'TFL',
    createdBy: users[0]._id,
    members: [
      { user: users[0]._id, projectRole: 'owner' },
      { user: users[1]._id, projectRole: 'manager' },
      { user: users[2]._id, projectRole: 'contributor' },
    ],
  });
  console.log(`[seed] created project ${project.key}`);

  const taskDefs = [
    { title: 'Design ERD for core domain', status: 'done', priority: 'high', assignee: users[0]._id },
    { title: 'Build Kanban board component', status: 'in_progress', priority: 'high', assignee: users[1]._id },
    { title: 'Implement notification dedup logic', status: 'in_review', priority: 'medium', assignee: users[2]._id },
    { title: 'Wire up CSV export', status: 'todo', priority: 'low', assignee: users[1]._id },
    { title: 'Write RCA review-gate tests', status: 'backlog', priority: 'medium', assignee: null },
  ];
  const tasks = [];
  for (const t of taskDefs) {
    tasks.push(await Task.create({ ...t, project: project._id, createdBy: users[0]._id }));
  }
  console.log(`[seed] created ${tasks.length} tasks`);

  const rca = await RCA.create({
    project: project._id,
    title: 'Notification duplicate alert incident',
    severity: 'sev3',
    relatedTask: tasks[2]._id,
    createdBy: users[0]._id,
    status: 'draft',
    assignedReviewers: [users[1]._id, users[2]._id],
  });
  await Promise.all(
    ['timeline', 'contributing_factors', 'corrective_actions', 'preventive_measures'].map((type) =>
      RCASection.create({ rca: rca._id, type, content: '', updatedBy: users[0]._id })
    )
  );
  console.log(`[seed] created RCA "${rca.title}"`);

  console.log('[seed] done. Login as arun@teamflow.dev / password123');
  process.exit(0);
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});
