const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema(
  {
    name:     { type: String, required: true, trim: true },
    email:    { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true, minlength: 6, select: false },
    phone:    { type: String, trim: true },
    role:     { type: String, enum: ['user', 'admin'], default: 'user' },
    addresses: [
      {
        label:   { type: String, default: 'Home' },
        street:  String,
        city:    String,
        zip:     String,
        isDefault: { type: Boolean, default: false },
      },
    ],
    stripeCustomerId: { type: String },
    isActive:  { type: Boolean, default: true },
    lastLogin: { type: Date },

    // Loyalty points
    loyaltyPoints:  { type: Number, default: 0 },
    totalEarned:    { type: Number, default: 0 },
    totalRedeemed:  { type: Number, default: 0 },
    loyaltyTier:    { type: String, enum: ['Bronze', 'Silver', 'Gold', 'Platinum'], default: 'Bronze' },
    pointsHistory:  [{
      type:        { type: String, enum: ['earn', 'redeem', 'expire', 'bonus'] },
      points:      Number,
      description: String,
      orderId:     String,
      createdAt:   { type: Date, default: Date.now },
    }],
  },
  { timestamps: true }
);

// Hash password before save
userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, 12);
  next();
});

// Compare password
userSchema.methods.comparePassword = async function (candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

// Remove password from JSON output
userSchema.methods.toJSON = function () {
  const obj = this.toObject();
  delete obj.password;
  return obj;
};

module.exports = mongoose.model('User', userSchema);
