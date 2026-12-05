const { ALLOWED_SKILLS } = require('../models/User');

/**
 * Validate latitude and longitude inputs and convert to GeoJSON [lng, lat].
 * Returns { lat, lng, coordinates: [lng, lat] } or throws an Error with statusCode 400.
 */
function parseLatLng(latInput, lngInput) {
  const lat = Number(latInput);
  const lng = Number(lngInput);

  if (
    latInput === undefined ||
    lngInput === undefined ||
    latInput === '' ||
    lngInput === '' ||
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    lat < -90 ||
    lat > 90 ||
    lng < -180 ||
    lng > 180
  ) {
    const err = new Error('Valid numeric lat (-90..90) and lng (-180..180) are required.');
    err.statusCode = 400;
    throw err;
  }

  return { lat, lng, coordinates: [lng, lat] };
}

/**
 * Validate and deduplicate worker skills against ALLOWED_SKILLS.
 */
function parseSkills(skillsInput) {
  if (!Array.isArray(skillsInput) || skillsInput.length === 0) {
    const err = new Error(`At least one valid skill is required (${ALLOWED_SKILLS.join(', ')}).`);
    err.statusCode = 400;
    throw err;
  }

  const normalized = [...new Set(skillsInput.map((s) => String(s).trim()))];
  const invalid = normalized.filter((s) => !ALLOWED_SKILLS.includes(s));

  if (invalid.length > 0) {
    const err = new Error(`Invalid skill(s): ${invalid.join(', ')}. Allowed: ${ALLOWED_SKILLS.join(', ')}.`);
    err.statusCode = 400;
    throw err;
  }

  return normalized;
}

/**
 * Validate that dailyRate is a finite positive number (> 0).
 */
function parsePositiveRate(rateInput) {
  const rate = Number(rateInput);
  if (!Number.isFinite(rate) || rate <= 0) {
    const err = new Error('dailyRate must be a positive number.');
    err.statusCode = 400;
    throw err;
  }
  return rate;
}

/**
 * Compute Haversine distance in kilometers rounded to 1 decimal place.
 */
function haversineKm(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const earthRadiusKm = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;

  const distance = earthRadiusKm * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(distance * 10) / 10;
}

module.exports = {
  parseLatLng,
  parseSkills,
  parsePositiveRate,
  haversineKm,
};
