const nodemailer = require('nodemailer');

const transporter = nodemailer.createTransport({
  host:   process.env.EMAIL_HOST   || 'smtp.gmail.com',
  port:   parseInt(process.env.EMAIL_PORT) || 587,
  secure: false,
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

const FROM = process.env.EMAIL_FROM || 'ForkClock <noreply@forkclock.com>';

// ─── HTML Template Helper ─────────────────────────────────────────────────────
function baseTemplate(content) {
  return `
  <!DOCTYPE html>
  <html><head><meta charset="utf-8"><style>
    body { font-family: 'Helvetica Neue', Arial, sans-serif; background: #f7f5f0; margin: 0; padding: 0; }
    .wrapper { max-width: 560px; margin: 40px auto; background: #fff; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 24px rgba(0,0,0,0.08); }
    .header { background: #1a1714; padding: 32px; text-align: center; }
    .logo { font-size: 1.6rem; color: #fff; font-weight: 700; letter-spacing: -0.5px; }
    .logo span { color: #e8612a; }
    .body { padding: 36px; }
    h2 { color: #1a1714; font-size: 1.3rem; margin: 0 0 12px; }
    p { color: #555; font-size: 0.95rem; line-height: 1.6; margin: 0 0 16px; }
    .order-box { background: #f7f5f0; border-radius: 10px; padding: 20px; margin: 20px 0; }
    .order-row { display: flex; justify-content: space-between; padding: 6px 0; font-size: 0.9rem; color: #333; border-bottom: 1px solid #e8e3da; }
    .order-row:last-child { border-bottom: none; font-weight: 700; color: #1a1714; }
    .btn { display: inline-block; background: #e8612a; color: #fff; padding: 12px 28px; border-radius: 40px; text-decoration: none; font-weight: 600; font-size: 0.9rem; margin-top: 8px; }
    .footer { background: #f0ede6; padding: 20px 36px; text-align: center; font-size: 0.78rem; color: #999; }
    .status-badge { display: inline-block; background: #eaf4ee; color: #2a7a4b; padding: 4px 14px; border-radius: 40px; font-size: 0.82rem; font-weight: 600; }
  </style></head>
  <body><div class="wrapper">
    <div class="header"><div class="logo">Fork<span>Clock</span></div></div>
    <div class="body">${content}</div>
    <div class="footer">© ${new Date().getFullYear()} ForkClock. All rights reserved.<br>You received this because you placed an order with us.</div>
  </div></body></html>`;
}

// ─── Welcome Email ─────────────────────────────────────────────────────────────
async function sendWelcomeEmail(user) {
  try {
    await transporter.sendMail({
      from: FROM,
      to: user.email,
      subject: '🍽 Welcome to ForkClock!',
      html: baseTemplate(`
        <h2>Welcome, ${user.name}! 👋</h2>
        <p>We're thrilled to have you on board. With ForkClock, you can browse our menu, place instant orders, or schedule meals for whenever you need them.</p>
        <p><strong>Here's what you can do:</strong></p>
        <ul style="color:#555;font-size:0.93rem;line-height:2;">
          <li>🍕 Browse our full restaurant menu</li>
          <li>📅 Schedule orders days in advance</li>
          <li>🔄 Set up recurring weekly meal plans</li>
          <li>🛵 Track your delivery in real time</li>
        </ul>
        <a href="${process.env.CLIENT_URL || '#'}" class="btn">Start Ordering →</a>
      `),
    });
  } catch (err) {
    console.error('Welcome email failed:', err.message);
  }
}

// ─── Order Confirmation Email ─────────────────────────────────────────────────
async function sendOrderConfirmationEmail(user, order) {
  try {
    const itemsHTML = order.items
      .map(i => `<div class="order-row"><span>${i.emoji || '🍽'} ${i.name} ×${i.quantity}</span><span>$${(i.price * i.quantity).toFixed(2)}</span></div>`)
      .join('');

    const scheduledText = order.isScheduled
      ? `<p>⏰ Your order is <strong>scheduled for ${new Date(order.scheduledFor).toLocaleString()}</strong>${order.recurrence !== 'none' ? ` (repeats ${order.recurrence})` : ''}.</p>`
      : `<p>✅ Your order has been <strong>confirmed</strong> and is being prepared!</p>`;

    await transporter.sendMail({
      from: FROM,
      to: user.email,
      subject: `🧾 Order ${order.orderNumber} Confirmed — ForkClock`,
      html: baseTemplate(`
        <h2>Order Confirmed! 🎉</h2>
        ${scheduledText}
        <div class="order-box">
          ${itemsHTML}
          <div class="order-row"><span>Delivery fee</span><span>$${order.deliveryFee.toFixed(2)}</span></div>
          <div class="order-row"><span>Tax</span><span>$${order.tax.toFixed(2)}</span></div>
          <div class="order-row"><span>Total</span><span>$${order.total.toFixed(2)}</span></div>
        </div>
        <p>📍 Delivering to: <strong>${order.deliveryAddress.street}, ${order.deliveryAddress.city}</strong></p>
        <p>Order #: <strong>${order.orderNumber}</strong></p>
        <a href="${process.env.CLIENT_URL || '#'}/tracking" class="btn">Track Your Order →</a>
      `),
    });
  } catch (err) {
    console.error('Confirmation email failed:', err.message);
  }
}

// ─── Order Status Update Email ─────────────────────────────────────────────────
async function sendOrderStatusEmail(user, order) {
  const statusMessages = {
    preparing:   { emoji: '🍳', title: 'Your order is being prepared!', body: "Our chefs are cooking up your meal. Hang tight — it'll be ready soon!" },
    'on-the-way':{ emoji: '🛵', title: "Your order is on the way!", body: 'Your delivery rider has picked up your order and is heading your way.' },
    delivered:   { emoji: '🏠', title: 'Your order has been delivered!', body: 'Enjoy your meal! We hope you love every bite. Come back soon.' },
    cancelled:   { emoji: '❌', title: 'Your order has been cancelled', body: 'Your order has been cancelled. If you were charged, a refund will be processed within 3-5 days.' },
  };

  const info = statusMessages[order.status];
  if (!info) return;

  try {
    await transporter.sendMail({
      from: FROM,
      to: user.email,
      subject: `${info.emoji} Order ${order.orderNumber} — ${info.title}`,
      html: baseTemplate(`
        <h2>${info.emoji} ${info.title}</h2>
        <p>${info.body}</p>
        <p>Order #: <strong>${order.orderNumber}</strong></p>
        <p>Status: <span class="status-badge">${order.status}</span></p>
        <a href="${process.env.CLIENT_URL || '#'}/tracking" class="btn">View Order →</a>
      `),
    });
  } catch (err) {
    console.error('Status email failed:', err.message);
  }
}

// ─── OTP / Forgot Password Email ─────────────────────────────────────────────
async function sendOTPEmail(user, otp) {
  try {
    await transporter.sendMail({
      from: FROM,
      to: user.email,
      subject: '🔐 Your ForkClock Password Reset OTP',
      html: baseTemplate(`
        <h2>Password Reset Request 🔐</h2>
        <p>Hi ${user.name}, we received a request to reset your ForkClock password.</p>
        <p>Your one-time password (OTP) is:</p>
        <div style="text-align:center;margin:24px 0">
          <div style="display:inline-block;background:#f7f5f0;border:2px dashed #e8612a;border-radius:12px;padding:18px 36px;font-size:2.2rem;font-weight:700;letter-spacing:10px;color:#1a1714">${otp}</div>
        </div>
        <p style="color:#e8612a;font-weight:600">⏱ This OTP is valid for 10 minutes only.</p>
        <p>If you did not request a password reset, please ignore this email. Your account is safe.</p>
      `),
    });
  } catch (err) {
    console.error('OTP email failed:', err.message);
  }
}

module.exports = { sendWelcomeEmail, sendOrderConfirmationEmail, sendOrderStatusEmail, sendOTPEmail };
