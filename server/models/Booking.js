const mongoose = require('mongoose');
const { ALLOWED_SKILLS } = require('./User');

const BOOKING_STATUSES = [
  'pending_payment',
  'requested',
  'accepted',
  'declined',
  'completed',
  'cancelled',
];

const bookingSchema = new mongoose.Schema(
  {
    employerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    workerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    skill: {
      type: String,
      enum: ALLOWED_SKILLS,
      required: true,
    },
    durationDays: {
      type: Number,
      enum: [1, 2, 3],
      required: true,
    },
    startDate: {
      type: Date,
      default: Date.now,
    },
    arrivalTime: {
      type: String,
      default: '09:00',
      trim: true,
    },
    workAddress: {
      type: String,
      required: true,
      trim: true,
    },
    taskDescription: {
      type: String,
      default: '',
      trim: true,
    },
    dailyRateSnapshot: {
      type: Number,
      min: 1,
    },
    totalAmount: {
      type: Number,
      required: true,
      min: 1,
    },
    status: {
      type: String,
      enum: BOOKING_STATUSES,
      default: 'pending_payment',
    },
    razorpayOrderId: {
      type: String,
      trim: true,
    },
    razorpayPaymentId: {
      type: String,
      trim: true,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_doc, ret) => {
        delete ret.__v;
        return ret;
      },
    },
  }
);

const Booking = mongoose.model('Booking', bookingSchema);

module.exports = Booking;
module.exports.BOOKING_STATUSES = BOOKING_STATUSES;
