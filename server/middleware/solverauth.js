// backend/controllers/solverAuth.util.js
const bcrypt = require('bcryptjs');
const User = require('../models/usermodel');

exports.verifyOwner = async (email, password) => {
  const u = await User.findOne({ email: String(email).toLowerCase() });
  if (!u) return null;
  const ok = await bcrypt.compare(password, u.password);
  return ok ? u : null;
};
