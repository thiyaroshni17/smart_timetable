// controllers/usercontroller.js
const express = require('express');
const bcrypt = require('bcryptjs');
require('dotenv').config();
const jwt = require('jsonwebtoken');
const transport = require('../database/nodemailer.js');

const usermodel = require('../models/usermodel');
const adminmodel = require('../models/adminmodel.js');
const mongoose = require('mongoose');
const multer = require('multer');
const { parse } = require('csv-parse/sync');

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

function flexModel(collection) {
  const key = `Flex_${collection}`;
  try {
    return mongoose.model(key);
  } catch {
    const schema = new mongoose.Schema({}, { strict: false, collection });
    return mongoose.model(key, schema, collection);
  }
}

function pickKey(doc) {
  const keys = [
    'facultyID',
    'studentID',
    'roomID',
    'courseID',
    'timeslotID',
    'subjectID',
    'email',
    'userID',
    'id',
    '_id',
  ];
  for (const k of keys) {
    if (doc[k] != null && String(doc[k]).trim() !== '') return k;
  }
  return null;
}

// ---------------- Admin ----------------
        

// GET /admin/data/admins
const listAdmins = async (req, res) => {
  try {
    const list = await adminmodel.find({}).sort({ createdAt: -1 });
    return res.json({ success: true, data: list });
  } catch (e) {
    return res.status(500).json({ success: false, message: e.message || 'Server error' });
  }
};

