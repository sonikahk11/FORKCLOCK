const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const { protect, adminOnly } = require('../middleware/auth');

const couponSchema = new mongoose.Schema({
  code:        { type: String, required: true, unique: true, uppercase: true, trim: true },
  description: { type: String },
  type:        { type: String, enum: ['percent', 'flat'], required: true },
  value:       { type: Number, required: true }, // % or flat ₹
  minOrder:    { type: Number, default: 0 },      // minimum order value
  maxDiscount: { type: Number },                  // cap for percent discounts
  usageLimit:  { type: Number, default: null },   // null = unlimited
  usedCount:   { type: Number, default: 0 },
  perUserLimit:{ type: Number, default: 1 },
  usedBy:      [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  expiresAt:   { type: Date },
  isActive:    { type: Boolean, default: true },
}, { timestamps: true });

const Coupon = mongoose.models.Coupon || mongoose.model('Coupon', couponSchema);

// POST /api/coupons/validate — validate coupon & return discount
router.post('/validate', protect, async (req, res) => {
  try {
    const { code, orderTotal } = req.body;
    if (!code) return res.status(400).json({ success: false, message: 'Coupon code required.' });

    const coupon = await Coupon.findOne({ code: code.toUpperCase(), isActive: true });
    if (!coupon) return res.status(404).json({ success: false, message: 'Invalid coupon code.' });

    // Expiry check
    if (coupon.expiresAt && new Date() > coupon.expiresAt)
      return res.status(400).json({ success: false, message: 'This coupon has expired.' });

    // Usage limit check
    if (coupon.usageLimit && coupon.usedCount >= coupon.usageLimit)
      return res.status(400).json({ success: false, message: 'This coupon has reached its usage limit.' });

    // Per-user limit check
    const userUsed = coupon.usedBy.filter(id => id.toString() === req.user._id.toString()).length;
    if (userUsed >= (coupon.perUserLimit || 1))
      return res.status(400).json({ success: false, message: 'You have already used this coupon.' });

    // Minimum order check
    if (orderTotal < coupon.minOrder)
      return res.status(400).json({ success: false, message: `Minimum order of ₹${coupon.minOrder} required for this coupon.` });

    // Calculate discount
    let discount = 0;
    if (coupon.type === 'percent') {
      discount = Math.round(orderTotal * coupon.value / 100);
      if (coupon.maxDiscount) discount = Math.min(discount, coupon.maxDiscount);
    } else {
      discount = Math.min(coupon.value, orderTotal);
    }

    res.json({ success: true, coupon: { code: coupon.code, type: coupon.type, value: coupon.value, description: coupon.description }, discount });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// POST /api/coupons/apply — mark coupon as used after order placed
router.post('/apply', protect, async (req, res) => {
  try {
    const { code } = req.body;
    await Coupon.findOneAndUpdate(
      { code: code.toUpperCase() },
      { $inc: { usedCount: 1 }, $push: { usedBy: req.user._id } }
    );
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ── Admin routes ──
// GET /api/coupons — list all coupons
router.get('/', protect, adminOnly, async (req, res) => {
  try {
    const coupons = await Coupon.find().sort({ createdAt: -1 });
    res.json({ success: true, coupons });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// POST /api/coupons — create coupon
router.post('/', protect, adminOnly, async (req, res) => {
  try {
    const coupon = await Coupon.create(req.body);
    res.status(201).json({ success: true, coupon });
  } catch (err) { res.status(400).json({ success: false, message: err.message }); }
});

// PATCH /api/coupons/:id — toggle active/deactivate
router.patch('/:id', protect, adminOnly, async (req, res) => {
  try {
    const coupon = await Coupon.findByIdAndUpdate(req.params.id, req.body, { new: true });
    res.json({ success: true, coupon });
  } catch (err) { res.status(400).json({ success: false, message: err.message }); }
});

// DELETE /api/coupons/:id
router.delete('/:id', protect, adminOnly, async (req, res) => {
  try {
    await Coupon.findByIdAndDelete(req.params.id);
    res.json({ success: true });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

module.exports = { router, Coupon };
