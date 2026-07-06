const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ['admin', 'member'], default: 'member' },

    // Global per-user preferences (theme is per-user; view preference is per-user PER PROJECT,
    // so that lives on ProjectMember instead - see Project.members)
    theme: { type: String, enum: ['light', 'dark'], default: 'light' },
    emailOptOut: { type: Boolean, default: false },
  },
  { timestamps: true }
);

userSchema.methods.setPassword = async function (plain) {
  this.passwordHash = await bcrypt.hash(plain, 10);
};

userSchema.methods.comparePassword = function (plain) {
  return bcrypt.compare(plain, this.passwordHash);
};

userSchema.methods.toSafeJSON = function () {
  return {
    id: this._id,
    name: this.name,
    email: this.email,
    role: this.role,
    theme: this.theme,
    emailOptOut: this.emailOptOut,
  };
};

module.exports = mongoose.model('User', userSchema);