// POST /addadmin  (safe: does NOT sign in the new admin)
const addadmin = async (req, res) => {
  const { userName, userID, email, phoneno, password, role, accessibility } = req.body || {};
  if (!userName || !userID || !email || !phoneno || !password || !role || !accessibility) {
    return res.json({ success: false, message: 'All fields are required' });
  }

  const lcEmail = String(email).trim().toLowerCase();

  const session = await mongoose.startSession();
  session.startTransaction();
  try {
    // Duplicate checks in User (by email, userID) and Admin (by email, userID)
    const uEmail = await usermodel.findOne({ email: lcEmail }).session(session);
    if (uEmail) throw new Error('Email already exists');
    const uId = await usermodel.findOne({ userID }).session(session);
    if (uId) throw new Error(`UserID already exists (${uId.userType || 'user'})`);

    const aEmail = await adminmodel.findOne({ email: lcEmail }).session(session);
    if (aEmail) throw new Error('Email already exists (admin)');
    const aId = await adminmodel.findOne({ userID }).session(session);
    if (aId) throw new Error('UserID already exists (admin)');

    const hashed = await bcrypt.hash(String(password), 10);

    // Create User (base) and Admin (profile) together
    const userDoc = await usermodel.create([{
      userName,
      userID,
      email: lcEmail,
      password: hashed,
      userType: 'admin',
      phoneno
    }], { session });

    await adminmodel.create([{
      userName,
      userID,
      email: lcEmail,
      phoneNo: String(phoneno),
      role,
      accessibility
    }], { session });

    
    const mail ={
       from: process.env.SENDER_EMAIL,
      to: email,
    subject: `🔐 Admin Account Created - Welcome to Smart Timetable Management`,
    html: `
    <!DOCTYPE html>
    <html lang="en">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Admin Account Created - Smart Timetable</title>
        <style>
            body {
                font-family: 'Arial', sans-serif;
                line-height: 1.6;
                color: #333;
                max-width: 600px;
                margin: 0 auto;
                padding: 20px;
                background-color: #f4f4f4;
            }
            .container {
                background-color: #ffffff;
                padding: 30px;
                border-radius: 10px;
                box-shadow: 0 0 20px rgba(0,0,0,0.1);
            }
            .header {
                text-align: center;
                margin-bottom: 30px;
                padding-bottom: 20px;
                border-bottom: 3px solid #dc3545;
            }
            .logo {
                font-size: 28px;
                font-weight: bold;
                color: #dc3545;
                margin-bottom: 10px;
            }
            .admin-badge {
                background: linear-gradient(135deg, #dc3545, #c82333);
                color: white;
                padding: 8px 20px;
                border-radius: 25px;
                font-size: 14px;
                font-weight: bold;
                display: inline-block;
                margin-bottom: 15px;
            }
            .welcome-text {
                font-size: 18px;
                color: #2c3e50;
                margin-bottom: 20px;
            }
            .credentials-box {
                background: linear-gradient(135deg, #f8f9fa, #e9ecef);
                border: 2px solid #dc3545;
                border-radius: 10px;
                padding: 25px;
                margin: 20px 0;
                position: relative;
            }
            .credentials-title {
                color: #dc3545;
                font-size: 20px;
                font-weight: bold;
                margin-bottom: 20px;
                text-align: center;
            }
            .credential-item {
                display: flex;
                margin-bottom: 15px;
                padding: 12px;
                background-color: #ffffff;
                border-radius: 8px;
                border-left: 4px solid #dc3545;
                box-shadow: 0 2px 4px rgba(0,0,0,0.1);
            }
            .credential-label {
                font-weight: bold;
                color: #2c3e50;
                min-width: 120px;
            }
            .credential-value {
                color: #495057;
                font-family: 'Courier New', monospace;
                background-color: #f8f9fa;
                padding: 8px 12px;
                border-radius: 5px;
                flex: 1;
                margin-left: 10px;
                border: 1px solid #dee2e6;
            }
            .security-alert {
                background: linear-gradient(135deg, #fff3cd, #ffeaa7);
                border: 2px solid #ffc107;
                border-radius: 10px;
                padding: 20px;
                margin: 25px 0;
                position: relative;
            }
            .security-icon {
                color: #856404;
                font-size: 24px;
                margin-right: 12px;
            }
            .admin-privileges {
                background: linear-gradient(135deg, #d1ecf1, #bee5eb);
                border-radius: 10px;
                padding: 20px;
                margin: 20px 0;
                border-left: 5px solid #17a2b8;
            }
            .privilege-item {
                margin-bottom: 8px;
                padding-left: 20px;
                position: relative;
            }
            .privilege-item:before {
                content: "⚡";
                position: absolute;
                left: 0;
                color: #17a2b8;
            }
            .cta-button {
                display: inline-block;
                background: linear-gradient(135deg, #dc3545, #c82333);
                color: white;
                padding: 15px 35px;
                text-decoration: none;
                border-radius: 8px;
                font-weight: bold;
                margin: 20px 0;
                text-align: center;
                box-shadow: 0 4px 8px rgba(0,0,0,0.2);
                transition: all 0.3s ease;
            }
            .footer {
                text-align: center;
                margin-top: 30px;
                padding-top: 20px;
                border-top: 2px solid #e9ecef;
                color: #6c757d;
                font-size: 14px;
            }
            .support-info {
                background-color: #f8f9fa;
                padding: 20px;
                border-radius: 8px;
                margin-top: 20px;
                border: 1px solid #dee2e6;
            }
            .confidential-banner {
                background: #dc3545;
                color: white;
                text-align: center;
                padding: 10px;
                border-radius: 5px;
                font-weight: bold;
                margin-bottom: 20px;
            }
        </style>
    </head>
    <body>
        <div class="container">
            <div class="confidential-banner">
                🔒 CONFIDENTIAL - ADMIN ACCESS CREDENTIALS
            </div>
            
            <div class="header">
                <div class="logo">🛡️ Smart Timetable</div>
                <div class="admin-badge">ADMINISTRATOR ACCESS</div>
                <h1 style="color: #2c3e50; margin: 0;">Admin Account Created</h1>
            </div>
            
            <div class="welcome-text">
                <p>Dear <strong>${userName}</strong>,</p>
                <p>Your administrator account has been successfully created for the Smart Timetable Management System. You now have full administrative privileges to manage the platform.</p>
            </div>

            <div class="credentials-box">
                <div class="credentials-title">🔐 Administrator Credentials</div>
                
                <div class="credential-item">
                    <span class="credential-label">📧 Admin Email:</span>
                    <span class="credential-value">${lcEmail}</span>
                </div>
                
                <div class="credential-item">
                    <span class="credential-label">🆔 Admin ID:</span>
                    <span class="credential-value">${userID}</span>
                </div>
                
                <div class="credential-item">
                    <span class="credential-label">🔑 Password:</span>
                    <span class="credential-value">${password}</span>
                </div>

                <div class="credential-item">
                    <span class="credential-label">🏫 Role:</span>
                    <span class="credential-value">${role}</span>
                </div>

                <div class="credential-item">
                    <span class="credential-label">🛡️ Accessibility:</span>
                    <span class="credential-value">${accessibility}</span>
                </div>
            </div>

            <div class="security-alert">
                <p><span class="security-icon">🚨</span><strong>CRITICAL SECURITY NOTICE:</strong></p>
                <ul style="margin: 10px 0; padding-left: 20px;">
                    <li><strong>Keep these credentials absolutely confidential</strong></li>
                    <li><strong>Never share your admin access with unauthorized personnel</strong></li>
                    <li><strong>Change your password immediately after first login</strong></li>
                    <li><strong>Use a strong, unique password for enhanced security</strong></li>
                    <li><strong>Enable two-factor authentication if available</strong></li>
                </ul>
            </div>

            <div class="admin-privileges">
                <h3 style="color: #2c3e50; margin-top: 0;">⚡ Your Administrative Privileges</h3>
                <div class="privilege-item">Manage all student and faculty accounts</div>
                <div class="privilege-item">Create and modify timetables system-wide</div>
                <div class="privilege-item">Access comprehensive system analytics</div>
                <div class="privilege-item">Configure system settings and permissions</div>
                <div class="privilege-item">Generate reports and export data</div>
                <div class="privilege-item">Monitor system performance and usage</div>
                <div class="privilege-item">Manage department and course configurations</div>
            </div>

            <div style="text-align: center;">
                <a href="${process.env.FRONTEND_URL}/admin-login" class="cta-button">Access Admin Dashboard</a>
            </div>

            <div class="support-info">
                <h4 style="color: #2c3e50; margin-top: 0;">🎯 Administrative Support</h4>
                <p><strong>For technical assistance or admin-related queries:</strong></p>
                <p>📧 Admin Support: admin-support@smarttimetable.edu<br>
                📱 Priority Helpline: +91-XXXX-XXXXX (24/7)<br>
                💬 Admin Portal: Access help section in dashboard<br>
                📚 Documentation: Available in admin resources section</p>
                
                <p style="margin-top: 15px; padding: 10px; background-color: #e7f3ff; border-radius: 5px;">
                    <strong>Note:</strong> As an administrator, you have priority support access with dedicated technical assistance.
                </p>
            </div>

            <div class="footer">
                <p><strong>Welcome to the Smart Timetable Administrative Team!</strong></p>
                <p style="color: #dc3545; font-weight: bold;">This email contains sensitive administrative credentials - Handle with utmost care</p>
                <p>This is an automated security notification. Please do not reply to this message.</p>
                <p>&copy; ${new Date().getFullYear()} Smart Timetable System. All rights reserved.</p>
            </div>
        </div>
    </body>
    </html>
    `,
    text: `
    CONFIDENTIAL - ADMIN ACCESS CREDENTIALS
    
    Smart Timetable - Administrator Account Created
    
    Dear ${userName},
    
    Your administrator account has been successfully created for the Smart Timetable Management System.
    
    ADMINISTRATOR CREDENTIALS:
    - Admin Email: ${lcEmail}
    - Admin ID: ${userID}
    - Password: ${password}
    
    CRITICAL SECURITY NOTICE:
    - Keep these credentials absolutely confidential
    - Never share your admin access with unauthorized personnel
    - Change your password immediately after first login
    - Use a strong, unique password for enhanced security
    
    YOUR ADMINISTRATIVE PRIVILEGES:
    - Manage all student and faculty accounts
    - Create and modify timetables system-wide
    - Access comprehensive system analytics
    - Configure system settings and permissions
    - Generate reports and export data
    - Monitor system performance and usage
    
    Admin Support: admin-support@smarttimetable.edu
    Priority Helpline: +91-XXXX-XXXXX (24/7)
    
    This email contains sensitive administrative credentials - Handle with utmost care.
    
    Welcome to the Smart Timetable Administrative Team!
    `



    }
   await transport.sendMail(mail);
   await session.commitTransaction();
    session.endSession();
    return res.json({ success: true, message: 'Admin account created successfully', id: userDoc[0]._id });
  } catch (err) {
    await session.abortTransaction();
    session.endSession();
    if (err?.code === 11000) {
      // Handle stale/wrong indexes gracefully (e.g., unique on ID instead of userID)
      console.log(err)
      return res.json({ success: false, message: 'Duplicate key (email or userID). Check indexes.' });
    }
    return res.status(500).json({ success: false, message: err?.message || 'Server error' });
  }
};

// PUT /admin/data/admins/:id
const updateAdmin = async (req, res) => {
  try {
    const { id } = req.params;
    const updates = {};
    if (typeof req.body.userName === 'string') updates.userName = req.body.userName.trim();
    if (typeof req.body.email === 'string') updates.email = req.body.email.trim().toLowerCase();
    if (typeof req.body.phoneNo === 'string') updates.phoneNo = req.body.phoneNo.trim();
    if (typeof req.body.role === 'string') updates.role = req.body.role.trim();
    if (typeof req.body.accessibility === 'string') updates.accessibility = req.body.accessibility.trim();

    // Update Admin profile
    const adm = await adminmodel.findByIdAndUpdate(id, updates, { new: true });
    if (!adm) return res.status(404).json({ success: false, message: 'Admin not found' });

    // Keep base User in sync for fields we mirror
    const userUpdates = {};
    if (updates.userName) userUpdates.userName = updates.userName;
    if (updates.email) userUpdates.email = updates.email;
    if (updates.phoneNo) userUpdates.phoneno = updates.phoneNo;

    if (Object.keys(userUpdates).length) {
      await User.findOneAndUpdate({ userID: adm.userID }, userUpdates, { new: false });
    }

    return res.json({ success: true, data: adm });
  } catch (e) {
    if (e?.code === 11000) return res.json({ success: false, message: 'Duplicate email/userID' });
    return res.status(500).json({ success: false, message: e.message || 'Server error' });
  }
};


