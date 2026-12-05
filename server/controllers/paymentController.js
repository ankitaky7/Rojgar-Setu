const crypto = require('crypto');
const mongoose = require('mongoose');
const User = require('../models/User');
const { ALLOWED_SKILLS } = require('../models/User');
const Booking = require('../models/Booking');
const Payment = require('../models/Payment');
const { getRazorpayClient } = require('../config/razorpay');
const { populateBookingParties } = require('./bookingController');

/**
 * POST /api/payments/create-order
 * Employer-only: compute booking total server-side, create Razorpay order in paise,
 * and persist pending_payment Booking + created Payment records.
 */
async function createOrder(req, res) {
  try {
    const {
      workerId,
      skill,
      durationDays,
      startDate,
      arrivalTime,
      workAddress,
      taskDescription,
    } = req.body;

    if (!workerId || !mongoose.isValidObjectId(workerId)) {
      return res.status(400).json({ message: 'Valid workerId is required.' });
    }

    const days = Number(durationDays);
    if (!Number.isInteger(days) || days < 1 || days > 3) {
      return res.status(400).json({ message: 'durationDays must be an integer between 1 and 3.' });
    }

    if (!workAddress || !String(workAddress).trim()) {
      return res.status(400).json({ message: 'workAddress is required.' });
    }

    const worker = await User.findById(workerId).select('-password -__v');
    if (!worker || worker.role !== 'worker') {
      return res.status(404).json({ message: 'Target worker not found.' });
    }

    if (!Number.isFinite(worker.dailyRate) || worker.dailyRate <= 0) {
      return res.status(400).json({ message: 'Worker does not have a valid daily rate.' });
    }

    let resolvedSkill = worker.skills?.[0] || 'Helper';
    if (skill !== undefined && String(skill).trim() !== '') {
      const matched = ALLOWED_SKILLS.find(
        (s) => s.toLowerCase() === String(skill).trim().toLowerCase()
      );
      if (!matched) {
        return res.status(400).json({
          message: `Invalid skill. Allowed: ${ALLOWED_SKILLS.join(', ')}.`,
        });
      }
      resolvedSkill = matched;
    }

    // Server-side authoritative pricing (never trust client-supplied amounts)
    const totalAmount = worker.dailyRate * days;
    const amountInPaise = Math.round(totalAmount * 100);

    const razorpay = getRazorpayClient();
    const order = await razorpay.orders.create({
      amount: amountInPaise,
      currency: 'INR',
      receipt: `rs_${Date.now()}_${worker._id.toString().slice(-6)}`,
      notes: {
        employerId: req.user._id.toString(),
        workerId: worker._id.toString(),
        durationDays: String(days),
      },
    });

    const parsedStartDate = startDate ? new Date(startDate) : new Date();
    if (Number.isNaN(parsedStartDate.getTime())) {
      return res.status(400).json({ message: 'Invalid startDate.' });
    }

    const booking = await Booking.create({
      employerId: req.user._id,
      workerId: worker._id,
      skill: resolvedSkill,
      durationDays: days,
      startDate: parsedStartDate,
      arrivalTime: arrivalTime ? String(arrivalTime).trim() : '09:00',
      workAddress: String(workAddress).trim(),
      taskDescription: taskDescription ? String(taskDescription).trim() : '',
      dailyRateSnapshot: worker.dailyRate,
      totalAmount,
      status: 'pending_payment',
      razorpayOrderId: order.id,
    });

    await Payment.create({
      bookingId: booking._id,
      employerId: req.user._id,
      workerId: worker._id,
      razorpayOrderId: order.id,
      amount: totalAmount,
      currency: order.currency || 'INR',
      status: 'created',
    });

    return res.status(201).json({
      orderId: order.id,
      amount: order.amount, // in paise for Razorpay Checkout
      totalAmount, // in INR
      currency: order.currency || 'INR',
      bookingId: booking._id,
      keyId: process.env.RAZORPAY_KEY_ID,
    });
  } catch (error) {
    const status = error.statusCode || error.response?.status || 500;
    const msg = error.error?.description || error.message || 'Failed to create payment order.';
    return res.status(status).json({ message: msg });
  }
}

/**
 * POST /api/payments/verify
 * Employer-only: verify Razorpay HMAC-SHA256 signature with timingSafeEqual,
 * mark Payment paid, transition Booking to 'requested', and notify worker via Socket.io.
 */
async function verifyPayment(req, res) {
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return res.status(400).json({
        verified: false,
        message: 'razorpay_order_id, razorpay_payment_id, and razorpay_signature are required.',
      });
    }

    const payment = await Payment.findOne({
      razorpayOrderId: String(razorpay_order_id).trim(),
      employerId: req.user._id,
    }).select('-__v');

    if (!payment) {
      return res.status(404).json({ verified: false, message: 'Payment record not found.' });
    }

    const booking = await Booking.findOne({
      _id: payment.bookingId,
      employerId: req.user._id,
    }).select('-__v');

    if (!booking) {
      return res.status(404).json({ verified: false, message: 'Associated booking not found.' });
    }

    const secret = (process.env.RAZORPAY_KEY_SECRET || '').trim();
    if (!secret) {
      return res.status(500).json({ verified: false, message: 'Razorpay secret not configured.' });
    }

    const expectedSignature = crypto
      .createHmac('sha256', secret)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest('hex');

    const expectedBuf = Buffer.from(expectedSignature, 'utf8');
    const providedBuf = Buffer.from(String(razorpay_signature).trim(), 'utf8');
    const isValid =
      expectedBuf.length === providedBuf.length &&
      crypto.timingSafeEqual(expectedBuf, providedBuf);

    if (!isValid) {
      if (payment.status !== 'paid') {
        payment.status = 'failed';
        payment.razorpayPaymentId = String(razorpay_payment_id).trim();
        payment.razorpaySignature = String(razorpay_signature).trim();
        await payment.save();
      }
      return res.status(400).json({
        verified: false,
        message: 'Invalid Razorpay payment signature.',
      });
    }

    // Idempotency guard for already-verified payments
    if (payment.status === 'paid' && booking.status !== 'pending_payment') {
      await populateBookingParties(booking);
      return res.status(200).json({
        verified: true,
        alreadyVerified: true,
        booking,
        payment,
      });
    }

    payment.status = 'paid';
    payment.razorpayPaymentId = String(razorpay_payment_id).trim();
    payment.razorpaySignature = String(razorpay_signature).trim();
    await payment.save();

    booking.status = 'requested';
    booking.razorpayPaymentId = String(razorpay_payment_id).trim();
    await booking.save();
    await populateBookingParties(booking);

    const io = req.app.get('io');
    if (io) {
      const workerRoomId = booking.workerId?._id
        ? booking.workerId._id.toString()
        : booking.workerId.toString();
      io.to(`user:${workerRoomId}`).emit('booking:newRequest', { booking });
    }

    return res.status(200).json({
      verified: true,
      booking,
      payment,
    });
  } catch (error) {
    return res.status(500).json({
      verified: false,
      message: 'Payment verification failed.',
      error: error.message,
    });
  }
}

module.exports = {
  createOrder,
  verifyPayment,
};
