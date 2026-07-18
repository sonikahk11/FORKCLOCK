const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const { protect } = require('../middleware/auth');
const Order = require('../models/Order');

// Review schema (inline — create models/Review.js separately if preferred)
const reviewSchema = new mongoose.Schema({
  user:     { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  menuItem: { type: String, required: true }, // menuItem _id as string
  itemName: { type: String },
  orderId:  { type: String },
  rating:   { type: Number, required: true, min: 1, max: 5 },
  review:   { type: String, maxlength: 400 },
}, { timestamps: true });
reviewSchema.index({ user: 1, menuItem: 1, orderId: 1 }, { unique: true });
const Review = mongoose.models.Review || mongoose.model('Review', reviewSchema);

// POST /api/reviews — submit a review
router.post('/', protect, async (req, res) => {
  try {
    const { menuItem, itemName, orderId, rating, review } = req.body;
    if (!menuItem || !rating) return res.status(400).json({ success: false, message: 'menuItem and rating required' });

    // Verify user actually ordered this item
    const order = await Order.findOne({
      _id: orderId, user: req.user._id,
      status: { $in: ['delivered', 'served'] },
      'items.menuItem': menuItem,
    });
    if (!order) return res.status(403).json({ success: false, message: 'You can only review items you have received.' });

    const r = await Review.findOneAndUpdate(
      { user: req.user._id, menuItem, orderId },
      { rating, review, itemName },
      { upsert: true, new: true }
    );
    res.json({ success: true, review: r });
  } catch (err) {
    if (err.code === 11000) return res.status(409).json({ success: false, message: 'You already reviewed this item.' });
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET /api/reviews/:menuItemId — get all reviews for a dish
router.get('/:menuItemId', async (req, res) => {
  try {
    const reviews = await Review.find({ menuItem: req.params.menuItemId })
      .populate('user', 'name')
      .sort({ createdAt: -1 })
      .limit(20);
    const avg = reviews.length
      ? (reviews.reduce((s, r) => s + r.rating, 0) / reviews.length).toFixed(1)
      : null;
    res.json({ success: true, reviews, avgRating: avg, count: reviews.length });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET /api/reviews/summary/all — avg ratings for all items (for menu display)
router.get('/summary/all', async (req, res) => {
  try {
    const summary = await Review.aggregate([
      { $group: { _id: '$menuItem', avgRating: { $avg: '$rating' }, count: { $sum: 1 } } }
    ]);
    res.json({ success: true, summary });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = { router, Review };