function ciEq(value) {
  if (!value) return null;
  const esc = String(value).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`^${esc}$`, 'i');
}

const deleteAdmin = async (req, res) => {
  const { collection, id } = req.params;   // supports DELETE /admindata/:collection/:id
  const col = String(collection || '').toLowerCase();

  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    let primaryDeleted = 0;
    let userDeleted = 0;

    if (col === 'admins') {
      // 1) Load the admin
      const adminDoc = await adminmodel.findById(id).session(session);
      if (!adminDoc) {
        await session.abortTransaction();
        session.endSession();
        return res.status(404).json({ success:false, message:'Admin not found' });
      }

      // 2) Delete the linked user (prefer userRef, else by userID/email)
      const or = [];
      if (adminDoc.userRef) or.push({ _id: adminDoc.userRef });
      if (adminDoc.userID) or.push({ userID: String(adminDoc.userID).trim() });
      if (adminDoc.email) {
        const em = String(adminDoc.email).trim();
        or.push({ email: em.toLowerCase() });
        or.push({ email: ciEq(em) });
      }
      if (or.length) {
        const ur = await usermodel.deleteOne({ $or: or }).session(session);
        userDeleted = ur?.deletedCount || 0;
      }

      // 3) Delete the admin itself
      const ar = await adminmodel.deleteOne({ _id: id }).session(session);
      primaryDeleted = ar?.deletedCount || 0;

    } else {
      // generic delete for other collections (kept as-is)
      const Flex = (()=>{ try{ return mongoose.model(`Flex_${collection}`); }catch(e){ return mongoose.model(`Flex_${collection}`, new mongoose.Schema({}, { strict:false }), collection);} })();
      const exists = await Flex.findById(id).session(session);
      if (!exists) {
        await session.abortTransaction();
        session.endSession();
        return res.status(404).json({ success:false, message:'Document not found' });
      }
      const dr = await Flex.deleteOne({ _id: id }).session(session);
      primaryDeleted = dr?.deletedCount || 0;
    }

    await session.commitTransaction();
    session.endSession();

    return res.json({
      success:true,
      message: col==='admins' ? 'Admin and linked user deleted' : 'Document deleted',
      meta: { primaryDeleted, userDeleted }
    });
  } catch (err) {
    await session.abortTransaction();
    session.endSession();
    return res.status(500).json({ success:false, message: err.message || 'Delete failed' });
  }
};




const adminlogin = async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.json({ success: false, message: 'email and password are required' });
  }
  try {
    const user = await usermodel.findOne({ email, userType: 'admin' });
    if (!user) return res.json({ success: false, message: 'Invalid credentials' });
    const ok = await bcrypt.compare(password, user.password);
    if (!ok) return res.json({ success: false, message: 'Invalid password' });

    const token = jwt.sign({ id: user._id }, process.env.JWT_PASS);
    res.cookie('token', token, {
      httpOnly: true,
      secure: process.env.SECURE === 'production',
      sameSite: process.env.SECURE === 'production' ? 'none' : 'strict',
    });
    return res.json({ success: true, message: 'Admin login successful' });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Server error' });
  }
};

// ---------------- Faculty (checks: user exists + facultyID in uploaded DB) ----------------

