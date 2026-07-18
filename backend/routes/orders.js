const express = require("express");
const router = express.Router();
const Order = require("../models/Order");
const MenuItem = require("../models/MenuItem");
const { protect, adminOnly } = require("../middleware/auth");
const {
  sendOrderConfirmationEmail,
  sendOrderStatusEmail,
} = require("../utils/email");

// POST /api/orders — create order (instant or scheduled)
router.post("/", protect, async (req, res) => {
  try {
    const {
      items,
      orderType,
      tableNumber,
      guestCount,
      deliveryAddress,
      specialInstructions,
      scheduledFor,
      recurrence,
      paymentIntentId,
    } = req.body;

    if (!items || !items.length) {
      return res
        .status(400)
        .json({ success: false, message: "No items in order" });
    }

    // Validate and price items from DB
    let subtotal = 0;
    const orderItems = [];

    for (const cartItem of items) {
      const menuItem = await MenuItem.findById(cartItem.menuItem);
      if (!menuItem || !menuItem.isAvailable) {
        return res.status(400).json({
          success: false,
          message: `Item ${cartItem.name} is unavailable`,
        });
      }
      const lineTotal = menuItem.price * cartItem.quantity;
      subtotal += lineTotal;
      orderItems.push({
        menuItem: menuItem._id,
        name: menuItem.name,
        price: menuItem.price,
        quantity: cartItem.quantity,
        emoji: menuItem.emoji,
        customization: cartItem.customization || {},
      });
    }

    const isDineIn = orderType === "dine-in";
    const deliveryFee = isDineIn ? 0 : 49;
    const tax = Math.round(subtotal * 0.05);
    const total = subtotal + deliveryFee + tax;

    const isScheduled = !!scheduledFor;
    const status = isScheduled ? "scheduled" : "confirmed";

    // ── Table conflict check for dine-in orders ──────────────────────────────
    if (isDineIn && tableNumber) {
      const bookingTime = scheduledFor ? new Date(scheduledFor) : new Date();
      const durationMs = 60 * 60 * 1000; // assume 1-hour sitting

      const conflict = await Order.findOne({
        orderType: "dine-in",
        tableNumber: String(tableNumber),
        status: { $in: ["confirmed", "scheduled", "preparing"] },
        scheduledFor: {
          $lt: new Date(bookingTime.getTime() + durationMs),
          $gt: new Date(bookingTime.getTime() - durationMs),
        },
      });

      if (conflict) {
        return res.status(409).json({
          success: false,
          message: `Table ${tableNumber} is already booked around that time. Please choose a different table or time.`,
        });
      }
    }
    // ─────────────────────────────────────────────────────────────────────────

    // Calculate next recurrence
    let nextOccurrence = null;
    if (scheduledFor && recurrence && recurrence !== "none") {
      const base = new Date(scheduledFor);
      if (recurrence === "daily")
        nextOccurrence = new Date(base.setDate(base.getDate() + 1));
      if (recurrence === "weekly")
        nextOccurrence = new Date(base.setDate(base.getDate() + 7));
      if (recurrence === "monthly")
        nextOccurrence = new Date(base.setMonth(base.getMonth() + 1));
    }

    const order = await Order.create({
      user: req.user._id,
      items: orderItems,
      orderType: orderType || "delivery",
      tableNumber: isDineIn ? tableNumber : undefined,
      guestCount: isDineIn ? guestCount || 2 : undefined,
      status,
      isScheduled,
      scheduledFor: scheduledFor ? new Date(scheduledFor) : new Date(),
      recurrence: recurrence || "none",
      nextOccurrence,
      deliveryAddress: isDineIn
        ? undefined
        : deliveryAddress || { street: "N/A", city: "N/A" },
      specialInstructions,
      subtotal,
      deliveryFee,
      tax,
      total,
      paymentStatus: paymentIntentId ? "paid" : "pending",
      paymentIntentId,
      confirmedAt: isScheduled ? null : new Date(),
    });

    await sendOrderConfirmationEmail(req.user, order);

    res.status(201).json({ success: true, order });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET /api/orders — user's own orders
router.get("/", protect, async (req, res) => {
  try {
    const filter = { user: req.user._id };
    if (req.query.status) filter.status = req.query.status;

    const orders = await Order.find(filter)
      .sort({ createdAt: -1 })
      .populate("items.menuItem", "name emoji price");

    res.json({ success: true, count: orders.length, orders });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET /api/orders/:id
router.get("/:id", protect, async (req, res) => {
  try {
    const order = await Order.findOne({
      _id: req.params.id,
      user: req.user._id,
    }).populate("items.menuItem", "name emoji price category");

    if (!order)
      return res
        .status(404)
        .json({ success: false, message: "Order not found" });
    res.json({ success: true, order });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// PATCH /api/orders/:id/cancel
router.patch("/:id/cancel", protect, async (req, res) => {
  try {
    const order = await Order.findOne({
      _id: req.params.id,
      user: req.user._id,
    });
    if (!order)
      return res
        .status(404)
        .json({ success: false, message: "Order not found" });

    const cancellable = ["scheduled", "confirmed"];
    if (!cancellable.includes(order.status)) {
      return res.status(400).json({
        success: false,
        message: `Cannot cancel order in "${order.status}" status`,
      });
    }

    order.status = "cancelled";
    order.cancelledAt = new Date();
    await order.save();

    await sendOrderStatusEmail(order.user, order);
    res.json({ success: true, order });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// PATCH /api/orders/:id/status — admin only
router.patch("/:id/status", protect, adminOnly, async (req, res) => {
  try {
    const { status } = req.body;
    const validStatuses = [
      "confirmed",
      "preparing",
      "on-the-way",
      "delivered",
      "cancelled",
    ];

    if (!validStatuses.includes(status)) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid status" });
    }

    const order = await Order.findByIdAndUpdate(
      req.params.id,
      {
        status,
        ...(status === "preparing" && { preparingAt: new Date() }),
        ...(status === "on-the-way" && { dispatchedAt: new Date() }),
        ...(status === "delivered" && { deliveredAt: new Date() }),
        ...(status === "cancelled" && { cancelledAt: new Date() }),
      },
      { new: true },
    ).populate("user", "name email");

    if (!order)
      return res
        .status(404)
        .json({ success: false, message: "Order not found" });

    await sendOrderStatusEmail(order.user, order);
    res.json({ success: true, order });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
