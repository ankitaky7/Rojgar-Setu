require('dotenv').config();
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const connectDB = require('./config/db');
const User = require('./models/User');
const { parseLatLng } = require('./utils/validation');

// Default center: Salt Lake Sector V, Kolkata
const DEFAULT_LAT = 22.5726;
const DEFAULT_LNG = 88.4339;

/**
 * Offset a center [lat, lng] by distanceKm at bearingDeg to produce GeoJSON [lng, lat].
 */
function offsetCoordinates(centerLat, centerLng, distanceKm, bearingDeg) {
  const bearingRad = (bearingDeg * Math.PI) / 180;
  const dLat = (distanceKm * Math.cos(bearingRad)) / 111.32;
  const cosLat = Math.max(0.1, Math.cos((centerLat * Math.PI) / 180));
  const dLng = (distanceKm * Math.sin(bearingRad)) / (111.32 * cosLat);

  const targetLat = Number((centerLat + dLat).toFixed(6));
  const targetLng = Number((centerLng + dLng).toFixed(6));
  return [targetLng, targetLat]; // Strictly GeoJSON [longitude, latitude]
}

const SAMPLE_WORKERS = [
  {
    name: 'Ramesh Kumar',
    email: 'ramesh.plumber@rojgarsetu.in',
    phone: '+91 98301 11201',
    skills: ['Plumber'],
    dailyRate: 650,
    rating: 4.8,
    distanceKm: 1.2,
    bearingDeg: 35,
  },
  {
    name: 'Suresh Mandal',
    email: 'suresh.electrician@rojgarsetu.in',
    phone: '+91 98304 51209',
    skills: ['Electrician'],
    dailyRate: 700,
    rating: 4.9,
    distanceKm: 1.8,
    bearingDeg: 115,
  },
  {
    name: 'Mahesh Das',
    email: 'mahesh.mason@rojgarsetu.in',
    phone: '+91 98302 22304',
    skills: ['Mason'],
    dailyRate: 750,
    rating: 4.7,
    distanceKm: 2.4,
    bearingDeg: 210,
  },
  {
    name: 'Bikash Biswas',
    email: 'bikash.carpenter@rojgarsetu.in',
    phone: '+91 98303 33405',
    skills: ['Carpenter'],
    dailyRate: 720,
    rating: 4.8,
    distanceKm: 3.6,
    bearingDeg: 300,
  },
  {
    name: 'Dipak Halder',
    email: 'dipak.helper@rojgarsetu.in',
    phone: '+91 98305 44506',
    skills: ['Helper'],
    dailyRate: 500,
    rating: 4.6,
    distanceKm: 4.4,
    bearingDeg: 70,
  },
  {
    name: 'Tapan Sarkar',
    email: 'tapan.plumber@rojgarsetu.in',
    phone: '+91 98306 55607',
    skills: ['Plumber', 'Helper'],
    dailyRate: 600,
    rating: 4.7,
    distanceKm: 5.8,
    bearingDeg: 165,
  },
  {
    name: 'Anirban Ghosh',
    email: 'anirban.electrician@rojgarsetu.in',
    phone: '+91 98307 66708',
    skills: ['Electrician'],
    dailyRate: 780,
    rating: 4.9,
    distanceKm: 6.7,
    bearingDeg: 255,
  },
  {
    name: 'Kalyan Roy',
    email: 'kalyan.mason@rojgarsetu.in',
    phone: '+91 98308 77809',
    skills: ['Mason', 'Carpenter'],
    dailyRate: 800,
    rating: 4.8,
    distanceKm: 7.5,
    bearingDeg: 335,
  },
];

async function seed() {
  try {
    const cliLat = process.argv[2];
    const cliLng = process.argv[3];

    const { lat: centerLat, lng: centerLng } =
      cliLat !== undefined && cliLng !== undefined
        ? parseLatLng(cliLat, cliLng)
        : { lat: DEFAULT_LAT, lng: DEFAULT_LNG };

    await connectDB();

    // Guarantee 2dsphere index exists before any $nearSphere query runs
    await User.init();
    await User.syncIndexes();

    const hashedPassword = await bcrypt.hash('password123', 10);

    for (const worker of SAMPLE_WORKERS) {
      const coordinates = offsetCoordinates(
        centerLat,
        centerLng,
        worker.distanceKm,
        worker.bearingDeg
      );

      await User.findOneAndUpdate(
        { email: worker.email },
        {
          $set: {
            name: worker.name,
            email: worker.email,
            phone: worker.phone,
            password: hashedPassword,
            role: 'worker',
            skills: worker.skills,
            dailyRate: worker.dailyRate,
            isAvailable: true,
            rating: worker.rating,
            location: {
              type: 'Point',
              coordinates,
            },
          },
        },
        { upsert: true, new: true, runValidators: true }
      );
    }

    const indexes = await User.collection.indexes();
    console.log(`Seeded ${SAMPLE_WORKERS.length} online workers around (${centerLat}, ${centerLng}).`);
    console.log('Verified User indexes:', indexes.map((idx) => idx.key));
  } catch (error) {
    console.error('Seed failed:', error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

seed();
