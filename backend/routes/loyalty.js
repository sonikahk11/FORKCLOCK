const express = require('express');
const router = express.Router();
const User = require('../models/User');
const { protect } = require('../middleware/auth');

// ── Config ──────────────────────────────────────────────────────────────────
const POINTS_PER_RUPEE = 1;       // 1 point per ₹1 spent
const REDEEM_RATE      = 0.25;    // 1 point = ₹0.25 discount
const MIN_REDEEM       = 100;     // minimum points to redeem
const TIERS = [
  { name: 'Bronze',   min: 0,    max: 999,   emoji: '🥉', perks: ['1 point per ₹1', 'Birthday bonus'] },
  { name: 'Silver',   min: 1000, max: 4999,  emoji: '🥈', perks: ['1.25x points', 'Priority support', 'Birthday bonus'] },
  { name: 'Gold',     min: 5000, max: 14999, emoji: '🥇', perks: ['1.5x points', 'Free delivery once/month', 'Exclusive deals'] },
  { name: 'Platinum', min: 15000, max: Infinity, emoji: '💎', perks: ['2x points', 'Always free delivery', 'VIP access'] },
];

function getTier(totalEarned) {
  return TIERS.find(t => totalEarned >= t.min && totalEarned <= t.max) || TIERS[0];
}

function getMultiplier(tier) {
  const m = { Bronze: 1, Silver: 1.25, Gold: 1.5, Platinum: 2 };
  return m[tier] || 1;
}

// GET /api/loyalty/me — get current user's loyalty info
router.get('/me', protect, async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('loyaltyPoints totalEarned totalRedeemed loyaltyTier pointsHistory name');
    const tier = getTier(user.totalEarned || 0);
    const nextTier = TIERS[TIERS.findIndex(t => t.name === tier.name) + 1];
    const pointsToNext = nextTier ? nextTier.min - (user.totalEarned || 0) : 0;
    const redeemValue = Math.floor((user.loyaltyPoints || 0) * REDEEM_RATE);
    res.json({
      success: true,
      points: user.loyaltyPoints || 0,
      totalEarned: user.totalEarned || 0,
      totalRedeemed: user.totalRedeemed || 0,
      tier: tier.name, tierEmoji: tier.emoji, tierPerks: tier.perks,
      nextTier: nextTier ? nextTier.name : null,
      pointsToNext,
      redeemValue,
      minRedeem: MIN_REDEEM,
      history: (user.pointsHistory || []).slice(-20).reverse(),
      multiplier: getMultiplier(tier.name),
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// POST /api/loyalty/earn — called after order confirmed
router.post('/earn', protect, async (req, res) => {
  try {
    const { orderId, orderTotal } = req.body;
    if (!orderTotal) return res.status(400).json({ success: false, message: 'orderTotal required' });
    const user = await User.findById(req.user._id).select('loyaltyPoints totalEarned loyaltyTier pointsHistory');
    const multiplier = getMultiplier(user.loyaltyTier || 'Bronze');
    const earned = Math.floor(orderTotal * POINTS_PER_RUPEE * multiplier);
    user.loyaltyPoints = (user.loyaltyPoints || 0) + earned;
    user.totalEarned   = (user.totalEarned   || 0) + earned;
    user.loyaltyTier   = getTier(user.totalEarned).name;
    user.pointsHistory.push({ type: 'earn', points: earned, description: 'Earned from order', orderId });
    await user.save({ validateBeforeSave: false });
    res.json({ success: true, earned, totalPoints: user.loyaltyPoints, tier: user.loyaltyTier });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// POST /api/loyalty/redeem — validate & apply redemption
router.post('/redeem', protect, async (req, res) => {
  try {
    const { points } = req.body;
    if (!points || points < MIN_REDEEM) return res.status(400).json({ success: false, message: `Minimum ${MIN_REDEEM} points required to redeem.` });
    const user = await User.findById(req.user._id).select('loyaltyPoints totalRedeemed pointsHistory');
    if ((user.loyaltyPoints || 0) < points) return res.status(400).json({ success: false, message: 'Insufficient points.' });
    const discount = Math.floor(points * REDEEM_RATE);
    user.loyaltyPoints  = (user.loyaltyPoints  || 0) - points;
    user.totalRedeemed  = (user.totalRedeemed  || 0) + points;
    user.pointsHistory.push({ type: 'redeem', points: -points, description: `Redeemed for ₹${discount} discount` });
    await user.save({ validateBeforeSave: false });
    res.json({ success: true, pointsUsed: points, discount, remainingPoints: user.loyaltyPoints });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = { router, getTier, getMultiplier, POINTS_PER_RUPEE, REDEEM_RATE, MIN_REDEEM };