const facultyregister = async (req, res) => {
  const { userName, facultyID, email, password } = req.body;
  if (!userName || !facultyID || !email || !password) {
    return res.json({ success: false, message: 'Name, Faculty ID, email, and password are required' });
  }
  try {
    if (await usermodel.findOne({ userID: facultyID })) {
      return res.json({ success: false, message: 'Faculty ID already registered' });
    }
    if (await usermodel.findOne({ email })) {
      return res.json({ success: false, message: 'Email already registered' });
    }

    const FacultyData = flexModel('faculty');
    const facultyRecord = await FacultyData.findOne({ facultyID });
    if (!facultyRecord) {
      return res.json({ success: false, message: 'Faculty ID not found in institute records' });
    }

    const hashed = await bcrypt.hash(password, 10);
    const newUser = await usermodel.create({
      userName: facultyRecord.name || userName,
      userID: facultyID,
      email,
      password: hashed,
      userType: 'faculty',
      phoneno: facultyRecord.phoneNo,
    });

    

    const token = jwt.sign({ id: newUser._id }, process.env.JWT_PASS);
    res.cookie('token', token, {
      httpOnly: true,
      secure: process.env.SECURE === 'production',
      sameSite: process.env.SECURE === 'production' ? 'none' : 'strict',
    });

    const mail = {
      from: process.env.SENDER_EMAIL,
      to: email,
      subject: `🎓 Welcome Professor ${facultyRecord.name} - Smart Timetable Faculty Portal`,
    html: `
    <!DOCTYPE html>
    <html lang="en">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Faculty Account Created - Smart Timetable</title>
        <style>
            body {
                font-family: 'Georgia', serif;
                line-height: 1.6;
                color: #333;
                max-width: 600px;
                margin: 0 auto;
                padding: 20px;
                background-color: #f8f9fa;
            }
            .container {
                background-color: #ffffff;
                padding: 35px;
                border-radius: 12px;
                box-shadow: 0 0 25px rgba(0,0,0,0.1);
                border-top: 5px solid #6f42c1;
            }
            .header {
                text-align: center;
                margin-bottom: 35px;
                padding-bottom: 25px;
                border-bottom: 3px solid #6f42c1;
            }
            .logo {
                font-size: 30px;
                font-weight: bold;
                color: #6f42c1;
                margin-bottom: 10px;
            }
            .faculty-badge {
                background: linear-gradient(135deg, #6f42c1, #5a32a3);
                color: white;
                padding: 10px 25px;
                border-radius: 25px;
                font-size: 14px;
                font-weight: bold;
                display: inline-block;
                margin-bottom: 15px;
            }
            .welcome-text {
                font-size: 18px;
                color: #2c3e50;
                margin-bottom: 25px;
                line-height: 1.7;
            }
            .credentials-box {
                background: linear-gradient(135deg, #f8f7ff, #ede7ff);
                border: 2px solid #6f42c1;
                border-radius: 12px;
                padding: 28px;
                margin: 25px 0;
                position: relative;
            }
            .credentials-title {
                color: #6f42c1;
                font-size: 22px;
                font-weight: bold;
                margin-bottom: 20px;
                text-align: center;
            }
            .credential-item {
                display: flex;
                margin-bottom: 18px;
                padding: 14px;
                background-color: #ffffff;
                border-radius: 8px;
                border-left: 4px solid #6f42c1;
                box-shadow: 0 2px 6px rgba(0,0,0,0.08);
            }
            .credential-label {
                font-weight: bold;
                color: #2c3e50;
                min-width: 130px;
            }
            .credential-value {
                color: #495057;
                font-family: 'Courier New', monospace;
                background-color: #f8f9fa;
                padding: 8px 15px;
                border-radius: 6px;
                flex: 1;
                margin-left: 10px;
                border: 1px solid #dee2e6;
            }
            .security-notice {
                background: linear-gradient(135deg, #fff8e1, #ffecb3);
                border: 2px solid #ffa726;
                border-radius: 10px;
                padding: 22px;
                margin: 25px 0;
                position: relative;
            }
            .security-icon {
                color: #f57c00;
                font-size: 22px;
                margin-right: 12px;
            }
            .faculty-features {
                background: linear-gradient(135deg, #e8f5e8, #c8e6c9);
                border-radius: 10px;
                padding: 25px;
                margin: 25px 0;
                border-left: 5px solid #4caf50;
            }
            .feature-item {
                margin-bottom: 10px;
                padding-left: 25px;
                position: relative;
                font-size: 15px;
            }
            .feature-item:before {
                content: "📚";
                position: absolute;
                left: 0;
                color: #4caf50;
            }
            .cta-button {
                display: inline-block;
                background: linear-gradient(135deg, #6f42c1, #5a32a3);
                color: white;
                padding: 16px 40px;
                text-decoration: none;
                border-radius: 8px;
                font-weight: bold;
                margin: 25px 0;
                text-align: center;
                box-shadow: 0 4px 12px rgba(111, 66, 193, 0.3);
                transition: all 0.3s ease;
            }
            .academic-welcome {
                background: linear-gradient(135deg, #e3f2fd, #bbdefb);
                padding: 20px;
                border-radius: 10px;
                margin: 20px 0;
                border-left: 5px solid #2196f3;
                font-style: italic;
            }
            .footer {
                text-align: center;
                margin-top: 35px;
                padding-top: 25px;
                border-top: 2px solid #e9ecef;
                color: #6c757d;
                font-size: 14px;
            }
            .support-info {
                background-color: #f8f9fa;
                padding: 22px;
                border-radius: 10px;
                margin-top: 25px;
                border: 1px solid #dee2e6;
            }
            .academic-title {
                color: #6f42c1;
                font-weight: bold;
                font-size: 16px;
            }
        </style>
    </head>
    <body>
        <div class="container">
            <div class="header">
                <div class="logo">🏛️ Smart Timetable</div>
                <div class="faculty-badge">FACULTY PORTAL ACCESS</div>
                <h1 style="color: #2c3e50; margin: 0;">Faculty Account Activated</h1>
            </div>
            
            <div class="academic-welcome">
                <p style="margin: 0; font-size: 16px; color: #1565c0;">
                    <strong>"Excellence in education begins with seamless academic management"</strong>
                </p>
            </div>
            
            <div class="welcome-text">
                <p>Dear <span class="academic-title">${facultyRecord.name}</span>,</p>
                <p>We are honored to welcome you to the Smart Timetable Faculty Portal. Your faculty account has been successfully created, providing you with comprehensive tools to manage your academic schedule, courses, and student interactions efficiently.</p>
                <p>As an esteemed member of our academic community, you now have access to our advanced timetable management system designed specifically for faculty needs.</p>
            </div>

            <div class="credentials-box">
                <div class="credentials-title">🎓 Faculty Portal Credentials</div>
                
                <div class="credential-item">
                    <span class="credential-label">📧 Faculty Email:</span>
                    <span class="credential-value">${email}</span>
                </div>
                
                <div class="credential-item">
                    <span class="credential-label">🆔 Faculty ID:</span>
                    <span class="credential-value">${facultyID}</span>
                </div>
                
                <div class="credential-item">
                    <span class="credential-label">🔐 Password:</span>
                    <span class="credential-value">${password}</span>
                </div>
            </div>

            <div class="security-notice">
                <p><span class="security-icon">🔒</span><strong>Security & Privacy Guidelines:</strong></p>
                <ul style="margin: 15px 0; padding-left: 25px;">
                    <li><strong>Maintain strict confidentiality</strong> of your login credentials</li>
                    <li><strong>Never share your faculty access</strong> with students or unauthorized personnel</li>
                    <li><strong>Update your password</strong> after your first successful login</li>
                    <li><strong>Use a secure, unique password</strong> to protect sensitive academic data</li>
                    <li><strong>Log out properly</strong> after each session, especially on shared computers</li>
                </ul>
            </div>

            <div class="faculty-features">
                <h3 style="color: #2c3e50; margin-top: 0;">📋 Your Faculty Portal Features</h3>
                <div class="feature-item">View and manage your complete teaching schedule</div>
                <div class="feature-item">Access detailed course and subject information</div>
                <div class="feature-item">Monitor student enrollment and attendance</div>
                <div class="feature-item">Coordinate with other faculty members</div>
                <div class="feature-item">Generate academic reports and analytics</div>
                <div class="feature-item">Manage office hours and availability</div>
                <div class="feature-item">Access institutional academic calendar</div>
                <div class="feature-item">Update course materials and announcements</div>
            </div>

            <div style="text-align: center;">
                <a href="${process.env.FRONTEND_URL}/faculty-login" class="cta-button">Access Faculty Portal</a>
            </div>

            <div class="support-info">
                <h4 style="color: #2c3e50; margin-top: 0;">🎯 Faculty Support Services</h4>
                <p><strong>Dedicated support for our academic staff:</strong></p>
                
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 15px; margin: 15px 0;">
                    <div>
                        <p><strong>📧 Faculty Help Desk:</strong><br>faculty-support@smarttimetable.edu</p>
                        <p><strong>📱 Academic Helpline:</strong><br>+91-XXXX-XXXXX</p>
                    </div>
                    <div>
                        <p><strong>🕒 Support Hours:</strong><br>Monday - Friday, 8:00 AM - 8:00 PM</p>
                        <p><strong>💬 Live Chat:</strong><br>Available in faculty portal</p>
                    </div>
                </div>
                
                <div style="background-color: #e8f4fd; padding: 15px; border-radius: 6px; margin-top: 15px;">
                    <p style="margin: 0; font-size: 14px; color: #1565c0;">
                        <strong>Quick Start:</strong> Visit our faculty orientation guide in the portal for a comprehensive introduction to all features and best practices.
                    </p>
                </div>
            </div>

            <div class="footer">
                <p><strong>Welcome to the Smart Timetable Academic Community!</strong></p>
                <p>We're committed to supporting your teaching excellence through innovative technology.</p>
                <p style="color: #6f42c1; font-weight: bold;">This email contains your faculty access credentials - Please keep secure</p>
                <p>This is an automated notification. Please do not reply to this message.</p>
                <p>&copy; ${new Date().getFullYear()} Smart Timetable System. Empowering Academic Excellence.</p>
            </div>
        </div>
    </body>
    </html>
    `,
    text: `
    Smart Timetable - Faculty Portal Access
    
    Dear ${facultyRecord.name},
    
    Welcome to the Smart Timetable Faculty Portal! Your faculty account has been successfully created.
    
    FACULTY PORTAL CREDENTIALS:
    - Faculty Email: ${email}
    - Faculty ID: ${facultyID}
    - Password: ${password}
    
    SECURITY GUIDELINES:
    - Maintain strict confidentiality of your login credentials
    - Never share your faculty access with unauthorized personnel
    - Update your password after your first login
    - Use a secure, unique password to protect academic data
    - Log out properly after each session
    
    YOUR FACULTY PORTAL FEATURES:
    - View and manage your complete teaching schedule
    - Access detailed course and subject information
    - Monitor student enrollment and attendance
    - Coordinate with other faculty members
    - Generate academic reports and analytics
    - Manage office hours and availability
    - Access institutional academic calendar
    
    FACULTY SUPPORT:
    Email: faculty-support@smarttimetable.edu
    Phone: +91-XXXX-XXXXX
    Hours: Monday - Friday, 8:00 AM - 8:00 PM
    
    We're committed to supporting your teaching excellence through innovative technology.
    
    Welcome to the Smart Timetable Academic Community!
    `
    };
    await transport.sendMail(mail);

    return res.json({ success: true, message: 'Faculty account created successfully' });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Server error' });
  }
};

