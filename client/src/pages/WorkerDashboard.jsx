import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api/axios';
import { BrandLogo } from '../components/Navbar';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { SEEDED_DEMO_LOCATION, geoJsonToLatLng, getInitials, haversineKm } from '../utils/geo';

const GPS_THROTTLE_MS = 6000;

function formatBookingDate(dateValue) {
  if (!dateValue) return 'Today';
  const parsed = new Date(dateValue);
  if (Number.isNaN(parsed.getTime())) return 'Scheduled';
  return parsed.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export default function WorkerDashboard() {
  const { user, setUser, logout } = useAuth();
  const { socket, isConnected } = useSocket();
  const navigate = useNavigate();

  const initialCoords = useMemo(() => {
    const pair = geoJsonToLatLng(user?.location?.coordinates);
    return pair ? { lat: pair[0], lng: pair[1] } : null;
  }, [user?.location?.coordinates]);

  const [isAvailable, setIsAvailable] = useState(Boolean(user?.isAvailable));
  const [togglingStatus, setTogglingStatus] = useState(false);
  const [workerCoords, setWorkerCoords] = useState(initialCoords);
  const [gpsStatusMessage, setGpsStatusMessage] = useState('');

  const [editingRate, setEditingRate] = useState(false);
  const [rateInput, setRateInput] = useState(String(user?.dailyRate || 500));
  const [savingRate, setSavingRate] = useState(false);
  const [rateError, setRateError] = useState('');

  const [bookings, setBookings] = useState([]);
  const [loadingBookings, setLoadingBookings] = useState(true);
  const [bookingsError, setBookingsError] = useState('');
  const [respondingId, setRespondingId] = useState(null);

  const lastGpsEmitRef = useRef(0);
  const watchIdRef = useRef(null);

  useEffect(() => {
    setIsAvailable(Boolean(user?.isAvailable));
    setRateInput(String(user?.dailyRate || 500));
  }, [user?.isAvailable, user?.dailyRate]);

  const fetchBookings = useCallback(async () => {
    setLoadingBookings(true);
    setBookingsError('');
    try {
      const { data } = await api.get('/bookings/my');
      setBookings(Array.isArray(data.bookings) ? data.bookings : []);
    } catch (err) {
      setBookingsError(err.response?.data?.message || 'Unable to load bookings.');
    } finally {
      setLoadingBookings(false);
    }
  }, []);

  useEffect(() => {
    fetchBookings();
  }, [fetchBookings]);

  // Real-time incoming paid hire requests
  useEffect(() => {
    if (!socket) return undefined;

    function handleNewRequest(payload) {
      const incoming = payload?.booking;
      if (!incoming || !incoming._id) return;

      setBookings((prev) => {
        const exists = prev.some((b) => b._id === incoming._id);
        if (exists) {
          return prev.map((b) => (b._id === incoming._id ? incoming : b));
        }
        return [incoming, ...prev];
      });
    }

    socket.on('booking:newRequest', handleNewRequest);
    return () => {
      socket.off('booking:newRequest', handleNewRequest);
    };
  }, [socket]);

  // Throttled GPS watcher active strictly while worker is ONLINE
  useEffect(() => {
    if (!isAvailable) {
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
      lastGpsEmitRef.current = 0;
      return undefined;
    }

    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      const fallback = workerCoords || {
        lat: SEEDED_DEMO_LOCATION.lat,
        lng: SEEDED_DEMO_LOCATION.lng,
      };
      setWorkerCoords(fallback);
      setGpsStatusMessage(
        'Browser GPS unavailable; broadcasting Sector 5, Kolkata demo coordinates.'
      );
      if (socket) {
        socket.emit('worker:updateLocation', fallback);
      }
      return undefined;
    }

    watchIdRef.current = navigator.geolocation.watchPosition(
      (position) => {
        const lat = Number(position.coords.latitude.toFixed(6));
        const lng = Number(position.coords.longitude.toFixed(6));
        setWorkerCoords({ lat, lng });
        setGpsStatusMessage('');

        const now = Date.now();
        if (socket && now - lastGpsEmitRef.current >= GPS_THROTTLE_MS) {
          lastGpsEmitRef.current = now;
          socket.emit('worker:updateLocation', { lat, lng });
        }
      },
      () => {
        const fallback = workerCoords || {
          lat: SEEDED_DEMO_LOCATION.lat,
          lng: SEEDED_DEMO_LOCATION.lng,
        };
        setWorkerCoords(fallback);
        setGpsStatusMessage(
          'GPS permission denied or unavailable; using fallback coordinates so employers can still find you.'
        );
        if (socket && lastGpsEmitRef.current === 0) {
          lastGpsEmitRef.current = Date.now();
          socket.emit('worker:updateLocation', fallback);
        }
      },
      {
        enableHighAccuracy: true,
        maximumAge: 5000,
        timeout: 10000,
      }
    );

    return () => {
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
    };
  }, [isAvailable, socket]);

  async function handleToggleAvailability() {
    if (togglingStatus) return;

    const nextOnline = !isAvailable;
    setTogglingStatus(true);
    setGpsStatusMessage('');

    const coordsToSend = nextOnline
      ? workerCoords || { lat: SEEDED_DEMO_LOCATION.lat, lng: SEEDED_DEMO_LOCATION.lng }
      : null;

    try {
      const payload = { isAvailable: nextOnline };
      if (coordsToSend) {
        payload.lat = coordsToSend.lat;
        payload.lng = coordsToSend.lng;
        setWorkerCoords(coordsToSend);
      }

      const { data } = await api.patch('/workers/availability', payload);
      setIsAvailable(Boolean(data.user.isAvailable));
      setUser(data.user);

      if (socket) {
        socket.emit('worker:toggleStatus', payload);
      }
    } catch (err) {
      setBookingsError(err.response?.data?.message || 'Unable to update online status.');
    } finally {
      setTogglingStatus(false);
    }
  }

  async function handleBroadcastDemoLocation() {
    const demo = { lat: SEEDED_DEMO_LOCATION.lat, lng: SEEDED_DEMO_LOCATION.lng };
    setWorkerCoords(demo);
    setGpsStatusMessage('Broadcasted Sector 5, Kolkata demo coordinates.');
    try {
      const { data } = await api.patch('/workers/availability', {
        isAvailable,
        ...demo,
      });
      setUser(data.user);
      if (socket && isAvailable) {
        lastGpsEmitRef.current = Date.now();
        socket.emit('worker:updateLocation', demo);
      }
    } catch (err) {
      setGpsStatusMessage(err.response?.data?.message || 'Failed to broadcast demo coordinates.');
    }
  }

  async function handleSaveRate(event) {
    event.preventDefault();
    setRateError('');

    const parsed = Number(rateInput);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setRateError('Enter a positive ₹/day rate.');
      return;
    }

    setSavingRate(true);
    try {
      const { data } = await api.patch('/workers/profile', { dailyRate: parsed });
      setUser(data.user);
      setEditingRate(false);
    } catch (err) {
      setRateError(err.response?.data?.message || 'Failed to update daily rate.');
    } finally {
      setSavingRate(false);
    }
  }

  async function handleRespond(bookingId, decision) {
    setRespondingId(bookingId);
    setBookingsError('');
    try {
      const { data } = await api.patch(`/bookings/${bookingId}/respond`, { status: decision });
      setBookings((prev) => prev.map((b) => (b._id === bookingId ? data.booking : b)));
    } catch (err) {
      setBookingsError(err.response?.data?.message || 'Unable to respond to booking request.');
    } finally {
      setRespondingId(null);
    }
  }

  function handleLogout() {
    logout();
    navigate('/', { replace: true });
  }

  const incomingRequests = useMemo(
    () => bookings.filter((b) => b.status === 'requested'),
    [bookings]
  );

  const activeJobs = useMemo(
    () => bookings.filter((b) => b.status === 'accepted'),
    [bookings]
  );

  const monthlyEarnings = useMemo(
    () =>
      bookings
        .filter((b) => b.status === 'accepted' || b.status === 'completed')
        .reduce((sum, b) => sum + Number(b.totalAmount || 0), 0),
    [bookings]
  );

  const primarySkill = user?.skills?.[0] || 'Worker';
  const locationDisplay = workerCoords
    ? `${workerCoords.lat.toFixed(4)}, ${workerCoords.lng.toFixed(4)}`
    : 'Sector 5, Kolkata';

  return (
    <div className="min-h-screen flex flex-col bg-canvas-bg text-light-on-surface font-body antialiased">
      {/* Top Application Bar */}
      <header className="bg-card-bg border-b border-card-border sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-gutter-md sm:px-page-margin h-16 flex items-center justify-between gap-gutter-md">
          <div className="flex items-center gap-gutter-sm">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt-blue rounded"
            >
              <BrandLogo size="sm" />
            </button>
            <span className="hidden sm:inline-block px-2 py-0.5 rounded bg-light-secondary-container text-deep-slate font-label text-label-sm">
              Worker Portal
            </span>
          </div>

          <div className="flex items-center gap-gutter-md">
            <div className="hidden md:flex items-center gap-gutter-xs text-neutral-text">
              <span
                className="material-symbols-outlined text-title-md text-cobalt-blue"
                aria-hidden="true"
              >
                location_on
              </span>
              <span className="font-body text-body-md tabular-nums">{locationDisplay}</span>
            </div>

            <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-light-surface-container border border-card-border font-label text-label-sm text-deep-slate">
              <span
                className={`w-2 h-2 rounded-full ${isConnected ? 'bg-emerald-green' : 'bg-warning-amber'}`}
                aria-hidden="true"
              />
              {isConnected ? 'Live' : 'Syncing'}
            </span>

            <div className="flex items-center gap-gutter-sm">
              <div
                className="w-9 h-9 rounded-full bg-cobalt-blue-tint border border-cobalt-blue-border flex items-center justify-center font-headline text-label-md text-light-primary shrink-0"
                aria-hidden="true"
              >
                {getInitials(user?.name)}
              </div>
              <div className="hidden md:block">
                <p className="font-label text-label-lg text-deep-slate leading-tight">
                  {user?.name}
                </p>
                <p className="font-body text-body-sm text-light-tertiary">
                  {primarySkill} · Verified
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              className="px-3 py-1.5 rounded bg-card-bg border border-card-border text-deep-slate hover:bg-light-surface-container font-label text-label-md transition-colors duration-state-change"
            >
              Logout
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-gutter-md sm:px-page-margin py-gutter-lg flex flex-col gap-gutter-lg">
        {/* Prominent Top Availability Banner Card */}
        <section
          aria-label="Availability status"
          className={`bg-card-bg border border-card-border border-l-4 ${
            isAvailable ? 'border-l-emerald-green' : 'border-l-light-outline'
          } rounded-md p-gutter-lg flex flex-col md:flex-row md:items-center justify-between gap-gutter-md`}
        >
          <div className="flex items-center gap-gutter-md">
            <button
              type="button"
              role="switch"
              aria-checked={isAvailable}
              aria-label="Toggle online GPS availability"
              disabled={togglingStatus}
              onClick={handleToggleAvailability}
              className={`relative inline-flex h-9 w-16 shrink-0 cursor-pointer items-center rounded-full p-1 transition-colors duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-green focus-visible:ring-offset-2 disabled:opacity-60 ${
                isAvailable ? 'bg-emerald-green' : 'bg-light-outline'
              }`}
            >
              <span
                className={`inline-block h-7 w-7 rounded-full bg-card-bg shadow transition-transform duration-state-change ${
                  isAvailable ? 'translate-x-7' : 'translate-x-0'
                }`}
              />
            </button>

            <div className="flex flex-col gap-0.5">
              <div className="flex items-center gap-gutter-sm flex-wrap">
                <span
                  className={`w-2.5 h-2.5 rounded-full ${
                    isAvailable ? 'bg-emerald-green animate-pulse' : 'bg-neutral-subtle'
                  }`}
                  aria-hidden="true"
                />
                <h1 className="font-headline text-title-lg text-deep-slate">
                  {isAvailable
                    ? 'You are ONLINE · Live GPS active within 10 km'
                    : 'You are OFFLINE · Hidden from nearby radar'}
                </h1>
              </div>
              <p className="font-body text-body-md text-neutral-text">
                {isAvailable
                  ? 'Nearby homeowners and contractors can see your profile and send 1–3 day hire requests.'
                  : 'Switch online to broadcast your GPS location and accept direct ₹0-commission jobs.'}
              </p>
            </div>
          </div>

          {/* Inline Editable Daily Rate Badge */}
          <div className="flex flex-col items-start md:items-end gap-1.5 shrink-0">
            {editingRate ? (
              <form onSubmit={handleSaveRate} className="flex items-center gap-gutter-xs flex-wrap">
                <div className="relative flex items-center">
                  <span className="absolute left-2.5 font-headline text-body-md text-deep-slate pointer-events-none">
                    ₹
                  </span>
                  <input
                    type="number"
                    min="1"
                    step="50"
                    value={rateInput}
                    onChange={(e) => setRateInput(e.target.value)}
                    aria-label="Daily rate in rupees"
                    className="w-28 rounded-full border border-cobalt-blue bg-card-bg pl-7 pr-3 py-1.5 font-label text-label-lg text-deep-slate tabular-nums focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={savingRate}
                  className="px-3 py-1.5 rounded-full bg-light-primary text-light-on-primary hover:bg-cobalt-blue-hover font-label text-label-md disabled:opacity-60"
                >
                  {savingRate ? 'Saving...' : 'Save'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditingRate(false);
                    setRateError('');
                    setRateInput(String(user?.dailyRate || 500));
                  }}
                  className="px-3 py-1.5 rounded-full bg-card-bg border border-card-border text-neutral-text hover:text-deep-slate font-label text-label-md"
                >
                  Cancel
                </button>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setRateError('');
                  setEditingRate(true);
                }}
                className="inline-flex items-center gap-gutter-sm px-gutter-md py-2.5 rounded-full bg-light-surface-container border border-card-border hover:border-deep-slate text-deep-slate transition-colors duration-state-change"
              >
                <span className="font-label text-label-lg tabular-nums">
                  Daily Rate: ₹{Number(user?.dailyRate || 500).toLocaleString('en-IN')}/day
                </span>
                <span className="material-symbols-outlined text-title-md text-neutral-text" aria-hidden="true">
                  edit
                </span>
              </button>
            )}
            {rateError && <p className="font-body text-body-sm text-light-error">{rateError}</p>}
          </div>
        </section>

        {/* GPS Fallback / Demo Helper Notice */}
        {(gpsStatusMessage || isAvailable) && (
          <div className="rounded bg-card-bg border border-card-border px-gutter-md py-2.5 flex flex-wrap items-center justify-between gap-gutter-sm text-body-sm text-neutral-text">
            <span>
              {gpsStatusMessage ||
                `Live GPS coordinates: ${locationDisplay} (throttled every 6s while online)`}
            </span>
            <button
              type="button"
              onClick={handleBroadcastDemoLocation}
              className="font-label text-label-md text-cobalt-blue hover:underline shrink-0"
            >
              Use Sector 5 Demo GPS (22.5726, 88.4339)
            </button>
          </div>
        )}

        {/* 3 Metric Cards */}
        <section aria-label="Performance metrics" className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md items-stretch">
          <article className="bg-card-bg border border-card-border rounded-md p-gutter-lg flex flex-col gap-gutter-xs h-full">
            <div className="flex items-center justify-between">
              <span className="font-label text-label-md text-neutral-text">Active Bookings</span>
              <span className="material-symbols-outlined text-light-primary text-title-lg" aria-hidden="true">
                work
              </span>
            </div>
            <p className="font-headline text-headline-lg text-deep-slate tabular-nums">
              {activeJobs.length}
            </p>
            <p className="font-body text-body-sm text-neutral-subtle">Confirmed &amp; scheduled</p>
          </article>

          <article className="bg-card-bg border border-card-border rounded-md p-gutter-lg flex flex-col gap-gutter-xs h-full">
            <div className="flex items-center justify-between">
              <span className="font-label text-label-md text-neutral-text">Pending Requests</span>
              <span
                className="material-symbols-outlined text-warning-amber text-title-lg"
                aria-hidden="true"
              >
                notifications_active
              </span>
            </div>
            <p className="font-headline text-headline-lg text-deep-slate tabular-nums">
              {incomingRequests.length}
            </p>
            <p className="font-body text-body-sm text-neutral-subtle">Awaiting your response</p>
          </article>

          <article className="bg-card-bg border border-card-border rounded-md p-gutter-lg flex flex-col gap-gutter-xs h-full">
            <div className="flex items-center justify-between">
              <span className="font-label text-label-md text-neutral-text">Monthly Earnings</span>
              <span
                className="material-symbols-outlined text-light-tertiary text-title-lg"
                aria-hidden="true"
              >
                payments
              </span>
            </div>
            <p className="font-headline text-headline-lg text-deep-slate tabular-nums">
              ₹{monthlyEarnings.toLocaleString('en-IN')}
            </p>
            <p className="font-body text-body-sm text-light-tertiary">100% direct · ₹0 fee</p>
          </article>
        </section>

        {bookingsError && (
          <div className="rounded bg-light-error-container border border-light-error/30 px-gutter-md py-2.5 text-body-md text-light-on-error-container">
            {bookingsError}
          </div>
        )}

        {/* Incoming Hire Requests & Active Jobs */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
          {/* Incoming Hire Requests (7 cols) */}
          <section aria-label="Incoming hire requests" className="lg:col-span-7 flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-headline-sm text-deep-slate">
                Incoming Hire Requests
              </h2>
              <span className="px-2.5 py-0.5 rounded-full bg-light-primary text-light-on-primary font-label text-label-sm tabular-nums">
                {incomingRequests.length} New
              </span>
            </div>

            {loadingBookings ? (
              <div className="bg-card-bg border border-card-border rounded-md p-gutter-lg text-center font-body text-body-md text-neutral-text">
                Loading hire requests...
              </div>
            ) : incomingRequests.length === 0 ? (
              <div className="bg-card-bg border border-card-border rounded-md p-gutter-lg text-center flex flex-col items-center gap-gutter-xs">
                <span
                  className="material-symbols-outlined text-headline-md text-neutral-subtle"
                  aria-hidden="true"
                >
                  inbox
                </span>
                <p className="font-title text-title-md text-deep-slate">No pending requests yet</p>
                <p className="font-body text-body-sm text-neutral-text">
                  Stay online to receive prepaid 1–3 day bookings from nearby employers.
                </p>
              </div>
            ) : (
              incomingRequests.map((booking) => {
                const employerName = booking.employerId?.name || 'Local Employer';
                const rateUsed = booking.dailyRateSnapshot || user?.dailyRate || 500;
                const isUpdating = respondingId === booking._id;
                const distanceHint =
                  workerCoords && booking.employerId?.location?.coordinates
                    ? `${haversineKm(
                        workerCoords.lat,
                        workerCoords.lng,
                        booking.employerId.location.coordinates[1],
                        booking.employerId.location.coordinates[0]
                      )} km away · `
                    : '';

                return (
                  <article
                    key={booking._id}
                    className="bg-card-bg border border-card-border rounded-md p-gutter-lg flex flex-col gap-gutter-md"
                  >
                    <div className="flex items-start justify-between gap-gutter-md">
                      <div className="flex flex-col gap-1">
                        <div className="flex items-center gap-gutter-sm flex-wrap">
                          <h3 className="font-title text-title-lg text-deep-slate">
                            {employerName}
                          </h3>
                          <span className="px-2.5 py-0.5 rounded-full bg-cobalt-blue-tint text-light-primary font-label text-label-sm">
                            {booking.durationDays} {booking.durationDays === 1 ? 'Day' : 'Days'}
                          </span>
                          <span className="px-2 py-0.5 rounded bg-light-secondary-container text-deep-slate font-label text-label-sm">
                            {booking.skill}
                          </span>
                        </div>
                        <p className="font-body text-body-sm text-neutral-text tabular-nums">
                          {distanceHint}
                          {booking.workAddress} · {formatBookingDate(booking.startDate)} at{' '}
                          {booking.arrivalTime || '09:00'}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="font-headline text-headline-md text-deep-slate tabular-nums">
                          ₹{Number(booking.totalAmount).toLocaleString('en-IN')}
                        </p>
                        <p className="font-body text-body-sm text-light-tertiary tabular-nums">
                          ₹{Number(rateUsed).toLocaleString('en-IN')}/day × {booking.durationDays}
                        </p>
                      </div>
                    </div>

                    {booking.taskDescription && (
                      <p className="font-body text-body-md text-neutral-text bg-canvas-bg border border-card-border rounded p-3">
                        {booking.taskDescription}
                      </p>
                    )}

                    <div className="flex items-center gap-gutter-sm">
                      <button
                        type="button"
                        disabled={isUpdating}
                        onClick={() => handleRespond(booking._id, 'accepted')}
                        className="flex-1 py-2.5 px-gutter-md rounded bg-light-tertiary text-light-on-tertiary hover:bg-emerald-green disabled:opacity-60 font-label text-label-lg inline-flex items-center justify-center gap-gutter-xs transition-colors duration-state-change"
                      >
                        <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                          check
                        </span>
                        <span>{isUpdating ? 'Updating...' : 'Accept Job'}</span>
                      </button>
                      <button
                        type="button"
                        disabled={isUpdating}
                        onClick={() => handleRespond(booking._id, 'declined')}
                        className="px-gutter-lg py-2.5 rounded bg-card-bg border border-card-border text-deep-slate hover:bg-light-surface-container disabled:opacity-60 font-label text-label-lg transition-colors duration-state-change"
                      >
                        Decline
                      </button>
                    </div>
                  </article>
                );
              })
            )}
          </section>

          {/* Active Jobs Section (5 cols) */}
          <section aria-label="Active jobs" className="lg:col-span-5 flex flex-col gap-gutter-md">
            <h2 className="font-headline text-headline-sm text-deep-slate">Active Jobs</h2>

            {activeJobs.length === 0 ? (
              <div className="bg-card-bg border border-card-border rounded-md p-gutter-lg text-center flex flex-col items-center gap-gutter-xs">
                <span
                  className="material-symbols-outlined text-headline-md text-neutral-subtle"
                  aria-hidden="true"
                >
                  event_available
                </span>
                <p className="font-title text-title-md text-deep-slate">No active jobs yet</p>
                <p className="font-body text-body-sm text-neutral-text">
                  Accepted bookings will appear here with direct navigation and call actions.
                </p>
              </div>
            ) : (
              activeJobs.map((job) => {
                const employerName = job.employerId?.name || 'Employer';
                const employerPhone = job.employerId?.phone || '';
                const mapsHref = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                  job.workAddress || ''
                )}`;

                return (
                  <article
                    key={job._id}
                    className="bg-card-bg border border-card-border rounded-md p-gutter-lg flex flex-col gap-gutter-md"
                  >
                    <div className="flex items-center justify-between gap-gutter-sm">
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-green-tint border border-emerald-green-border text-light-tertiary font-label text-label-sm">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-green" aria-hidden="true" />
                        Confirmed · {formatBookingDate(job.startDate)}
                      </span>
                      <span className="font-headline text-title-md text-deep-slate tabular-nums">
                        ₹{Number(job.totalAmount).toLocaleString('en-IN')}
                      </span>
                    </div>

                    <div className="flex flex-col gap-1">
                      <h3 className="font-title text-title-lg text-deep-slate">
                        {employerName} · {job.skill} ({job.durationDays}{' '}
                        {job.durationDays === 1 ? 'Day' : 'Days'})
                      </h3>
                      <p className="font-body text-body-md text-neutral-text">{job.workAddress}</p>
                      <p className="font-body text-body-sm text-neutral-subtle tabular-nums">
                        Arrival: {job.arrivalTime || '09:00'} · Razorpay Paid
                      </p>
                    </div>

                    <div className="grid grid-cols-2 gap-gutter-sm pt-gutter-sm border-t border-card-border">
                      <a
                        href={mapsHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="py-2.5 px-gutter-md rounded bg-deep-slate text-light-on-secondary hover:bg-deep-slate-muted font-label text-label-lg inline-flex items-center justify-center gap-gutter-xs transition-colors duration-state-change"
                      >
                        <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                          directions
                        </span>
                        <span>Navigate</span>
                      </a>
                      {employerPhone ? (
                        <a
                          href={`tel:${employerPhone}`}
                          className="py-2.5 px-gutter-md rounded bg-card-bg border border-card-border text-deep-slate hover:bg-light-surface-container font-label text-label-lg inline-flex items-center justify-center gap-gutter-xs transition-colors duration-state-change"
                        >
                          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                            call
                          </span>
                          <span>Call</span>
                        </a>
                      ) : (
                        <span className="py-2.5 px-gutter-md rounded bg-light-surface-container border border-card-border text-neutral-subtle font-label text-label-lg inline-flex items-center justify-center gap-gutter-xs">
                          No Phone
                        </span>
                      )}
                    </div>
                  </article>
                );
              })
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
