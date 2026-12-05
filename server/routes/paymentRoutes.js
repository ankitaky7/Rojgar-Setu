const express = require('express');
const { createOrder, verifyPayment } = require('../controllers/paymentController');
const { verifyToken, requireRole } = require('../middleware/authMiddleware');

const router = express.Router();

router.post('/create-order', verifyToken, requireRole('employer'), createOrder);
router.post('/verify', verifyToken, requireRole('employer'), verifyPayment);

module.exports = router;