const facultylogin = async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.json({ success: false, message: 'Email and password are required' });
  try {
    const user = await usermodel.findOne({ email, userType: 'faculty' });
    if (!user) return res.json({ success: false, message: 'Invalid credentials' });
    const ok = await bcrypt.compare(password, user.password);
    if (!ok) return res.json({ success: false, message: 'Invalid password' });

    const token = jwt.sign({ id: user._id }, process.env.JWT_PASS);
    res.cookie('token', token, {
      httpOnly: true,
      secure: process.env.SECURE === 'production',
      sameSite: process.env.SECURE === 'production' ? 'none' : 'strict',
    });
    return res.json({ success: true, message: 'Faculty login successful' });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Server error' });
  }
};

// ---------------- Students (checks: user exists + studentID in uploaded DB) ----------------

const studentregister = async (req, res) => {
  const { userName, studentID, email, password } = req.body;
  if (!userName || !studentID || !email || !password) {
    return res.json({ success: false, message: 'Name, Student ID, email, and password are required' });
  }
  try {
    if (await usermodel.findOne({ userID: studentID })) {
      return res.json({ success: false, message: 'Student ID already registered' });
    }
    if (await usermodel.findOne({ email })) {
      return res.json({ success: false, message: 'Email already registered' });
    }

    const StudentData = flexModel('students');
    const studentRecord = await StudentData.findOne({ studentID });
    if (!studentRecord) {
      return res.json({ success: false, message: 'Student ID not found in system records' });
    }

    const currentYear = new Date().getFullYear();
    const enrollmentYear = Number(studentRecord.enrollmentYear) || currentYear;
    const yearsPassed = currentYear - enrollmentYear;
    const currentSemester = Math.min(yearsPassed * 2 + (new Date().getMonth() >= 6 ? 2 : 1), 8);

    const hashed = await bcrypt.hash(password, 10);
    const newUser = await usermodel.create({
      userName: studentRecord.name || userName,
      userID: studentID,
      email,
      password: hashed,
      userType: 'student',
      phoneno: studentRecord.phoneNo,
    });


    const token = jwt.sign({ id: newUser._id }, process.env.JWT_PASS);
    res.cookie('token', token, {
      httpOnly: true,
      secure: process.env.SECURE === 'production',
      sameSite: process.env.SECURE === 'production' ? 'none' : 'strict',
    });

    const mail = {
      from: process.env.SENDER_EMAIL,
      to: email,
      subject: `🎓 Welcome to Smart Timetable - Account Created Successfully!`,
    html: `
    <!DOCTYPE html>
    <html lang="en">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Welcome to Smart Timetable</title>
        <style>
            body {
                font-family: 'Arial', sans-serif;
                line-height: 1.6;
                color: #333;
                max-width: 600px;
                margin: 0 auto;
                padding: 20px;
                background-color: #f4f4f4;
            }
            .container {
                background-color: #ffffff;
                padding: 30px;
                border-radius: 10px;
                box-shadow: 0 0 20px rgba(0,0,0,0.1);
            }
            .header {
                text-align: center;
                margin-bottom: 30px;
                padding-bottom: 20px;
                border-bottom: 3px solid #4CAF50;
            }
            .logo {
                font-size: 28px;
                font-weight: bold;
                color: #4CAF50;
                margin-bottom: 10px;
            }
            .welcome-text {
                font-size: 18px;
                color: #2c3e50;
                margin-bottom: 20px;
            }
            .credentials-box {
                background-color: #f8f9fa;
                border: 2px solid #e9ecef;
                border-radius: 8px;
                padding: 20px;
                margin: 20px 0;
            }
            .credential-item {
                display: flex;
                margin-bottom: 15px;
                padding: 10px;
                background-color: #ffffff;
                border-radius: 5px;
                border-left: 4px solid #4CAF50;
            }
            .credential-label {
                font-weight: bold;
                color: #2c3e50;
                min-width: 120px;
            }
            .credential-value {
                color: #34495e;
                font-family: 'Courier New', monospace;
                background-color: #ecf0f1;
                padding: 5px 10px;
                border-radius: 4px;
                flex: 1;
                margin-left: 10px;
            }
            .security-notice {
                background-color: #fff3cd;
                border: 1px solid #ffeaa7;
                border-radius: 6px;
                padding: 15px;
                margin: 20px 0;
            }
            .security-icon {
                color: #f39c12;
                font-size: 20px;
                margin-right: 10px;
            }
            .next-steps {
                background-color: #e8f6ff;
                border-radius: 8px;
                padding: 20px;
                margin: 20px 0;
            }
            .step {
                margin-bottom: 10px;
                padding-left: 20px;
            }
            .cta-button {
                display: inline-block;
                background-color: #4CAF50;
                color: white;
                padding: 12px 30px;
                text-decoration: none;
                border-radius: 6px;
                font-weight: bold;
                margin: 20px 0;
                text-align: center;
            }
            .footer {
                text-align: center;
                margin-top: 30px;
                padding-top: 20px;
                border-top: 1px solid #e9ecef;
                color: #6c757d;
                font-size: 14px;
            }
            .support-info {
                background-color: #f8f9fa;
                padding: 15px;
                border-radius: 6px;
                margin-top: 20px;
            }
        </style>
    </head>
    <body>
        <div class="container">
            <div class="header">
                <div class="logo">📚 Smart Timetable</div>
                <h1 style="color: #2c3e50; margin: 0;">Welcome Aboard!</h1>
            </div>
            
            <div class="welcome-text">
                <p>Dear <strong>${studentRecord.name}</strong>,</p>
                <p>Congratulations! Your student account has been successfully created in our Smart Timetable system. We're excited to have you join our academic community.</p>
            </div>

            <div class="credentials-box">
                <h3 style="color: #2c3e50; margin-top: 0;">🔐 Your Account Credentials</h3>
                
                <div class="credential-item">
                    <span class="credential-label">📧 Email ID:</span>
                    <span class="credential-value">${email}</span>
                </div>
                
                <div class="credential-item">
                    <span class="credential-label">🆔 Student ID:</span>
                    <span class="credential-value">${studentID}</span>
                </div>
                
                <div class="credential-item">
                    <span class="credential-label">🔑 Password:</span>
                    <span class="credential-value">${password}</span>
                </div>
            </div>

            <div class="security-notice">
                <p><span class="security-icon">⚠️</span><strong>Important Security Notice:</strong></p>
                <p>Please keep your login credentials safe and confidential. Do not share your username and password with anyone. We recommend changing your password after your first login for enhanced security.</p>
            </div>

            <div class="next-steps">
                <h3 style="color: #2c3e50; margin-top: 0;">🚀 Next Steps</h3>
                <div class="step">✅ Log in to your account using the credentials above</div>
                <div class="step">✅ Complete your profile information</div>
                <div class="step">✅ Explore your personalized timetable</div>
                <div class="step">✅ Set up your class preferences and notifications</div>
            </div>

            <div style="text-align: center;">
                <a href="${process.env.FRONTEND_URL}/student-login" class="cta-button">Login to Your Account</a>
            </div>

            <div class="support-info">
                <h4 style="color: #2c3e50; margin-top: 0;">📞 Need Help?</h4>
                <p>If you have any questions or need assistance, please don't hesitate to contact our support team:</p>
                <p>📧 Email: support@smarttimetable.edu<br>
                📱 Phone: +91-XXXX-XXXXX<br>
                🕒 Hours: Monday - Friday, 9:00 AM - 6:00 PM IST</p>
            </div>

            <div class="footer">
                <p>Thank you for choosing Smart Timetable!</p>
                <p>This is an automated email. Please do not reply to this message.</p>
                <p>&copy; ${new Date().getFullYear()} Smart Timetable System. All rights reserved.</p>
            </div>
        </div>
    </body>
    </html>
    `,
    text: `
    Welcome to Smart Timetable!
    
    Dear ${studentRecord.name},
    
    Your student account has been successfully created in our Smart Timetable system.
    
    Your Account Credentials:
    - Email ID: ${email}
    - Student ID: ${studentID}
    - Password: ${password}
    
    IMPORTANT: Keep your credentials safe and don't share them with anyone.
    
    Next Steps:
    1. Log in to your account
    2. Complete your profile
    3. Explore your timetable
    4. Set up preferences
    
    Need help? Contact support@smarttimetable.edu
    
    Thank you for choosing Smart Timetable!
    `
    };
    await transport.sendMail(mail);

    return res.json({ success: true, message: 'Student account created successfully' });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Server error' });
  }
};

