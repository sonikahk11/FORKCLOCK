const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const dotenv = require('dotenv');
const cron = require('node-cron');

dotenv.config();

const app = express();

// ─── Middleware ────────────────────────────────────────────────────────────────
app.use(cors({ origin: process.env.CLIENT_URL || '*', credentials: true }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ─── Routes ───────────────────────────────────────────────────────────────────
app.use('/api/auth',     require('./routes/auth'));
app.use('/api/menu',     require('./routes/menu'));
app.use('/api/orders',   require('./routes/orders'));
app.use('/api/payments', require('./routes/payments'));
app.use('/api/admin',    require('./routes/admin'));

// ─── New Feature Routes ────────────────────────────────────────────────────────
const { router: reviewsRouter }  = require('./routes/reviews');
const { router: couponsRouter }  = require('./routes/coupons');
const { router: loyaltyRouter }  = require('./routes/loyalty');

app.use('/api/reviews',  reviewsRouter);
app.use('/api/coupons',  couponsRouter);
app.use('/api/loyalty',  loyaltyRouter);

// ─── Health Check ─────────────────────────────────────────────────────────────
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// ─── Global Error Handler ─────────────────────────────────────────────────────
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(err.statusCode || 500).json({
    success: false,
    message: err.message || 'Internal Server Error',
  });
});

// ─── MongoDB Connection ───────────────────────────────────────────────────────
mongoose
  .connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/forkclock')
  .then(() => {
    console.log('✅ MongoDB connected');
    startCronJobs();
    const PORT = process.env.PORT || 5000;
    app.listen(PORT, () => console.log(`🚀 Server running on port ${PORT}`));
  })
  .catch((err) => {
    console.error('❌ MongoDB connection error:', err.message);
    process.exit(1);
  });

// ─── Cron Jobs (Scheduled Order Processing) ───────────────────────────────────
function startCronJobs() {
  const { processScheduledOrders } = require('./utils/scheduler');
  // Run every minute to check for orders that need to be dispatched
  cron.schedule('* * * * *', async () => {
    await processScheduledOrders();
  });
  console.log('⏰ Cron job started: scheduled order processor');
}
