// models/todomodel.js
const mongoose = require('mongoose');
const { Schema, Types } = mongoose;

const todoSchema = new Schema(
  {
    owner: { type: Types.ObjectId, ref: 'User', required: true, index: true }, // who owns it
    text: { type: String, required: true },
    completed: { type: Boolean, default: false },
  },
  { timestamps: true }
);

// Helpful compound index for fast per-user lists
todoSchema.index({ owner: 1, createdAt: -1 });

module.exports = mongoose.model('Todo', todoSchema);

