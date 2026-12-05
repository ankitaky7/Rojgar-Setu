const User = require('../models/User');
const { ALLOWED_SKILLS } = require('../models/User');
const {
  parseLatLng,
  parseSkills,
  parsePositiveRate,
  haversineKm,
} = require('../utils/validation');
const {
  emitWorkerStatusUpdate,
  clearDisconnectTimer,
} = require('../sockets/socketHandler');

/**
 * GET /api/workers/nearby?lat=&lng=&radius=&skill=
 * Discover online workers within clamped 3-10 km radius using MongoDB $nearSphere.
 */
async function getNearbyWorkers(req, res) {
  try {
    const { lat: rawLat, lng: rawLng, radius: rawRadius, skill: rawSkill } = req.query;
    const { lat, lng, coordinates } = parseLatLng(rawLat, rawLng);

    const parsedRadius = Number(rawRadius);
    const clampedRadius = Number.isFinite(parsedRadius)
      ? Math.min(10, Math.max(3, parsedRadius))
      : 5;

    const query = {
      role: 'worker',
      isAvailable: true,
      location: {
        $nearSphere: {
          $geometry: {
            type: 'Point',
            coordinates,
          },
          $maxDistance: clampedRadius * 1000,
        },
      },
    };

    if (rawSkill && String(rawSkill).trim() !== '' && String(rawSkill).trim().toLowerCase() !== 'all') {
      const normalizedSkill = ALLOWED_SKILLS.find(
        (s) => s.toLowerCase() === String(rawSkill).trim().toLowerCase()
      );
      if (!normalizedSkill) {
        return res.status(400).json({
          message: `Invalid skill filter. Allowed: All, ${ALLOWED_SKILLS.join(', ')}.`,
        });
      }
      query.skills = normalizedSkill;
    }

    const workerDocs = await User.find(query).select('-password -__v').lean();

    const workers = workerDocs.map((worker) => {
      const [wLng = 0, wLat = 0] = worker.location?.coordinates || [];
      return {
        ...worker,
        distanceKm: haversineKm(lat, lng, wLat, wLng),
      };
    });

    return res.status(200).json({
      radiusKm: clampedRadius,
      count: workers.length,
      workers,
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({ message: error.message });
    }
    return res.status(500).json({ message: 'Failed to query nearby workers.', error: error.message });
  }
}

/**
 * PATCH /api/workers/availability
 * Toggle worker online/offline status, optionally update [lng, lat], and sync via Socket.io.
 */
async function updateAvailability(req, res) {
  try {
    const { isAvailable, lat, lng } = req.body;

    if (typeof isAvailable !== 'boolean') {
      return res.status(400).json({ message: 'isAvailable must be a boolean.' });
    }

    const update = { isAvailable };

    if (lat !== undefined || lng !== undefined) {
      const { lat: parsedLat, lng: parsedLng, coordinates } = parseLatLng(lat, lng);
      if (!(parsedLat === 0 && parsedLng === 0)) {
        update.location = {
          type: 'Point',
          coordinates,
        };
      }
    }

    clearDisconnectTimer(req.user._id.toString());

    const updatedWorker = await User.findByIdAndUpdate(
      req.user._id,
      { $set: update },
      { new: true, runValidators: true }
    ).select('-password -__v');

    emitWorkerStatusUpdate(req.app.get('io'), updatedWorker);

    return res.status(200).json({ user: updatedWorker });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({ message: error.message });
    }
    return res.status(500).json({ message: 'Failed to update availability.', error: error.message });
  }
}

/**
 * PATCH /api/workers/profile
 * Update worker dailyRate, skills, and optionally availability, syncing online changes via Socket.io.
 */
async function updateProfile(req, res) {
  try {
    const { dailyRate, skills, isAvailable } = req.body;
    const update = {};

    if (dailyRate !== undefined) {
      update.dailyRate = parsePositiveRate(dailyRate);
    }

    if (skills !== undefined) {
      update.skills = parseSkills(skills);
    }

    if (isAvailable !== undefined) {
      if (typeof isAvailable !== 'boolean') {
        return res.status(400).json({ message: 'isAvailable must be a boolean.' });
      }
      update.isAvailable = isAvailable;
    }

    if (Object.keys(update).length === 0) {
      return res.status(400).json({
        message: 'Provide at least one field to update: dailyRate, skills, or isAvailable.',
      });
    }

    const updatedWorker = await User.findByIdAndUpdate(
      req.user._id,
      { $set: update },
      { new: true, runValidators: true }
    ).select('-password -__v');

    if (updatedWorker?.isAvailable || isAvailable !== undefined) {
      emitWorkerStatusUpdate(req.app.get('io'), updatedWorker);
    }

    return res.status(200).json({ user: updatedWorker });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({ message: error.message });
    }
    return res.status(500).json({ message: 'Failed to update worker profile.', error: error.message });
  }
}

module.exports = {
  getNearbyWorkers,
  updateAvailability,
  updateProfile,
};
