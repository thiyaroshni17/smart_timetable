const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
    userName:{
        type: String,
        required: true
    },
     userID:{
        type: String,
        required: true,
        unique: true
    },
    email:{
        type: String,
        required: true,
        unique: true
    },
    password:{
        type: String,
        required: true
    },
     userType:{
        type: String,
        required: true
    },
     verifyOTP:{
        type : String,
        default:''
    },
    veriftOTPexpireAt:{
        type: Number,
        default:0
    },
    ResetOTP:{
        type: String,
        default: ''
    },
    ResetOTPexpireAt:{
        type: Number,
        default: 0
    },
   
});
module.exports = mongoose.model('User', userSchema);

// userType: admin, faculty, student