// backend/models/solverExam.model.js
const mongoose = require('mongoose');

const SessionSchema = new mongoose.Schema({
  name: { type: String, required: true },   // morning/afternoon/etc.
  start: { type: String, required: true },
  end:   { type: String, required: true }
},{_id:false});

const ExamSettingSchema = new mongoose.Schema({
  name: { type: String, required: true, index: true },
  description: { type: String, default: '' },

  // Hard constraints
  hard: {
    studentNoOverlap: { type: Boolean, default: true },
    roomCapacityLayout: { type: Boolean, default: true },
    invigilatorCoverage: { type: Boolean, default: true },
    examWindowOnly: { type: Boolean, default: true },
    contiguousDuration: { type: Boolean, default: true },
    honorFixedPapers: { type: Boolean, default: true }
  },

  // Soft constraints
  soft: {
    examSpacing: { type: Number, default: 10 },
    dailyExamCap: { type: Number, default: 8 },
    timeOfDayPreference: { type: Number, default: 5 },
    roomStabilityByPaper: { type: Number, default: 6 },
    invigilatorFairness: { type: Number, default: 6 },
    minimizeChanges: { type: Number, default: 9 }
  },

  sessions: { type: [SessionSchema], default: [] },

  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  createdByEmail: { type: String, required: true, index: true }
},{ timestamps: true });

module.exports = mongoose.model('SolverExam', ExamSettingSchema);
