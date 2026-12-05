export const SEEDED_DEMO_LOCATION = {
  lat: 22.5726,
  lng: 88.4339,
  label: 'Sector 5, Kolkata (Demo)',
};

/**
 * Convert MongoDB GeoJSON [longitude, latitude] to Leaflet [latitude, longitude].
 * Returns null if coordinates are missing, invalid, or [0, 0].
 */
export function geoJsonToLatLng(coordinates) {
  if (!Array.isArray(coordinates) || coordinates.length !== 2) {
    return null;
  }
  const [lng, lat] = coordinates;
  if (
    typeof lat !== 'number' ||
    typeof lng !== 'number' ||
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    (lat === 0 && lng === 0)
  ) {
    return null;
  }
  return [lat, lng];
}

/**
 * Compute Haversine distance in kilometers rounded to 1 decimal place.
 */
export function haversineKm(lat1, lng1, lat2, lng2) {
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

/**
 * Extract up to 2 uppercase initials from a user's display name.
 */
export function getInitials(name = '') {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'RS';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}
