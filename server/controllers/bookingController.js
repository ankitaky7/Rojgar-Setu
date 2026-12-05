const mongoose = require('mongoose');
const Booking = require('../models/Booking');

const SAFE_COUNTERPART_FIELDS = 'name phone skills dailyRate rating';

async function populateBookingParties(booking) {
  return booking.populate([
    { path: 'employerId', select: SAFE_COUNTERPART_FIELDS },
    { path: 'workerId', select: SAFE_COUNTERPART_FIELDS },
  ]);
}

/**
 * GET /api/bookings/my
 * Return role-filtered bookings sorted newest-first with safe counterpart fields.
 */
async function getMyBookings(req, res) {
  try {
    const filter =
      req.user.role === 'employer'
        ? { employerId: req.user._id }
        : { workerId: req.user._id };

    const bookings = await Booking.find(filter)
      .sort({ createdAt: -1 })
      .populate('employerId', SAFE_COUNTERPART_FIELDS)
      .populate('workerId', SAFE_COUNTERPART_FIELDS)
      .select('-__v');

    return res.status(200).json({ bookings });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to load bookings.', error: error.message });
  }
}

/**
 * PATCH /api/bookings/:id/respond
 * Worker-only endpoint to accept or decline a paid ('requested') booking.
 */
async function respondToBooking(req, res) {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: 'Invalid booking ID.' });
    }

    if (status !== 'accepted' && status !== 'declined') {
      return res.status(400).json({ message: "status must be 'accepted' or 'declined'." });
    }

    const booking = await Booking.findById(id).select('-__v');
    if (!booking) {
      return res.status(404).json({ message: 'Booking not found.' });
    }

    if (booking.workerId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'You are not authorized to respond to this booking.' });
    }

    if (booking.status !== 'requested') {
      const code = booking.status === 'pending_payment' ? 400 : 409;
      return res.status(code).json({
        message: `Cannot respond to booking in '${booking.status}' state.`,
      });
    }

    booking.status = status;
    await booking.save();
    await populateBookingParties(booking);

    const io = req.app.get('io');
    if (io) {
      const employerRoomId = booking.employerId?._id
        ? booking.employerId._id.toString()
        : booking.employerId.toString();
      io.to(`user:${employerRoomId}`).emit('booking:updated', { booking });
    }

    return res.status(200).json({ booking });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to update booking status.', error: error.message });
  }
}

module.exports = {
  getMyBookings,
  respondToBooking,
  populateBookingParties,
  SAFE_COUNTERPART_FIELDS,
};
