const Order = require('../models/Order');
const { sendOrderConfirmationEmail } = require('./email');
const User = require('../models/User');

/**
 * Called every minute by cron job.
 * Finds scheduled orders whose scheduledFor time has arrived,
 * transitions them to 'confirmed', and spawns next occurrence if recurring.
 */
async function processScheduledOrders() {
  try {
    const now = new Date();

    // Find all scheduled orders that are due
    const dueOrders = await Order.find({
      status: 'scheduled',
      scheduledFor: { $lte: now },
    }).populate('user', 'name email');

    for (const order of dueOrders) {
      // Activate this order
      order.status = 'confirmed';
      order.confirmedAt = new Date();

      // Create next recurrence if needed
      if (order.recurrence && order.recurrence !== 'none' && order.nextOccurrence) {
        const nextDate = new Date(order.nextOccurrence);
        let newNextOccurrence = null;

        if (order.recurrence === 'daily') {
          newNextOccurrence = new Date(nextDate);
          newNextOccurrence.setDate(newNextOccurrence.getDate() + 1);
        } else if (order.recurrence === 'weekly') {
          newNextOccurrence = new Date(nextDate);
          newNextOccurrence.setDate(newNextOccurrence.getDate() + 7);
        } else if (order.recurrence === 'monthly') {
          newNextOccurrence = new Date(nextDate);
          newNextOccurrence.setMonth(newNextOccurrence.getMonth() + 1);
        }

        // Spawn the next scheduled order
        await Order.create({
          user:          order.user._id,
          items:         order.items,
          status:        'scheduled',
          isScheduled:   true,
          scheduledFor:  nextDate,
          recurrence:    order.recurrence,
          nextOccurrence: newNextOccurrence,
          deliveryAddress: order.deliveryAddress,
          specialInstructions: order.specialInstructions,
          subtotal:      order.subtotal,
          deliveryFee:   order.deliveryFee,
          tax:           order.tax,
          total:         order.total,
          paymentStatus: 'pending',
        });

        console.log(`♻️  Spawned next ${order.recurrence} order for user ${order.user._id}`);
      }

      await order.save();
      await sendOrderConfirmationEmail(order.user, order);
      console.log(`✅ Activated scheduled order ${order.orderNumber}`);
    }

    if (dueOrders.length > 0) {
      console.log(`[Scheduler] Processed ${dueOrders.length} scheduled order(s)`);
    }
  } catch (err) {
    console.error('[Scheduler] Error:', err.message);
  }
}

module.exports = { processScheduledOrders };
