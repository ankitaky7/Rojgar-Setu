const express = require('express');
const {
  getNearbyWorkers,
  updateAvailability,
  updateProfile,
} = require('../controllers/workerController');
const { verifyToken, requireRole } = require('../middleware/authMiddleware');

const router = express.Router();

router.get('/nearby', verifyToken, requireRole('employer'), getNearbyWorkers);
router.patch('/availability', verifyToken, requireRole('worker'), updateAvailability);
router.patch('/profile', verifyToken, requireRole('worker'), updateProfile);

module.exports = router;
