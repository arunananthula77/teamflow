require('express-async-errors'); // lets thrown/rejected errors in async route handlers reach the error middleware below
const express = require('express');
const cors = require('cors');

const authRoutes = require('./routes/authRoutes');
const projectRoutes = require('./routes/projectRoutes');
const taskRoutes = require('./routes/taskRoutes');
const rcaRoutes = require('./routes/rcaRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const miscRoutes = require('./routes/miscRoutes');

const app = express();

app.use(cors({ origin: process.env.CLIENT_ORIGIN || '*' }));
app.use(express.json({ limit: '2mb' }));

app.get('/api/health', (req, res) => res.json({ ok: true, service: 'teamflow-api' }));

app.use('/api/auth', authRoutes);
app.use('/api/projects', projectRoutes);
app.use('/api/tasks', taskRoutes);
app.use('/api/rcas', rcaRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api', miscRoutes);

// Central error handler - keeps controllers free of repetitive try/catch by
// letting async errors bubble here via the wrapper in utils/asyncHandler.
app.use((err, req, res, next) => {
  console.error(err);
  res.status(err.status || 500).json({ error: err.message || 'Internal server error' });
});

module.exports = app;
