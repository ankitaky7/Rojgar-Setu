const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { parseLatLng } = require('../utils/validation');

const DISCONNECT_GRACE_MS = 15000;
const disconnectTimers = new Map();

function clearDisconnectTimer(workerId) {
  const existing = disconnectTimers.get(workerId);
  if (existing) {
    clearTimeout(existing);
    disconnectTimers.delete(workerId);
  }
}

function isZeroCoordinates(lat, lng) {
  return lat === 0 && lng === 0;
}

function buildWorkerMovedPayload(worker) {
  const [lng = 0, lat = 0] = worker.location?.coordinates || [];
  return {
    workerId: worker._id.toString(),
    name: worker.name,
    skills: worker.skills,
    dailyRate: worker.dailyRate,
    rating: worker.rating,
    isAvailable: worker.isAvailable,
    lat,
    lng,
  };
}

/**
 * Broadcast worker presence or removal to all subscribed employer radar sockets.
 */
function emitWorkerStatusUpdate(io, worker) {
  if (!io || !worker) return;
  const workerId = worker._id.toString();

  if (worker.isAvailable) {
    const [lng = 0, lat = 0] = worker.location?.coordinates || [];
    if (!isZeroCoordinates(lat, lng)) {
      io.to('employers:radar').emit('map:workerMoved', buildWorkerMovedPayload(worker));
    }
    return;
  }

  io.to('employers:radar').emit('map:workerRemoved', { workerId });
}

function extractHandshakeToken(socket) {
  const authToken = socket.handshake.auth?.token;
  const headerToken = socket.handshake.headers?.authorization;
  const raw = authToken || headerToken || '';

  if (typeof raw !== 'string') return '';
  return raw.startsWith('Bearer ') ? raw.slice(7).trim() : raw.trim();
}

/**
 * Configure Socket.io JWT authentication, user rooms, and live worker location handlers.
 */
function registerSocketHandlers(io) {
  io.use(async (socket, next) => {
    try {
      const token = extractHandshakeToken(socket);
      if (!token) {
        return next(new Error('Authentication token missing.'));
      }

      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(decoded.id).select('-password -__v');

      if (!user) {
        return next(new Error('User associated with token no longer exists.'));
      }

      socket.user = user;
      return next();
    } catch (_error) {
      return next(new Error('Invalid or expired authentication token.'));
    }
  });

  io.on('connection', (socket) => {
    const userId = socket.user._id.toString();
    socket.join(`user:${userId}`);

    if (socket.user.role === 'employer') {
      socket.join('employers:radar');
      return;
    }

    if (socket.user.role !== 'worker') {
      return;
    }

    clearDisconnectTimer(userId);

    socket.on('worker:updateLocation', async (payload = {}, ack) => {
      try {
        const { lat, lng, coordinates } = parseLatLng(payload?.lat, payload?.lng);
        if (isZeroCoordinates(lat, lng)) {
          if (typeof ack === 'function') ack({ ok: false, message: 'Zero coordinates ignored.' });
          return;
        }

        const updatedWorker = await User.findByIdAndUpdate(
          userId,
          {
            $set: {
              location: {
                type: 'Point',
                coordinates,
              },
            },
          },
          { new: true, runValidators: true }
        ).select('-password -__v');

        if (updatedWorker?.isAvailable) {
          emitWorkerStatusUpdate(io, updatedWorker);
        }

        if (typeof ack === 'function') ack({ ok: true });
      } catch (_error) {
        if (typeof ack === 'function') ack({ ok: false, message: 'Invalid coordinates.' });
      }
    });

    socket.on('worker:toggleStatus', async (payload = {}, ack) => {
      try {
        if (typeof payload?.isAvailable !== 'boolean') {
          if (typeof ack === 'function') ack({ ok: false, message: 'isAvailable must be a boolean.' });
          return;
        }

        clearDisconnectTimer(userId);

        const update = { isAvailable: payload.isAvailable };

        if (payload.lat !== undefined || payload.lng !== undefined) {
          try {
            const { lat, lng, coordinates } = parseLatLng(payload.lat, payload.lng);
            if (!isZeroCoordinates(lat, lng)) {
              update.location = {
                type: 'Point',
                coordinates,
              };
            }
          } catch (_coordErr) {
            // Ignore invalid optional coordinates without breaking status toggle
          }
        }

        const updatedWorker = await User.findByIdAndUpdate(
          userId,
          { $set: update },
          { new: true, runValidators: true }
        ).select('-password -__v');

        emitWorkerStatusUpdate(io, updatedWorker);

        if (typeof ack === 'function') {
          ack({ ok: true, isAvailable: updatedWorker?.isAvailable ?? false });
        }
      } catch (error) {
        if (typeof ack === 'function') ack({ ok: false, message: error.message });
      }
    });

    socket.on('disconnect', async () => {
      try {
        const activeSockets = await io.in(`user:${userId}`).fetchSockets();
        if (activeSockets.length > 0) {
          return;
        }

        clearDisconnectTimer(userId);

        const timer = setTimeout(async () => {
          disconnectTimers.delete(userId);
          try {
            const reconnected = await io.in(`user:${userId}`).fetchSockets();
            if (reconnected.length > 0) return;

            const updatedWorker = await User.findByIdAndUpdate(
              userId,
              { $set: { isAvailable: false } },
              { new: true }
            ).select('-password -__v');

            if (updatedWorker) {
              emitWorkerStatusUpdate(io, updatedWorker);
            }
          } catch (timerErr) {
            console.error('Worker disconnect cleanup failed:', timerErr.message);
          }
        }, DISCONNECT_GRACE_MS);

        disconnectTimers.set(userId, timer);
      } catch (error) {
        console.error('Disconnect handler error:', error.message);
      }
    });
  });
}

module.exports = {
  registerSocketHandlers,
  buildWorkerMovedPayload,
  emitWorkerStatusUpdate,
  clearDisconnectTimer,
};
