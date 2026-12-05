const mongoose = require('mongoose');

const ALLOWED_ROLES = ['worker', 'employer'];
const ALLOWED_SKILLS = ['Plumber', 'Mason', 'Electrician', 'Carpenter', 'Helper'];

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
    },
    phone: {
      type: String,
      required: [true, 'Phone number is required'],
      trim: true,
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      select: false,
    },
    role: {
      type: String,
      enum: ALLOWED_ROLES,
      required: [true, 'Role is required'],
    },
    skills: {
      type: [
        {
          type: String,
          enum: ALLOWED_SKILLS,
        },
      ],
      default: [],
    },
    dailyRate: {
      type: Number,
      default: 500,
      validate: {
        validator: (val) => typeof val === 'number' && Number.isFinite(val) && val > 0,
        message: 'dailyRate must be a positive number.',
      },
    },
    isAvailable: {
      type: Boolean,
      default: false,
    },
    rating: {
      type: Number,
      default: 4.8,
      min: 0,
      max: 5,
    },
    location: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point',
      },
      coordinates: {
        type: [Number],
        default: [0, 0], // Strictly [longitude, latitude]
        validate: {
          validator: (coords) =>
            Array.isArray(coords) &&
            coords.length === 2 &&
            coords.every((n) => typeof n === 'number' && Number.isFinite(n)),
          message: 'Location coordinates must be [longitude, latitude] finite numbers.',
        },
      },
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_doc, ret) => {
        delete ret.password;
        delete ret.__v;
        return ret;
      },
    },
  }
);

userSchema.index({ location: '2dsphere' });

const User = mongoose.model('User', userSchema);

module.exports = User;
module.exports.ALLOWED_ROLES = ALLOWED_ROLES;
module.exports.ALLOWED_SKILLS = ALLOWED_SKILLS;
