
const express = require('express');
const jwt = require('jsonwebtoken');
const router = express.Router();
const ctrl = require('../controller/usercontroller'); 
const cls = require('../controller/solversettings.js');
function auth(req, res, next) {
  try {
    const token = req.cookies && req.cookies.token;
    if (!token) return res.json({ success: false, message: 'Not authorized' });
    const data = jwt.verify(token, process.env.JWT_PASS);
    req.userId = data.id;
    next();
  } catch (e) {
    return res.json({ success: false, message: 'Not authorized' });
  }
}

// CSV import/export (merge on re-upload)
router.post('/admin/import/:collection', ctrl.importCSV);
router.get('/admin/export/:collection', ctrl.exportCSV);

// Generic CRUD used by Import/Export page
router.get('/admin/data/:collection', ctrl.listData);
router.post('/admin/data/:collection', ctrl.upsertOne);
router.put('/admin/data/:collection/:id', ctrl.updateOneById);
router.delete('/admin/data/:collection/:id', ctrl.deleteOneById);

// Auth
router.post('/addadmin', ctrl.addadmin);
router.post('/adminlogin', ctrl.adminlogin);
router.get('/admin/data/admins', auth, ctrl.listAdmins);
router.put('/admin/data/admins/:id', auth, ctrl.updateAdmin);
router.delete('/admin/data/admins/:id', auth, ctrl.deleteAdmin);

router.post('/facultyregister', ctrl.facultyregister);
router.post('/facultylogin', ctrl.facultylogin);

router.post('/studentregister', ctrl.studentregister);
router.post('/studentlogin', ctrl.studentlogin);

router.post('/logout', ctrl.logout);

// OTP and account verification (require auth cookie)
router.post('/sendverifyotp', auth, ctrl.sendverifyotp);
router.post('/verifyaccount', auth, ctrl.verifyaccount);
router.post('/resetpasswordotp',  ctrl.Resetpasswordotp);
router.post('/resetpassword', ctrl.resetpassword);


// User session/profile (require auth cookie)
router.get('/getuserdata', auth, ctrl.userdata);
router.get('/isauth', auth, ctrl.isauth);


// Get all todos
router.get('/todos',auth, ctrl.listTodos);
router.post('/todos', auth,ctrl.addTodo);
router.put('/todos/:id',auth, ctrl.updateTodo);
router.delete('/todos/:id',auth, ctrl.deleteTodo);



// Submenu endpoints
router.get('/classroom', cls.list);
router.get('/classroom/:id', cls.getOne);
router.post('/classroom', cls.create);
router.put('/classroom/:id', cls.update);



module.exports = router;
