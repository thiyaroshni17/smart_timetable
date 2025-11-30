// backend/models/solverReschedule.model.js
const mongoose = require('mongoose');

const RescheduleSettingSchema = new mongoose.Schema({
  name: { type: String, required: true, index: true },
  description: { type: String, default: '' },

  keepTeacherTimes: { type: Number, default: 8 },
  keepRoomAssignments: { type: Number, default: 7 },
  keepDayOfWeek: { type: Number, default: 6 },
  allowMoveWithinSlot: { type: Boolean, default: true },
  freezeFixedPlacements: { type: Boolean, default: true },
  maxChanges: { type: Number, default: 9999 },

  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  createdByEmail: { type: String, required: true, index: true }
},{ timestamps: true });

module.exports = mongoose.model('SolverReschedule', RescheduleSettingSchema);