const studentlogin = async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.json({ success: false, message: 'Email and password are required' });
  try {
    const user = await usermodel.findOne({ email, userType: 'student' });
    if (!user) return res.json({ success: false, message: 'Invalid credentials' });
    const ok = await bcrypt.compare(password, user.password);
    if (!ok) return res.json({ success: false, message: 'Invalid password' });

    const token = jwt.sign({ id: user._id }, process.env.JWT_PASS);
    res.cookie('token', token, {
      httpOnly: true,
      secure: process.env.SECURE === 'production',
      sameSite: process.env.SECURE === 'production' ? 'none' : 'strict',
    });
    return res.json({ success: true, message: 'Student login successful' });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Server error' });
  }
};

// ---------------- Account utilities ----------------

const sendverifyotp = async(req,res)=>{
    try{
    console.log(req.userId)
    const user = await usermodel.findById(req.userId)
    if(!user){
        res.json({
            success:false,
            message:"user not found"
        })
    }else{

    const otp = Math.floor(100000 + Math.random()*900000)
    user.verifyOTP = otp

    user.veriftOTPexpireAt = Date.now()+24*60*60*1000
    await user.save()
     const mail = {
        from : process.env.SENDER_EMAIL,
        to: user.email,
       subject: "🔑 Account Verification OTP",
    html: `
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8" />
      <meta name="viewport" content="width=device-width, initial-scale=1.0" />
      <title>Account Verification OTP</title>
      <style>
        body {
          font-family: 'Arial', sans-serif;
          background-color: #f2f4f6;
          margin: 0;
          padding: 0;
        }
        .container {
          max-width: 600px;
          margin: 40px auto;
          background-color: #ffffff;
          border-radius: 8px;
          box-shadow: 0 2px 6px rgba(0, 0, 0, 0.1);
          overflow: hidden;
        }
        .header {
          background-color: #28a745;
          color: #ffffff;
          text-align: center;
          padding: 20px;
        }
        .header h2 {
          margin: 0;
          font-size: 22px;
        }
        .content {
          padding: 30px;
          color: #333333;
        }
        .content p {
          font-size: 16px;
          line-height: 1.5;
        }
        .otp-box {
          margin: 20px 0;
          text-align: center;
        }
        .otp-code {
          display: inline-block;
          background-color: #e9f7ef;
          color: #28a745;
          font-size: 36px;
          font-weight: bold;
          padding: 15px 30px;
          border-radius: 6px;
          letter-spacing: 6px;
        }
        .notice {
          margin-top: 25px;
          font-size: 14px;
          color: #555555;
        }
        .footer {
          background-color: #f9fafb;
          text-align: center;
          padding: 15px;
          font-size: 13px;
          color: #888888;
        }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h2>Account Verification</h2>
        </div>
        <div class="content">
          <p>Hello ${user.userName || "there"},</p>
          <p>Thank you for registering with Smart Timetable! Please use the verification code below to verify your email address and complete your account setup. This code will expire in 24 hours.</p>
          <div class="otp-box">
            <span class="otp-code">${otp}</span>
          </div>
          <p class="notice">If you did not sign up for this account, please ignore this email or contact our support team.</p>
        </div>
        <div class="footer">
          &copy; ${new Date().getFullYear()} Smart Timetable. All rights reserved.
        </div>
      </div>
    </body>
    </html>
    `,
    text: `
Account Verification OTP

Hello ${user.userName || "there"},

Thank you for registering with Smart Timetable! Please use the following verification code to verify your email address (expires in 24 hours):

${otp}

If you did not request this, please ignore this email or contact support.

— Smart Timetable Team
`
    }
    await transport.sendMail(mail)
    res.json({
        success:true,
        message: "verification otp sent to your email"
    })
}
}catch(e){
  console.log(e)
    res.json({
        success:false,
        message:"failed in sending otp"
    })
}
}


