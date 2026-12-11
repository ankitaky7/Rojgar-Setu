import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import api from '../api/axios';
import BookingCheckoutModal from '../components/BookingCheckoutModal';
import { BrandLogo } from '../components/Navbar';
import RadarMap from '../components/RadarMap';
import WorkerCard from '../components/WorkerCard';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import useUserLocation from '../hooks/useUserLocation';
import { SEEDED_DEMO_LOCATION, getInitials, haversineKm } from '../utils/geo';

const SKILL_FILTERS = ['All', 'Plumber', 'Mason', 'Electrician', 'Carpenter', 'Helper'];
const VIEW_MODES = [
  { id: 'split', label: 'Split' },
  { id: 'list', label: 'List' },
  { id: 'map', label: 'Map' },
];

export default function EmployerDashboard() {
  const { user, logout } = useAuth();
  const { socket, isConnected } = useSocket();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const {
    coords,
    label: locationLabel,
    loading: locationLoading,
    error: locationBannerError,
    setManualLocation,
    requestBrowserLocation,
    resetToDemoPreset,
  } = useUserLocation();

  const initialSkillParam = searchParams.get('skill');
  const initialSkill =
    SKILL_FILTERS.find((s) => s.toLowerCase() === (initialSkillParam || '').toLowerCase()) || 'All';

  const [selectedSkill, setSelectedSkill] = useState(initialSkill);
  const [radius, setRadius] = useState(5);
  const [debouncedRadius, setDebouncedRadius] = useState(5);
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState('split');

  const [workers, setWorkers] = useState([]);
  const [loadingWorkers, setLoadingWorkers] = useState(false);
  const [fetchError, setFetchError] = useState('');

  const [selectedWorkerId, setSelectedWorkerId] = useState(null);
  const [focusTrigger, setFocusTrigger] = useState(0);
  const [selectedWorkerForHire, setSelectedWorkerForHire] = useState(null);

  const [myBookings, setMyBookings] = useState([]);
  const [loadingBookings, setLoadingBookings] = useState(false);
  const [bookingsDrawerOpen, setBookingsDrawerOpen] = useState(false);
  const [bookingToast, setBookingToast] = useState(null);

  const [locationPopoverOpen, setLocationPopoverOpen] = useState(false);
  const [manualLat, setManualLat] = useState('');
  const [manualLng, setManualLng] = useState('');
  const [manualError, setManualError] = useState('');
  const popoverRef = useRef(null);

  // Sync URL ?skill= into local selectedSkill if URL changes externally
  useEffect(() => {
    const paramSkill = searchParams.get('skill');
    const matched =
      SKILL_FILTERS.find((s) => s.toLowerCase() === (paramSkill || '').toLowerCase()) || 'All';
    setSelectedSkill(matched);
  }, [searchParams]);

  // Debounce slider changes before hitting /api/workers/nearby
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedRadius(radius);
    }, 250);
    return () => clearTimeout(timer);
  }, [radius]);

  // Seed manual inputs when popover opens
  useEffect(() => {
    if (locationPopoverOpen && coords) {
      setManualLat(String(coords.lat));
      setManualLng(String(coords.lng));
      setManualError('');
    }
  }, [locationPopoverOpen, coords]);

  // Close popover on outside click
  useEffect(() => {
    if (!locationPopoverOpen) return undefined;
    function handleOutsideClick(event) {
      if (popoverRef.current && !popoverRef.current.contains(event.target)) {
        setLocationPopoverOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [locationPopoverOpen]);

  const fetchNearbyWorkers = useCallback(async () => {
    if (!coords) return;

    setLoadingWorkers(true);
    setFetchError('');

    try {
      const params = {
        lat: coords.lat,
        lng: coords.lng,
        radius: debouncedRadius,
      };
      if (selectedSkill !== 'All') {
        params.skill = selectedSkill;
      }

      const { data } = await api.get('/workers/nearby', { params });
      const fetched = Array.isArray(data.workers) ? data.workers : [];
      setWorkers(fetched);

      setSelectedWorkerId((prevId) => {
        if (prevId && fetched.some((w) => w._id === prevId)) {
          return prevId;
        }
        return fetched[0]?._id || null;
      });
    } catch (err) {
      setFetchError(err.response?.data?.message || 'Unable to load nearby workers right now.');
    } finally {
      setLoadingWorkers(false);
    }
  }, [coords, debouncedRadius, selectedSkill]);

  useEffect(() => {
    fetchNearbyWorkers();
  }, [fetchNearbyWorkers]);

  // Live Socket.io worker movement and removal reconciliation
  useEffect(() => {
    if (!socket || !coords) return undefined;

    function handleWorkerMoved(payload) {
      if (!payload || !payload.workerId) return;

      const lat = Number(payload.lat);
      const lng = Number(payload.lng);
      if (!Number.isFinite(lat) || !Number.isFinite(lng) || (lat === 0 && lng === 0)) {
        return;
      }

      const distanceKm = haversineKm(coords.lat, coords.lng, lat, lng);
      const workerSkills = Array.isArray(payload.skills) ? payload.skills : [];
      const withinRadius = distanceKm <= debouncedRadius;
      const matchesSkill = selectedSkill === 'All' || workerSkills.includes(selectedSkill);

      if (!payload.isAvailable || !withinRadius || !matchesSkill) {
        setWorkers((prev) => prev.filter((w) => w._id !== payload.workerId));
        setSelectedWorkerId((prev) => (prev === payload.workerId ? null : prev));
        return;
      }

      const normalizedWorker = {
        _id: payload.workerId,
        name: payload.name,
        skills: workerSkills,
        dailyRate: payload.dailyRate,
        rating: payload.rating ?? 4.8,
        isAvailable: true,
        location: {
          type: 'Point',
          coordinates: [lng, lat],
        },
        distanceKm,
      };

      setWorkers((prev) => {
        const idx = prev.findIndex((w) => w._id === payload.workerId);
        const next =
          idx >= 0
            ? prev.map((w, i) => (i === idx ? { ...w, ...normalizedWorker } : w))
            : [...prev, normalizedWorker];
        return [...next].sort((a, b) => (a.distanceKm ?? 0) - (b.distanceKm ?? 0));
      });
    }

    function handleWorkerRemoved(payload) {
      const removedId = payload?.workerId;
      if (!removedId) return;
      setWorkers((prev) => prev.filter((w) => w._id !== removedId));
      setSelectedWorkerId((prev) => (prev === removedId ? null : prev));
    }

    socket.on('map:workerMoved', handleWorkerMoved);
    socket.on('map:workerRemoved', handleWorkerRemoved);

    return () => {
      socket.off('map:workerMoved', handleWorkerMoved);
      socket.off('map:workerRemoved', handleWorkerRemoved);
    };
  }, [socket, coords, debouncedRadius, selectedSkill]);

  const fetchMyBookings = useCallback(async () => {
    setLoadingBookings(true);
    try {
      const { data } = await api.get('/bookings/my');
      setMyBookings(Array.isArray(data.bookings) ? data.bookings : []);
    } catch (_err) {
      // Non-blocking on initial discovery load
    } finally {
      setLoadingBookings(false);
    }
  }, []);

  useEffect(() => {
    fetchMyBookings();
  }, [fetchMyBookings]);

  // Live booking status updates from worker accept/decline
  useEffect(() => {
    if (!socket) return undefined;

    function handleBookingUpdated(payload) {
      const updated = payload?.booking;
      if (!updated || !updated._id) return;

      setMyBookings((prev) => {
        const exists = prev.some((b) => b._id === updated._id);
        return exists
          ? prev.map((b) => (b._id === updated._id ? updated : b))
          : [updated, ...prev];
      });

      const workerName = updated.workerId?.name || 'Worker';
      setBookingToast({
        id: updated._id,
        status: updated.status,
        message: `${workerName} ${updated.status === 'accepted' ? 'accepted' : 'declined'} your ${updated.skill} booking.`,
      });
    }

    socket.on('booking:updated', handleBookingUpdated);
    return () => {
      socket.off('booking:updated', handleBookingUpdated);
    };
  }, [socket]);

  const filteredWorkers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return workers;
    return workers.filter((w) => {
      const nameMatch = (w.name || '').toLowerCase().includes(q);
      const skillMatch = (w.skills || []).some((s) => s.toLowerCase().includes(q));
      return nameMatch || skillMatch;
    });
  }, [workers, searchQuery]);

  const selectedWorker = useMemo(
    () => filteredWorkers.find((w) => w._id === selectedWorkerId) || null,
    [filteredWorkers, selectedWorkerId]
  );

  function handleSelectSkill(skill) {
    setSelectedSkill(skill);
    const nextParams = new URLSearchParams(searchParams);
    if (skill === 'All') {
      nextParams.delete('skill');
    } else {
      nextParams.set('skill', skill);
    }
    setSearchParams(nextParams, { replace: true });
  }

  function handleSelectWorkerFromCard(worker) {
    setSelectedWorkerId(worker._id);
    setFocusTrigger((n) => n + 1);
  }

  function handleApplyManualLocation(event) {
    event.preventDefault();
    const res = setManualLocation(manualLat, manualLng);
    if (!res.ok) {
      setManualError(res.error);
      return;
    }
    setLocationPopoverOpen(false);
  }

  function handleUseDemoPreset() {
    resetToDemoPreset();
    setLocationPopoverOpen(false);
  }

  function handleUseBrowserGps() {
    requestBrowserLocation();
    setLocationPopoverOpen(false);
  }

  function handleLogout() {
    logout();
    navigate('/', { replace: true });
  }

  const listHeading =
    selectedSkill === 'All'
      ? `${filteredWorkers.length} Workers Nearby`
      : `${filteredWorkers.length} ${selectedSkill}${filteredWorkers.length === 1 ? '' : 's'} Nearby`;

  return (
    <div className="min-h-screen flex flex-col bg-canvas-bg text-light-on-surface font-body antialiased">
      {/* Top Application Bar */}
      <header className="bg-card-bg border-b border-card-border sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-gutter-md sm:px-page-margin h-16 flex items-center justify-between gap-gutter-md">
          <div className="flex items-center gap-gutter-md min-w-0">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt-blue rounded"
            >
              <BrandLogo size="sm" />
            </button>

            {/* Detected GPS Location Pill + Change Popover */}
            <div className="relative" ref={popoverRef}>
              <button
                type="button"
                onClick={() => setLocationPopoverOpen((open) => !open)}
                className="inline-flex items-center gap-gutter-xs px-3 py-1.5 rounded-full bg-canvas-bg border border-card-border text-deep-slate hover:bg-light-surface-container transition-colors duration-state-change shrink-0"
              >
                <span
                  className="material-symbols-outlined text-body-lg text-cobalt-blue"
                  aria-hidden="true"
                >
                  location_on
                </span>
                <span className="font-label text-label-md truncate max-w-[180px] sm:max-w-[260px]">
                  {locationLoading ? 'Detecting GPS...' : `${locationLabel} · Change`}
                </span>
              </button>

              {locationPopoverOpen && (
                <div className="absolute left-0 mt-2 w-80 bg-card-bg border border-card-border rounded-md shadow-lg p-gutter-md z-40 flex flex-col gap-gutter-sm">
                  <div className="flex items-center justify-between">
                    <h2 className="font-title text-title-md text-deep-slate">Change Job Location</h2>
                    <button
                      type="button"
                      onClick={() => setLocationPopoverOpen(false)}
                      aria-label="Close location picker"
                      className="text-neutral-subtle hover:text-deep-slate"
                    >
                      <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                        close
                      </span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={handleUseDemoPreset}
                    className="w-full text-left px-3 py-2 rounded bg-cobalt-blue-tint border border-cobalt-blue-border text-light-primary hover:bg-cobalt-blue hover:text-light-on-primary font-label text-label-md transition-colors duration-state-change"
                  >
                    Sector 5, Kolkata (Seeded Demo: {SEEDED_DEMO_LOCATION.lat},{' '}
                    {SEEDED_DEMO_LOCATION.lng})
                  </button>

                  <button
                    type="button"
                    onClick={handleUseBrowserGps}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded bg-card-bg border border-card-border text-deep-slate hover:bg-light-surface-container font-label text-label-md transition-colors duration-state-change"
                  >
                    <span className="material-symbols-outlined text-title-md text-cobalt-blue" aria-hidden="true">
                      my_location
                    </span>
                    Use My Browser GPS
                  </button>

                  <form
                    onSubmit={handleApplyManualLocation}
                    className="pt-gutter-xs border-t border-card-border flex flex-col gap-gutter-xs"
                  >
                    <span className="font-label text-label-sm text-neutral-text">
                      Or enter custom coordinates
                    </span>
                    <div className="grid grid-cols-2 gap-gutter-xs">
                      <input
                        type="number"
                        step="any"
                        value={manualLat}
                        onChange={(e) => setManualLat(e.target.value)}
                        placeholder="Latitude"
                        className="rounded border border-card-border bg-card-bg px-2.5 py-1.5 text-body-sm text-deep-slate tabular-nums focus:border-cobalt-blue focus:outline-none"
                      />
                      <input
                        type="number"
                        step="any"
                        value={manualLng}
                        onChange={(e) => setManualLng(e.target.value)}
                        placeholder="Longitude"
                        className="rounded border border-card-border bg-card-bg px-2.5 py-1.5 text-body-sm text-deep-slate tabular-nums focus:border-cobalt-blue focus:outline-none"
                      />
                    </div>
                    {manualError && (
                      <p className="font-body text-body-sm text-light-error">{manualError}</p>
                    )}
                    <button
                      type="submit"
                      className="w-full py-1.5 rounded bg-deep-slate text-light-on-secondary hover:bg-deep-slate-muted font-label text-label-md transition-colors duration-state-change"
                    >
                      Apply Coordinates
                    </button>
                  </form>
                </div>
              )}
            </div>
          </div>

          {/* Search, Socket Badge & Logout */}
          <div className="flex items-center gap-gutter-sm sm:gap-gutter-md flex-1 justify-end max-w-lg">
            <label className="relative hidden md:flex items-center flex-1">
              <span
                className="material-symbols-outlined absolute left-3 text-neutral-subtle text-title-md pointer-events-none"
                aria-hidden="true"
              >
                search
              </span>
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search worker name or trade..."
                className="w-full rounded-full border border-card-border bg-canvas-bg pl-9 pr-4 py-1.5 text-body-md text-deep-slate placeholder:text-neutral-subtle focus:border-cobalt-blue focus:outline-none focus:ring-1 focus:ring-cobalt-blue"
              />
            </label>

            <span
              title={isConnected ? 'Live Radar Socket Connected' : 'Connecting socket...'}
              className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-light-surface-container border border-card-border font-label text-label-sm text-deep-slate shrink-0"
            >
              <span
                className={`w-2 h-2 rounded-full ${isConnected ? 'bg-emerald-green' : 'bg-warning-amber'}`}
                aria-hidden="true"
              />
              {isConnected ? 'Live' : 'Syncing'}
            </span>

            <button
              type="button"
              onClick={() => {
                setBookingsDrawerOpen(true);
                fetchMyBookings();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-cobalt-blue-tint border border-cobalt-blue-border text-light-primary hover:bg-cobalt-blue hover:text-light-on-primary font-label text-label-md transition-colors duration-state-change shrink-0"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                receipt_long
              </span>
              <span className="hidden sm:inline">My Bookings</span>
              {myBookings.length > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-light-primary text-light-on-primary text-label-sm tabular-nums leading-none">
                  {myBookings.length}
                </span>
              )}
            </button>

            <div
              className="w-9 h-9 rounded-full bg-deep-slate text-light-on-secondary flex items-center justify-center font-headline text-label-md shrink-0"
              title={user?.name}
            >
              {getInitials(user?.name)}
            </div>

            <button
              type="button"
              onClick={handleLogout}
              className="px-3 py-1.5 rounded bg-card-bg border border-card-border text-deep-slate hover:bg-light-surface-container font-label text-label-md transition-colors duration-state-change shrink-0"
            >
              Logout
            </button>
          </div>
        </div>
      </header>

      {/* Filter Toolbar */}
      <section aria-label="Worker filters" className="bg-card-bg border-b border-card-border">
        <div className="max-w-7xl mx-auto px-gutter-md sm:px-page-margin py-3 flex flex-wrap items-center justify-between gap-gutter-md">
          {/* Trade Chips */}
          <div className="flex flex-wrap items-center gap-gutter-xs" role="group" aria-label="Trade filter">
            {SKILL_FILTERS.map((skill) => {
              const active = selectedSkill === skill;
              return (
                <button
                  key={skill}
                  type="button"
                  aria-pressed={active}
                  onClick={() => handleSelectSkill(skill)}
                  className={`px-3.5 py-1.5 rounded-full border font-label text-label-md transition-colors duration-state-change ${
                    active
                      ? 'bg-light-primary text-light-on-primary border-light-primary'
                      : 'bg-card-bg border-card-border text-neutral-text hover:border-deep-slate'
                  }`}
                >
                  {skill}
                </button>
              );
            })}
          </div>

          {/* Radius Slider & View Toggle */}
          <div className="flex flex-wrap items-center gap-gutter-lg">
            <div className="flex items-center gap-gutter-sm">
              <label
                htmlFor="radius-slider"
                className="font-label text-label-md text-deep-slate tabular-nums"
              >
                Radius: <span>{radius}</span> km
              </label>
              <input
                id="radius-slider"
                type="range"
                min="3"
                max="10"
                step="1"
                value={radius}
                onChange={(e) => setRadius(Number(e.target.value))}
                className="w-28 accent-cobalt-blue cursor-pointer"
              />
            </div>

            <div
              role="group"
              aria-label="Workspace view"
              className="inline-flex rounded bg-light-surface-container p-0.5 border border-card-border"
            >
              {VIEW_MODES.map((mode) => {
                const active = viewMode === mode.id;
                return (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => setViewMode(mode.id)}
                    className={`px-3 py-1 rounded-sm font-label text-label-md transition-colors duration-state-change ${
                      active
                        ? 'bg-card-bg border border-card-border text-deep-slate'
                        : 'text-neutral-text hover:text-deep-slate'
                    }`}
                  >
                    {mode.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Optional Non-Blocking Location & Booking Status Notices */}
      {(locationBannerError || bookingToast) && (
        <div className="max-w-7xl w-full mx-auto px-gutter-md sm:px-page-margin pt-gutter-md flex flex-col gap-gutter-xs">
          {bookingToast && (
            <div
              role="status"
              className={`rounded border px-3 py-2 flex items-center justify-between gap-gutter-sm text-body-sm ${
                bookingToast.status === 'accepted'
                  ? 'bg-emerald-green-tint border-emerald-green-border text-light-tertiary'
                  : 'bg-light-secondary-container border-card-border text-deep-slate'
              }`}
            >
              <span className="font-label text-label-md">{bookingToast.message}</span>
              <div className="flex items-center gap-gutter-sm shrink-0">
                <button
                  type="button"
                  onClick={() => setBookingsDrawerOpen(true)}
                  className="font-label text-label-md underline"
                >
                  View Bookings
                </button>
                <button
                  type="button"
                  onClick={() => setBookingToast(null)}
                  aria-label="Dismiss notification"
                  className="text-neutral-subtle hover:text-deep-slate"
                >
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    close
                  </span>
                </button>
              </div>
            </div>
          )}

          {locationBannerError && (
            <div className="rounded bg-warning-tint border border-warning-amber/30 px-3 py-2 flex items-center justify-between gap-gutter-sm text-body-sm text-deep-slate">
              <span>{locationBannerError}</span>
              <button
                type="button"
                onClick={handleUseBrowserGps}
                className="font-label text-label-md text-cobalt-blue hover:underline shrink-0"
              >
                Retry GPS
              </button>
            </div>
          )}
        </div>
      )}

      {/* 40/60 Split Workspace */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-gutter-md sm:px-page-margin py-gutter-lg grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
        {/* Left List Column */}
        {viewMode !== 'map' && (
          <section
            aria-label="Nearby workers list"
            className={`${
              viewMode === 'list' ? 'lg:col-span-12' : 'lg:col-span-5'
            } flex flex-col gap-gutter-md`}
          >
            <div className="flex items-center justify-between">
              <h1 className="font-title text-title-md text-deep-slate">{listHeading}</h1>
              <span className="font-body text-body-sm text-light-tertiary">
                {loadingWorkers ? 'Scanning...' : 'Live GPS'}
              </span>
            </div>

            {fetchError && (
              <div className="rounded bg-light-error-container border border-light-error/30 p-3 text-body-md text-light-on-error-container">
                {fetchError}
              </div>
            )}

            {loadingWorkers && filteredWorkers.length === 0 ? (
              <div className="bg-card-bg border border-card-border rounded-md p-gutter-lg text-center font-body text-body-md text-neutral-text">
                Scanning within {debouncedRadius} km...
              </div>
            ) : filteredWorkers.length === 0 ? (
              <div className="bg-card-bg border border-card-border rounded-md p-gutter-lg flex flex-col items-center text-center gap-gutter-sm">
                <span
                  className="material-symbols-outlined text-headline-lg text-neutral-subtle"
                  aria-hidden="true"
                >
                  location_searching
                </span>
                <p className="font-title text-title-md text-deep-slate">
                  No online workers found within {debouncedRadius} km
                </p>
                <p className="font-body text-body-md text-neutral-text">
                  Try widening your discovery radius, clearing the trade filter, or switching to the
                  Sector 5, Kolkata seeded demo area.
                </p>
                <div className="flex flex-wrap gap-gutter-sm pt-gutter-xs">
                  {radius < 10 && (
                    <button
                      type="button"
                      onClick={() => setRadius(10)}
                      className="px-gutter-md py-2 rounded bg-light-primary text-light-on-primary hover:bg-cobalt-blue-hover font-label text-label-md"
                    >
                      Expand to 10 km
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleUseDemoPreset}
                    className="px-gutter-md py-2 rounded bg-card-bg border border-card-border text-deep-slate hover:bg-light-surface-container font-label text-label-md"
                  >
                    Use Sector 5 Demo Location
                  </button>
                </div>
              </div>
            ) : (
              <div
                className={`flex flex-col gap-gutter-md ${
                  viewMode === 'split' ? 'lg:max-h-[620px] lg:overflow-y-auto lg:pr-1' : ''
                }`}
              >
                {filteredWorkers.map((worker) => (
                  <WorkerCard
                    key={worker._id}
                    worker={worker}
                    isSelected={selectedWorker?._id === worker._id}
                    onSelect={handleSelectWorkerFromCard}
                    onHire={setSelectedWorkerForHire}
                  />
                ))}
              </div>
            )}
          </section>
        )}

        {/* Right Map Column */}
        {viewMode !== 'list' && (
          <div className={viewMode === 'map' ? 'lg:col-span-12' : 'lg:col-span-7'}>
            <RadarMap
              coords={coords}
              locationLabel={locationLabel}
              radiusKm={radius}
              workers={filteredWorkers}
              selectedWorker={selectedWorker}
              focusTrigger={focusTrigger}
              viewMode={viewMode}
              onSelectWorker={(worker) => setSelectedWorkerId(worker._id)}
              onClearSelectedWorker={() => setSelectedWorkerId(null)}
              onHireWorker={setSelectedWorkerForHire}
            />
          </div>
        )}
      </main>

      {/* Razorpay Booking Checkout Modal */}
      {selectedWorkerForHire && (
        <BookingCheckoutModal
          worker={selectedWorkerForHire}
          defaultAddress={locationLabel.includes('Demo') ? 'Sector 5, Salt Lake, Kolkata' : ''}
          onClose={() => setSelectedWorkerForHire(null)}
          onBookingConfirmed={(confirmed) => {
            if (!confirmed) return;
            setMyBookings((prev) => [confirmed, ...prev.filter((b) => b._id !== confirmed._id)]);
          }}
        />
      )}

      {/* My Bookings Slide-Over Drawer */}
      {bookingsDrawerOpen && (
        <div
          className="fixed inset-0 z-50 bg-deep-slate/50 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-labelledby="my-bookings-title"
        >
          <div className="w-full max-w-md bg-card-bg border-l border-card-border h-full flex flex-col shadow-2xl">
            <div className="px-gutter-lg py-4 border-b border-card-border flex items-center justify-between">
              <div>
                <h2 id="my-bookings-title" className="font-headline text-title-lg text-deep-slate">
                  My Bookings
                </h2>
                <p className="font-body text-body-sm text-neutral-subtle">
                  Live status updates as workers respond
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBookingsDrawerOpen(false)}
                aria-label="Close bookings drawer"
                className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-canvas-bg border border-card-border text-neutral-text hover:text-deep-slate"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  close
                </span>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-gutter-lg flex flex-col gap-gutter-md">
              {loadingBookings && myBookings.length === 0 ? (
                <p className="font-body text-body-md text-neutral-text text-center py-gutter-lg">
                  Loading bookings...
                </p>
              ) : myBookings.length === 0 ? (
                <div className="text-center py-gutter-xl flex flex-col items-center gap-gutter-xs">
                  <span
                    className="material-symbols-outlined text-headline-md text-neutral-subtle"
                    aria-hidden="true"
                  >
                    receipt_long
                  </span>
                  <p className="font-title text-title-md text-deep-slate">No bookings yet</p>
                  <p className="font-body text-body-sm text-neutral-text">
                    Select any available worker and click Hire Now to book for 1–3 days.
                  </p>
                </div>
              ) : (
                myBookings.map((booking) => {
                  const statusStyles = {
                    accepted:
                      'bg-emerald-green-tint border-emerald-green-border text-light-tertiary',
                    requested: 'bg-cobalt-blue-tint border-cobalt-blue-border text-light-primary',
                    declined:
                      'bg-light-error-container border-light-error/30 text-light-on-error-container',
                    pending_payment: 'bg-warning-tint border-warning-amber/30 text-warning-amber',
                    completed:
                      'bg-emerald-green-tint border-emerald-green-border text-light-tertiary',
                  };
                  const badgeClass =
                    statusStyles[booking.status] ||
                    'bg-light-secondary-container border-card-border text-deep-slate';
                  const statusLabel =
                    booking.status === 'pending_payment'
                      ? 'Pending Payment'
                      : booking.status.charAt(0).toUpperCase() + booking.status.slice(1);

                  return (
                    <article
                      key={booking._id}
                      className="bg-canvas-bg border border-card-border rounded-md p-gutter-md flex flex-col gap-gutter-xs"
                    >
                      <div className="flex items-center justify-between gap-gutter-sm">
                        <h3 className="font-title text-title-md text-deep-slate">
                          {booking.workerId?.name || 'Worker'}
                        </h3>
                        <span
                          className={`px-2.5 py-0.5 rounded-full border font-label text-label-sm ${badgeClass}`}
                        >
                          {statusLabel}
                        </span>
                      </div>

                      <div className="flex items-center justify-between text-body-sm text-neutral-text">
                        <span>
                          {booking.skill} · {booking.durationDays}{' '}
                          {booking.durationDays === 1 ? 'Day' : 'Days'}
                        </span>
                        <span className="font-headline text-title-md text-deep-slate tabular-nums">
                          ₹{Number(booking.totalAmount).toLocaleString('en-IN')}
                        </span>
                      </div>

                      <p className="font-body text-body-sm text-neutral-text">
                        {booking.workAddress}
                      </p>

                      {booking.status === 'accepted' && booking.workerId?.phone && (
                        <div className="pt-gutter-xs border-t border-card-border flex items-center justify-between">
                          <span className="font-body text-body-sm text-light-tertiary">
                            Worker Contact
                          </span>
                          <a
                            href={`tel:${booking.workerId.phone}`}
                            className="inline-flex items-center gap-1 font-label text-label-md text-cobalt-blue hover:underline tabular-nums"
                          >
                            <span className="material-symbols-outlined text-body-lg" aria-hidden="true">
                              call
                            </span>
                            {booking.workerId.phone}
                          </a>
                        </div>
                      )}
                    </article>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
