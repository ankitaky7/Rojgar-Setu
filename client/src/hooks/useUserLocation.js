import { useCallback, useEffect, useState } from 'react';
import { SEEDED_DEMO_LOCATION } from '../utils/geo';

export default function useUserLocation() {
  const [coords, setCoords] = useState(null);
  const [label, setLabel] = useState(SEEDED_DEMO_LOCATION.label);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const applyFallback = useCallback((message = '') => {
    setCoords({
      lat: SEEDED_DEMO_LOCATION.lat,
      lng: SEEDED_DEMO_LOCATION.lng,
    });
    setLabel(SEEDED_DEMO_LOCATION.label);
    setError(message);
    setLoading(false);
  }, []);

  const requestBrowserLocation = useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      applyFallback('Browser geolocation unavailable; showing Sector 5, Kolkata demo area.');
      return;
    }

    setLoading(true);
    setError('');

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat = Number(position.coords.latitude.toFixed(6));
        const lng = Number(position.coords.longitude.toFixed(6));
        setCoords({ lat, lng });
        setLabel('Current GPS Location');
        setError('');
        setLoading(false);
      },
      () => {
        applyFallback('GPS permission denied or timed out; showing Sector 5, Kolkata demo area.');
      },
      {
        enableHighAccuracy: true,
        timeout: 5000,
        maximumAge: 60000,
      }
    );
  }, [applyFallback]);

  useEffect(() => {
    let mounted = true;

    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      if (mounted) {
        applyFallback('Browser geolocation unavailable; showing Sector 5, Kolkata demo area.');
      }
      return () => {
        mounted = false;
      };
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        if (!mounted) return;
        const lat = Number(position.coords.latitude.toFixed(6));
        const lng = Number(position.coords.longitude.toFixed(6));
        setCoords({ lat, lng });
        setLabel('Current GPS Location');
        setError('');
        setLoading(false);
      },
      () => {
        if (!mounted) return;
        applyFallback('GPS permission denied or timed out; showing Sector 5, Kolkata demo area.');
      },
      {
        enableHighAccuracy: true,
        timeout: 5000,
        maximumAge: 60000,
      }
    );

    return () => {
      mounted = false;
    };
  }, [applyFallback]);

  const setManualLocation = useCallback((latInput, lngInput, customLabel) => {
    const lat = Number(latInput);
    const lng = Number(lngInput);

    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      lat < -90 ||
      lat > 90 ||
      lng < -180 ||
      lng > 180 ||
      (lat === 0 && lng === 0)
    ) {
      return {
        ok: false,
        error: 'Enter valid non-zero latitude (-90..90) and longitude (-180..180).',
      };
    }

    setCoords({ lat, lng });
    setLabel(customLabel || `Custom (${lat.toFixed(4)}, ${lng.toFixed(4)})`);
    setError('');
    setLoading(false);
    return { ok: true, error: '' };
  }, []);

  const resetToDemoPreset = useCallback(() => {
    setCoords({
      lat: SEEDED_DEMO_LOCATION.lat,
      lng: SEEDED_DEMO_LOCATION.lng,
    });
    setLabel(SEEDED_DEMO_LOCATION.label);
    setError('');
    setLoading(false);
  }, []);

  return {
    coords,
    label,
    loading,
    error,
    setManualLocation,
    requestBrowserLocation,
    resetToDemoPreset,
  };
}