const verifyaccount = async(req,res)=>{
    const {otp}=req.body
    if(!req.userId || !otp){
        return res.json({
            success:false,
            message:"all fields to be filled"
        })
    }
    try{
    const user = await usermodel.findById(req.userId)
    if(!user){
        return res.json({
            success:false,
            message: "user not found "
        })
    }
    if(user.verifyOTP === '' || user.verifyOTP !== otp){
         return res.json({
            success:false,
            message: "invalid otp"
        })
    }
    if(user.veriftOTPexpireAt < Date.now()){
            return res.json({
            success:false,
            message: "otp expired"
        })
    }
    if(otp === user.verifyOTP && user.veriftOTPexpireAt >= Date.now()){
       
       
        user.verifyOTP = ''
        user.veriftOTPexpireAt = 0
        await user.save()
        return res.json({
            success: true,
            message:"account verified successfully"
        })
    }
}
catch(e){
    res.json({
        success:false,
        message:"failed in verification of account"
    })

}
}

const Resetpasswordotp = async(req,res)=>{
    const {email} = req.body
    if(!email){
        return res.json({
            success:false,
            message:"email is required"
        })
    }
    try{
        const user = await usermodel.findOne({email})
        if(!user){
        return res.json({
            success:false,
            message:"email is required"
        })
    }
         const otp = Math.floor(100000 + Math.random()*900000)
         user.ResetOTPexpireAt = Date.now()+24*60*60*1000
         user.ResetOTP = otp
        const mail = {
            from: process.env.SENDER_EMAIL,
            to: user.email,
           subject: "🔒 Password Reset Verification",
    html: `
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8" />
      <meta name="viewport" content="width=device-width, initial-scale=1.0" />
      <title>Password Reset OTP</title>
      <style>
        body {
          font-family: 'Helvetica Neue', Arial, sans-serif;
          background-color: #f5f7fa;
          margin: 0;
          padding: 0;
        }
        .container {
          max-width: 600px;
          margin: 40px auto;
          background-color: #ffffff;
          border-radius: 8px;
          box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
          overflow: hidden;
        }
        .header {
          background-color: #007bff;
          color: #ffffff;
          text-align: center;
          padding: 20px;
        }
        .header h1 {
          margin: 0;
          font-size: 24px;
        }
        .content {
          padding: 30px;
          color: #333333;
        }
        .content p {
          font-size: 16px;
          line-height: 1.5;
        }
        .otp-box {
          margin: 20px 0;
          text-align: center;
        }
        .otp-code {
          display: inline-block;
          background-color: #f0f4ff;
          color: #007bff;
          font-size: 32px;
          font-weight: bold;
          padding: 15px 25px;
          border-radius: 6px;
          letter-spacing: 4px;
        }
        .notice {
          margin-top: 25px;
          font-size: 14px;
          color: #666666;
        }
        .footer {
          background-color: #f1f3f5;
          text-align: center;
          padding: 15px;
          font-size: 13px;
          color: #999999;
        }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1>Password Reset Request</h1>
        </div>
        <div class="content">
          <p>Hi ${user.userName || "there"},</p>
          <p>We received a request to reset your password. Use the OTP below to proceed. This code will expire in 24 hours.</p>
          <div class="otp-box">
            <span class="otp-code">${otp}</span>
          </div>
          <p class="notice">If you did not request a password reset, please ignore this email or contact support immediately.</p>
        </div>
        <div class="footer">
          &copy; ${new Date().getFullYear()} Smart Timetable. All rights reserved.
        </div>
      </div>
    </body>
    </html>
    `,
    text: `
Password Reset Verification

Hi ${user.userName || "there"},

Use the following OTP to reset your password (expires in 24 hours):

${otp}

If you did not request this, please ignore this email or contact support.

— Smart Timetable Team
`


       
        }
        await user.save()
        await transport.sendMail(mail)
        return res.json({
            success:true,
            message:"Otp to reset your password sent to your email successfully"
        })
    }catch(e){
       return res.json({
            success:false,
            message:e.message
        })
    }
}
const resetpassword = async(req,res)=>{
    const {email,otp,password} = req.body
    if(!email || !otp || !password){
        return res.json({
            success:false,
            message:"all fileds are required"
        })
    }
    console.log("reset pass route hit")
    try{
        const user = await usermodel.findOne({email})
        if(!user){
            console.log("sending res")
            return res.json({
            success:false,
            message:"user not found"
        })
        }
        if(otp !== user.ResetOTP){
            console.log("sending res")
            return res.json({
            success:false,
            message:"invalid otp"
        })
        }
        if(user.ResetOTPexpireAt >= Date.now() && otp === user.ResetOTP){
              user.password = await bcrypt.hash(password,10)
              user.ResetOTP = ''
              user.ResetOTPexpireAt = 0
              await user.save()
              console.log("sending res")
              return res.json(({
                success:true,
                message:"password reset successful"
              }))
        }else{
            console.log("sending res")
            return res.json({
                success:false,
                message:"otp expired"
            })
        }
    }catch(e){
        return res.json({
            success:false,
            message:e.message
        })
    }
}


const logout = async (req, res) => {
  try {
    const prod = process.env.SECURE === 'production';
    const cookieOpts = {
      httpOnly: true,
      secure: prod,
      sameSite: prod ? 'none' : 'strict',
      path: '/',
    };
    if (process.env.COOKIE_DOMAIN) cookieOpts.domain = process.env.COOKIE_DOMAIN;

    res.clearCookie('token', cookieOpts);
    res.cookie('token', '', { ...cookieOpts, expires: new Date(0) });

    return res.status(200).json({ success: true, message: 'Logged out successfully' });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Server error' });
  }
};



const userdata = async (req, res) => {
  try {
    const user = await usermodel
      .findById(req.userId)
      .select('-password -resetOTP -resetOTPExpires -verificationOTP -verificationOTPExpires');
    if (!user) return res.json({ success: false, message: 'User not found' });

    let roleData = {};
    if (user.userType === 'admin') {
      const adminProfile = await adminmodel.findOne({ userID: user.userID });
      if (adminProfile) {
        roleData = {
          role: adminProfile.role,
          accessibility: adminProfile.accessibility,
          phoneNo: adminProfile.phoneNo,
        };
      }
    } else if (user.userType === 'faculty') {
      const facultyProfile = await facultymodel.findOne({ userID: user.userID });
      if (facultyProfile) {
        roleData = {
          department: facultyProfile.department,
          subjectsCanTeach: facultyProfile.subjectsCanTeach,
          preferredTiming: facultyProfile.preferredTiming,
          qualification: facultyProfile.qualification,
          role: facultyProfile.role,
          phoneNo: facultyProfile.phoneNo,
        };
      }
    } else if (user.userType === 'student') {
      const studentProfile = await studentmodel.findOne({ userID: user.userID });
      if (studentProfile) {
        roleData = {
          department: studentProfile.department,
          course: studentProfile.course,
          specialisation: studentProfile.specialisation,
          section: studentProfile.section,
          slot: studentProfile.slot,
          enrollmentYear: studentProfile.enrollmentYear,
          currentSemester: studentProfile.currentSemester,
          phoneNo: studentProfile.phoneNo,
        };
      }
    }

    return res.json({ success: true, ...user.toObject(), ...roleData });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Server error' });
  }
};

