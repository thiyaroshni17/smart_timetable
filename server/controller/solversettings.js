// backend/controllers/solverClassroom.controller.js
const Classroom = require('../models/solverclassroom.js');
const { verifyOwner } = require('../middleware/solverauth.js');

exports.list = async (req,res)=> {
  const q = {};
  if (req.query.owner) q.createdByEmail = String(req.query.owner).toLowerCase();
  const items = await Classroom.find(q).sort({ updatedAt:-1 }).limit(200);
  res.json({ success:true, items });
};

exports.getOne = async (req,res)=> {
  const item = await Classroom.findById(req.params.id);
  if (!item) return res.status(404).json({ success:false, message:'Not found' });
  res.json({ success:true, item });
};

exports.create = async (req,res)=> {
  const { ownerEmail, ownerPassword, ...body } = req.body || {};
  if (!ownerEmail || !ownerPassword) return res.status(400).json({ success:false, message:'ownerEmail and ownerPassword required' });
  const owner = await verifyOwner(ownerEmail, ownerPassword);
  if (!owner) return res.status(401).json({ success:false, message:'Invalid credentials' });
  const doc = await Classroom.create({ ...body, createdBy: owner._id, createdByEmail: String(owner.email).toLowerCase() });
  res.json({ success:true, item: doc });
};

exports.update = async (req,res)=> {
  const { ownerEmail, ownerPassword, ...patch } = req.body || {};
  if (!ownerEmail || !ownerPassword) return res.status(400).json({ success:false, message:'ownerEmail and ownerPassword required' });
  const doc = await Classroom.findById(req.params.id);
  if (!doc) return res.status(404).json({ success:false, message:'Not found' });
  const owner = await verifyOwner(ownerEmail, ownerPassword);
  if (!owner || String(owner._id) !== String(doc.createdBy)) return res.status(403).json({ success:false, message:'Only creator can edit' });
  Object.assign(doc, patch);
  await doc.save();
  res.json({ success:true, item: doc });
};
