const express = require("express");
const router = express.Router();
const jwt = require("jsonwebtoken");
const { body, validationResult } = require("express-validator");
const User = require("../models/User");
const { protect } = require("../middleware/auth");
const { sendWelcomeEmail, sendOTPEmail } = require("../utils/email");

// In-memory OTP store: { email: { otp, expiresAt } }
const otpStore = {};

const signToken = (id) =>
  jwt.sign({ id }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRE || "7d",
  });

// POST /api/auth/register
router.post(
  "/register",
  [
    body("name").trim().notEmpty().withMessage("Name is required"),

    body("email")
      .trim()
      .isEmail()
      .withMessage("Please enter a valid email address"),

    body("password")
      .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&]).{8,}$/)
      .withMessage(
        "Password must contain at least 8 characters, one uppercase letter, one lowercase letter, one number and one special character",
      ),

    body("phone")
      .matches(/^[0-9]{10}$/)
      .withMessage("Phone number must contain exactly 10 digits"),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, errors: errors.array() });
    }

    try {
      const { name, email, password, phone } = req.body;

      const existing = await User.findOne({ email });
      if (existing) {
        return res
          .status(409)
          .json({ success: false, message: "Email already registered" });
      }

      const user = await User.create({ name, email, password, phone });
      await sendWelcomeEmail(user);

      const token = signToken(user._id);
      res.status(201).json({ success: true, token, user });
    } catch (err) {
      res.status(500).json({ success: false, message: err.message });
    }
  },
);

// POST /api/auth/login
router.post(
  "/login",
  [
    body("email").isEmail().withMessage("Valid email required"),
    body("password").notEmpty().withMessage("Password required"),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, errors: errors.array() });
    }

    try {
      const { email, password } = req.body;

      const user = await User.findOne({ email }).select("+password");
      if (!user || !(await user.comparePassword(password))) {
        return res
          .status(401)
          .json({ success: false, message: "Invalid email or password" });
      }

      user.lastLogin = new Date();
      await user.save({ validateBeforeSave: false });

      const token = signToken(user._id);
      res.json({ success: true, token, user });
    } catch (err) {
      res.status(500).json({ success: false, message: err.message });
    }
  },
);

// GET /api/auth/me
router.get("/me", protect, async (req, res) => {
  res.json({ success: true, user: req.user });
});

// PUT /api/auth/profile
router.put("/profile", protect, async (req, res) => {
  try {
    const { name, phone, addresses } = req.body;

    // Validate phone number
    if (phone && !/^[0-9]{10}$/.test(phone)) {
      return res.status(400).json({
        success: false,
        message: "Phone number must contain exactly 10 digits",
      });
    }

    const user = await User.findByIdAndUpdate(
      req.user._id,
      {
        name,
        phone,
        addresses,
      },
      {
        new: true,
        runValidators: true,
      },
    );

    res.json({
      success: true,
      user,
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err.message,
    });
  }
});

// PUT /api/auth/change-password
router.put("/change-password", protect, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;

    // Password validation
    const passwordRegex =
      /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&]).{8,}$/;

    if (!passwordRegex.test(newPassword)) {
      return res.status(400).json({
        success: false,
        message:
          "Password must contain at least 8 characters, one uppercase letter, one lowercase letter, one number and one special character",
      });
    }

    const user = await User.findById(req.user._id).select("+password");

    if (!(await user.comparePassword(currentPassword))) {
      return res.status(401).json({
        success: false,
        message: "Current password is incorrect",
      });
    }

    user.password = newPassword;

    await user.save();

    res.json({
      success: true,
      message: "Password updated successfully",
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err.message,
    });
  }
});

// POST /api/auth/forgot-password — send OTP to email
router.post(
  "/forgot-password",
  [body("email").isEmail().withMessage("Valid email required")],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty())
      return res
        .status(400)
        .json({ success: false, message: "Valid email required" });
    try {
      const { email } = req.body;
      const user = await User.findOne({ email });
      // Always respond OK to prevent email enumeration
      if (!user)
        return res.json({
          success: true,
          message: "If this email exists, an OTP has been sent.",
        });

      const otp = Math.floor(100000 + Math.random() * 900000).toString();
      otpStore[email] = { otp, expiresAt: Date.now() + 10 * 60 * 1000 }; // 10 min expiry

      await sendOTPEmail(user, otp);
      res.json({
        success: true,
        message: "OTP sent to your email. Valid for 10 minutes.",
      });
    } catch (err) {
      res.status(500).json({ success: false, message: err.message });
    }
  },
);

// POST /api/auth/verify-otp — verify OTP
router.post(
  "/verify-otp",
  [
    body("email").isEmail().withMessage("Valid email required"),
    body("otp").notEmpty().withMessage("OTP required"),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty())
      return res
        .status(400)
        .json({ success: false, message: errors.array()[0].msg });
    const { email, otp } = req.body;
    const record = otpStore[email];
    if (!record)
      return res
        .status(400)
        .json({ success: false, message: "No OTP requested for this email." });
    if (Date.now() > record.expiresAt) {
      delete otpStore[email];
      return res.status(400).json({
        success: false,
        message: "OTP has expired. Please request a new one.",
      });
    }
    if (record.otp !== otp)
      return res
        .status(400)
        .json({ success: false, message: "Invalid OTP. Please try again." });
    res.json({ success: true, message: "OTP verified." });
  },
);

// POST /api/auth/reset-password — set new password after OTP verified
router.post(
  "/reset-password",
  [
    body("email").isEmail().withMessage("Valid email required"),
    body("otp").notEmpty().withMessage("OTP required"),
    body("newPassword")
      .isLength({ min: 6 })
      .withMessage("Password min 6 chars"),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      const validationErrors = {};

      errors.array().forEach((err) => {
        validationErrors[err.path] = err.msg;
      });

      return res.status(400).json({
        success: false,
        errors: validationErrors,
      });
    }
    const { email, otp, newPassword } = req.body;
    const record = otpStore[email];
    if (!record)
      return res
        .status(400)
        .json({ success: false, message: "No OTP requested for this email." });
    if (Date.now() > record.expiresAt) {
      delete otpStore[email];
      return res.status(400).json({
        success: false,
        message: "OTP has expired. Please request a new one.",
      });
    }
    if (record.otp !== otp)
      return res.status(400).json({ success: false, message: "Invalid OTP." });
    try {
      const user = await User.findOne({ email }).select("+password");
      if (!user)
        return res
          .status(404)
          .json({ success: false, message: "User not found." });
      user.password = newPassword;
      await user.save();
      delete otpStore[email];
      res.json({
        success: true,
        message: "Password reset successfully. You can now log in.",
      });
    } catch (err) {
      res.status(500).json({ success: false, message: err.message });
    }
  },
);

module.exports = router;