const isauth = async (req, res) => {
  try {
    const user = await usermodel
      .findById(req.userId)
      .select('userName userID email userType ');
    if (!user) return res.json({ success: false, message: 'User not found' });
    return res.json({ success: true, user });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Server error' });
  }
};
// controllers/todocontroller.js
// controllers/todocontroller.js
const Todo = require('../models/todomodel');

// Require auth middleware to set req.userId from your JWT cookie
const listTodos = async (req, res) => {
  try {
    const owner = req.userId; // set by auth
    const todos = await Todo.find({ owner }).sort({ createdAt: -1 });
    return res.json({ success: true, data: todos });
  } catch (e) {
    return res.status(500).json({ success: false, message: e.message || 'Server error' });
  }
};

const addTodo = async (req, res) => {
  try {
    const owner = req.userId;
    const { text, completed = false } = req.body;
    if (!text || !String(text).trim()) {
      return res.status(400).json({ success: false, message: 'text is required' });
    }
    const todo = await Todo.create({ owner, text: String(text).trim(), completed: !!completed });
    return res.json({ success: true, data: todo });
  } catch (e) {
    return res.status(500).json({ success: false, message: e.message || 'Server error' });
  }
};

const updateTodo = async (req, res) => {
  try {
    const owner = req.userId;
    const { id } = req.params;
    const updates = {};
    if (typeof req.body.text === 'string') updates.text = req.body.text.trim();
    if (typeof req.body.completed === 'boolean') updates.completed = req.body.completed;
    const todo = await Todo.findOneAndUpdate({ _id: id, owner }, updates, { new: true });
    if (!todo) return res.status(404).json({ success: false, message: 'Not found' });
    return res.json({ success: true, data: todo });
  } catch (e) {
    return res.status(500).json({ success: false, message: e.message || 'Server error' });
  }
};

const deleteTodo = async (req, res) => {
  try {
    const owner = req.userId;
    const { id } = req.params;
    const todo = await Todo.findOneAndDelete({ _id: id, owner });
    if (!todo) return res.status(404).json({ success: false, message: 'Not found' });
    return res.json({ success: true, message: 'Deleted' });
  } catch (e) {
    return res.status(500).json({ success: false, message: e.message || 'Server error' });
  }
};




// ---------------- CSV Import/Export + Generic CRUD ----------------

const importCSV = [
  upload.single('file'),
  async (req, res) => {
    try {
      const collection = String(req.params.collection || '').trim();
      if (!collection) return res.status(400).json({ success: false, message: 'Collection is required' });
      if (!req.file) return res.status(400).json({ success: false, message: 'CSV file is required' });

      const text = req.file.buffer.toString('utf-8');
      const rows = parse(text, { columns: true, skip_empty_lines: true, trim: true });
      const M = flexModel(collection);

      let upserted = 0;
      for (const row of rows) {
        const doc = {};
        Object.keys(row).forEach(k => (doc[k.trim()] = row[k]));
        const key = pickKey(doc);
        if (!key) {
          await M.create(doc);
          upserted++;
          continue;
        }
        const filter = { [key]: doc[key] };
        const resu = await M.updateOne(filter, { $set: doc }, { upsert: true });
        if (resu.upsertedCount || resu.modifiedCount) upserted++;
      }

      return res.json({ success: true, message: `Imported ${upserted} rows with merge` });
    } catch (e) {
      return res.status(500).json({ success: false, message: e.message || 'Import failed' });
    }
  },
];

const exportCSV = async (req, res) => {
  try {
    const collection = String(req.params.collection || '').trim();
    if (!collection) return res.status(400).json({ success: false, message: 'Collection is required' });
    const M = flexModel(collection);
    const docs = await M.find({}).lean();
    if (docs.length === 0) {
      res.setHeader('Content-Type', 'text/csv');
      return res.status(200).send('');
    }
    const headers = Array.from(
      docs.reduce((set, d) => {
        Object.keys(d).forEach(k => { if (k !== '__v') set.add(k); });
        return set;
      }, new Set())
    );
    const lines = [headers.join(',')];
    for (const d of docs) {
      const line = headers.map(h => {
        const v = d[h];
        if (v == null) return '';
        if (Array.isArray(v)) return `"${v.join('|').replace(/"/g, '""')}"`;
        const s = String(v);
        return /[,"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
      });
      lines.push(line.join(','));
    }
    const csv = lines.join('\n');
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="${collection}.csv"`);
    return res.status(200).send(csv);
  } catch (e) {
    return res.status(500).json({ success: false, message: e.message || 'Export failed' });
  }
};

const listData = async (req, res) => {
  try {
    const collection = String(req.params.collection || '').trim();
    const M = flexModel(collection);
    const docs = await M.find({}).lean();
    return res.json({ success: true, data: docs });
  } catch (e) {
    return res.status(500).json({ success: false, message: e.message || 'Failed to fetch' });
  }
};

const upsertOne = async (req, res) => {
  try {
    const collection = String(req.params.collection || '').trim();
    const body = req.body || {};
    const M = flexModel(collection);
    const key = pickKey(body);
    if (!key) {
      const created = await M.create(body);
      return res.json({ success: true, data: created, upserted: true });
    }
    const filter = { [key]: body[key] };
    await M.updateOne(filter, { $set: body }, { upsert: true });
    const doc = await M.findOne(filter).lean();
    return res.json({ success: true, data: doc, upserted: true });
  } catch (e) {
    return res.status(500).json({ success: false, message: e.message || 'Upsert failed' });
  }
};

const updateOneById = async (req, res) => {
  try {
    const collection = String(req.params.collection || '').trim();
    const id = String(req.params.id || '').trim();
    const body = req.body || {};

    // prevent attempts to change _id or __v
    const { _id, __v, ...safe } = body;

    const M = flexModel(collection);
    await M.updateOne({ _id: id }, { $set: safe });
    const doc = await M.findById(id).lean();
    return res.json({ success: true, data: doc });
  } catch (e) {
    return res.status(500).json({ success: false, message: e.message || 'Update failed' });
  }
};

const deleteOneById = async (req, res) => {
  try {
    const collection = String(req.params.collection || '').trim();
    const id = String(req.params.id || '').trim();
    const M = flexModel(collection);
    await M.deleteOne({ _id: id });
    return res.json({ success: true });
  } catch (e) {
    return res.status(500).json({ success: false, message: e.message || 'Delete failed' });
  }
};

module.exports = {
  addadmin,
  listAdmins,
  updateAdmin,
  deleteAdmin,
  adminlogin,

  facultyregister,
  facultylogin,

  studentregister,
  studentlogin,

  Resetpasswordotp,
  resetpassword,
  logout,
  sendverifyotp,
  verifyaccount,
  userdata,
  isauth,
  
  importCSV,
  exportCSV,
  listData,
  upsertOne,
  updateOneById,
  deleteOneById,

  listTodos,
  addTodo,
  updateTodo,
  deleteTodo
};
