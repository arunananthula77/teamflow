const mongoose = require('mongoose');
const { TASK_STATUSES, TASK_PRIORITIES } = require('../utils/constants');

const taskSchema = new mongoose.Schema(
  {
    project: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', required: true, index: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    status: { type: String, enum: TASK_STATUSES, default: 'backlog' },
    priority: { type: String, enum: TASK_PRIORITIES, default: 'medium' },
    assignee: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    dueDate: { type: Date, default: null },

    // Supports tasks tracked "across more than one project": a task's
    // canonical home is `project`, but `linkedProjects` lets it also surface
    // on other projects' boards (e.g. a shared platform task) without
    // duplicating the row or forking its state.
    linkedProjects: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Project' }],

    parentTask: { type: mongoose.Schema.Types.ObjectId, ref: 'Task', default: null },

    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

taskSchema.index({ project: 1, status: 1 });
taskSchema.index({ assignee: 1 });
taskSchema.index({ dueDate: 1 });

module.exports = mongoose.model('Task', taskSchema);
