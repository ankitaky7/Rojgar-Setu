const express = require('express');
const { getMyBookings, respondToBooking } = require('../controllers/bookingController');
const { verifyToken, requireRole } = require('../middleware/authMiddleware');

const router = express.Router();

router.get('/my', verifyToken, getMyBookings);
router.patch('/:id/respond', verifyToken, requireRole('worker'), respondToBooking);

module.exports = router;
