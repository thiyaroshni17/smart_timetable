const mongoose = require('mongoose');
 
const adminSchema = new mongoose.Schema({
    userName: { type: String, required: true },
    userID: { type: String, required: true, unique: true },
    email: { type: String, required: true, unique: true },
    phoneNo:{type: String, required: true},
    role:{type: String, required: true},
    accessibility:{type: String, required: true},
    createdAt:{type: Date , default:Date.now}
   
});

adminSchema.index({ userID: 1 }, { unique: true });
adminSchema.index({ email: 1 }, { unique: true, collation: { locale: 'en', strength: 2 } });

module.exports = mongoose.model('Admin', adminSchema);
