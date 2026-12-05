const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { ALLOWED_ROLES } = require('../models/User');
const { parseLatLng, parseSkills, parsePositiveRate } = require('../utils/validation');

function signToken(user) {
  return jwt.sign(
    { id: user._id.toString(), role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: '7d' }
  );
}

function sanitizeUser(userDoc) {
  const obj = typeof userDoc.toObject === 'function' ? userDoc.toObject() : { ...userDoc };
  delete obj.password;
  delete obj.__v;
  return obj;
}

/**
 * POST /api/auth/register
 * Register a new worker or employer account.
 */
async function register(req, res) {
  try {
    const { name, email, phone, password, role, skills, dailyRate, lat, lng } = req.body;

    if (!name || !email || !phone || !password || !role) {
      return res.status(400).json({ message: 'name, email, phone, password, and role are required.' });
    }

    if (!ALLOWED_ROLES.includes(role)) {
      return res.status(400).json({ message: `role must be one of: ${ALLOWED_ROLES.join(', ')}.` });
    }

    if (String(password).length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters.' });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const existing = await User.findOne({ email: normalizedEmail }).select('_id');
    if (existing) {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }

    let validatedSkills = [];
    let validatedRate = 500;

    if (role === 'worker') {
      validatedSkills = parseSkills(skills);
      validatedRate = dailyRate !== undefined ? parsePositiveRate(dailyRate) : 500;
    }

    let coordinates = [0, 0];
    if (lat !== undefined && lng !== undefined && lat !== null && lng !== null) {
      coordinates = parseLatLng(lat, lng).coordinates;
    }

    const hashedPassword = await bcrypt.hash(String(password), 10);

    const createdUser = await User.create({
      name: String(name).trim(),
      email: normalizedEmail,
      phone: String(phone).trim(),
      password: hashedPassword,
      role,
      skills: validatedSkills,
      dailyRate: validatedRate,
      location: {
        type: 'Point',
        coordinates,
      },
    });

    const token = signToken(createdUser);
    return res.status(201).json({
      token,
      user: sanitizeUser(createdUser),
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({ message: error.message });
    }
    if (error.code === 11000) {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }
    return res.status(500).json({ message: 'Registration failed.', error: error.message });
  }
}

/**
 * POST /api/auth/login
 * Authenticate existing user and return JWT + sanitized profile.
 */
async function login(req, res) {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required.' });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail }).select('+password -__v');

    if (!user) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    const isMatch = await bcrypt.compare(String(password), user.password);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    const token = signToken(user);
    return res.status(200).json({
      token,
      user: sanitizeUser(user),
    });
  } catch (error) {
    return res.status(500).json({ message: 'Login failed.', error: error.message });
  }
}

/**
 * GET /api/auth/me
 * Return current authenticated user profile.
 */
async function getMe(req, res) {
  return res.status(200).json({
    user: sanitizeUser(req.user),
  });
}

module.exports = {
  register,
  login,
  getMe,
};
