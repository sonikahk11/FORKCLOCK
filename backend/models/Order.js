const mongoose = require("mongoose");

const orderItemSchema = new mongoose.Schema({
  menuItem: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "MenuItem",
    required: true,
  },
  name: { type: String, required: true },
  price: { type: Number, required: true },
  quantity: { type: Number, required: true, min: 1 },
  emoji: { type: String },
  customization: {
    spiceLevel: { type: String },
    addons: [{ type: String }],
    allergies: [{ type: String }],
  },
});

const orderSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    orderNumber: { type: String, unique: true },
    items: [orderItemSchema],
    status: {
      type: String,
      enum: [
        "scheduled",
        "confirmed",
        "preparing",
        "on-the-way",
        "delivered",
        "cancelled",
      ],
      default: "scheduled",
    },

    // Scheduling
    isScheduled: { type: Boolean, default: false },
    scheduledFor: { type: Date },
    recurrence: {
      type: String,
      enum: ["none", "daily", "weekly", "monthly"],
      default: "none",
    },
    nextOccurrence: { type: Date },

    // Order type
    orderType: {
      type: String,
      enum: ["delivery", "dine-in"],
      default: "delivery",
    },
    tableNumber: { type: String },
    guestCount: { type: Number, default: 2 },

    // Delivery
    deliveryAddress: {
      street: { type: String },
      city: { type: String },
      zip: { type: String },
    },
    specialInstructions: { type: String },

    // Pricing
    subtotal: { type: Number, required: true },
    deliveryFee: { type: Number, default: 2.99 },
    tax: { type: Number, required: true },
    total: { type: Number, required: true },

    // Payment
    paymentStatus: {
      type: String,
      enum: ["pending", "paid", "failed", "refunded"],
      default: "pending",
    },
    paymentIntentId: { type: String },
    stripeChargeId: { type: String },

    // Tracking timestamps
    confirmedAt: { type: Date },
    preparingAt: { type: Date },
    dispatchedAt: { type: Date },
    deliveredAt: { type: Date },
    cancelledAt: { type: Date },

    // Email notification tracking
    emailSentAt: { type: Date },
  },
  { timestamps: true },
);

// Index for fast table conflict lookups
orderSchema.index({ tableNumber: 1, scheduledFor: 1, status: 1 });

// Auto-generate order number before save
orderSchema.pre("save", async function (next) {
  if (!this.orderNumber) {
    const count = await mongoose.model("Order").countDocuments();
    this.orderNumber = `FC-${String(count + 1001).padStart(5, "0")}`;
  }
  next();
});

module.exports = mongoose.model("Order", orderSchema);
