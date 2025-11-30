// backend/models/solverClassroom.model.js
const mongoose = require('mongoose');

const TimeSlotSchema = new mongoose.Schema({
  name: { type: String, enum: ['morning','afternoon','general','part-time','custom'], required: true },
  start: { type: String, required: true }, // "HH:MM"
  end:   { type: String, required: true }
},{_id:false});

const BreakSchema = new mongoose.Schema({
  label: { type: String, required: true },
  start: { type: String, required: true },
  end:   { type: String, required: true }
},{_id:false});

const ClassroomSettingSchema = new mongoose.Schema({
  name: { type: String, required: true, index: true },
  description: { type: String, default: '' },

  // Hard constraints
  hard: {
    noFacultyOverlap: { type: Boolean, default: true },
    noStudentsClash:  { type: Boolean, default: true },
    roomFeatureMatch: { type: Boolean, default: true }, // theory/lab
    roomCapacityFit:  { type: Boolean, default: true },
    noRoomClashes:    { type: Boolean, default: true },
    multiPeriodContinuity: { type: Boolean, default: true },
    fixedPlacements:  { type: Boolean, default: true }
  },

  // Soft/config constraints
  preferredFacultySlots: { type: Boolean, default: true },
  periodsPerDay: { type: Number, default: 7, min: 1 },
  minutesPerPeriod: { type: Number, default: 50, min: 10 },
  timeSlots: { type: [TimeSlotSchema], default: [] },             // slot timing
  breaks: { type: [BreakSchema], default: [] },                   // how many + timing
  workloadPerFacultyPerDay: { type: Number, default: 4, min: 0 },
  labMinMaxPeriods: { min: {type:Number,default:1}, max:{type:Number,default:3} },
  subjectMinMaxPeriods: { min: {type:Number,default:1}, max:{type:Number,default:6} },
  preferredBlocks: { type: [String], default: [] },
  preferredCampuses: { type: [String], default: [] },
  fallbackStaff: { type: [String], default: ['Staff1','Staff2'] },

  // Ownership
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  createdByEmail: { type: String, required: true, index: true }
},{ timestamps: true });

module.exports = mongoose.model('SolverClassroom', ClassroomSettingSchema);
