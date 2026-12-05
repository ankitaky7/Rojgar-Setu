import { useEffect, useMemo } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Circle, MapContainer, Marker, Popup, TileLayer, useMap } from 'react-leaflet';
import { geoJsonToLatLng, getInitials } from '../utils/geo';

function createEmployerPinIcon() {
  return L.divIcon({
    className: 'rojgar-employer-pin',
    html: `
      <div style="position:relative;width:32px;height:32px;display:flex;align-items:center;justify-content:center;">
        <span style="position:absolute;width:32px;height:32px;border-radius:9999px;background:rgba(37,99,235,0.2);"></span>
        <span style="position:relative;width:16px;height:16px;border-radius:9999px;background:#2563EB;border:3px solid #FFFFFF;box-shadow:0 2px 6px rgba(15,23,42,0.35);"></span>
      </div>
    `,
    iconSize: [32, 32],
    iconAnchor: [16, 16],
  });
}

function createWorkerPriceIcon(dailyRate, isSelected) {
  const safeRate = Math.max(0, Math.round(Number(dailyRate) || 500));
  const bg = isSelected ? '#2563EB' : '#0F172A';
  const dotBg = isSelected ? '#ECFDF5' : '#16A34A';

  return L.divIcon({
    className: 'rojgar-worker-pin',
    html: `
      <div style="display:inline-flex;align-items:center;gap:4px;padding:4px 10px;border-radius:9999px;background:${bg};color:#FFFFFF;border:2px solid #FFFFFF;box-shadow:0 4px 10px rgba(15,23,42,0.28);font-family:'Instrument Sans',sans-serif;font-size:12px;font-weight:600;white-space:nowrap;transform:translate(-50%,-50%);">
        <span style="width:7px;height:7px;border-radius:9999px;background:${dotBg};display:inline-block;flex-shrink:0;"></span>
        <span>&#8377;${safeRate}</span>
      </div>
    `,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}

function MapController({ centerLat, centerLng, focusCoords, viewMode }) {
  const map = useMap();

  useEffect(() => {
    map.setView([centerLat, centerLng], map.getZoom(), { animate: true });
  }, [centerLat, centerLng, map]);

  useEffect(() => {
    if (focusCoords) {
      map.panTo([focusCoords[0], focusCoords[1]], { animate: true });
    }
  }, [focusCoords, map]);

  useEffect(() => {
    const timer = setTimeout(() => {
      map.invalidateSize();
    }, 60);
    return () => clearTimeout(timer);
  }, [viewMode, map]);

  return null;
}

export default function RadarMap({
  coords,
  locationLabel,
  radiusKm,
  workers,
  selectedWorker,
  focusTrigger,
  viewMode,
  onSelectWorker,
  onClearSelectedWorker,
  onHireWorker,
}) {
  const employerIcon = useMemo(() => createEmployerPinIcon(), []);

  const focusCoords = useMemo(() => {
    if (!focusTrigger || !selectedWorker) return null;
    return geoJsonToLatLng(selectedWorker.location?.coordinates);
  }, [focusTrigger, selectedWorker]);

  if (!coords) {
    return (
      <div className="bg-card-bg border border-card-border rounded-lg min-h-[560px] flex items-center justify-center p-gutter-lg">
        <span className="font-label text-label-lg text-neutral-text">Initializing GPS Radar...</span>
      </div>
    );
  }

  return (
    <section
      aria-label="Live GPS radar map"
      className="bg-card-bg border border-card-border rounded-lg overflow-hidden relative min-h-[560px] h-[560px] lg:h-[620px]"
    >
      <MapContainer
        center={[coords.lat, coords.lng]}
        zoom={13}
        scrollWheelZoom
        className="w-full h-full z-0"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        <MapController
          centerLat={coords.lat}
          centerLng={coords.lng}
          focusCoords={focusCoords}
          viewMode={viewMode}
        />

        {/* Translucent Cobalt Blue Discovery Radius */}
        <Circle
          center={[coords.lat, coords.lng]}
          radius={radiusKm * 1000}
          pathOptions={{
            color: '#2563EB',
            fillColor: '#2563EB',
            fillOpacity: 0.1,
            weight: 2,
            dashArray: '6 4',
          }}
        />

        {/* Employer Pin */}
        <Marker position={[coords.lat, coords.lng]} icon={employerIcon}>
          <Popup>
            <div className="font-body text-body-sm text-deep-slate">
              <p className="font-title font-semibold">Your Job Location</p>
              <p className="text-neutral-text">{locationLabel}</p>
            </div>
          </Popup>
        </Marker>

        {/* Live Worker Markers (explicitly converting [lng, lat] -> [lat, lng]) */}
        {workers.map((worker) => {
          const position = geoJsonToLatLng(worker.location?.coordinates);
          if (!position) return null;

          const isSelected = selectedWorker?._id === worker._id;
          const icon = createWorkerPriceIcon(worker.dailyRate, isSelected);
          const primarySkill = worker.skills?.[0] || 'Helper';

          return (
            <Marker
              key={worker._id}
              position={position}
              icon={icon}
              eventHandlers={{
                click: () => onSelectWorker(worker),
              }}
            >
              <Popup>
                <div className="min-w-[190px] flex flex-col gap-2 font-body">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-title text-title-md text-deep-slate">{worker.name}</span>
                    <span className="font-headline text-label-lg text-deep-slate tabular-nums">
                      ₹{worker.dailyRate}/day
                    </span>
                  </div>
                  <p className="text-body-sm text-neutral-text m-0">
                    {primarySkill}
                    {typeof worker.distanceKm === 'number'
                      ? ` · ${worker.distanceKm.toFixed(1)} km away`
                      : ''}
                  </p>
                  <button
                    type="button"
                    onClick={() => onHireWorker(worker)}
                    className="w-full py-1.5 px-3 rounded bg-light-primary text-light-on-primary hover:bg-cobalt-blue-hover font-label text-label-md transition-colors"
                  >
                    Hire Now
                  </button>
                </div>
              </Popup>
            </Marker>
          );
        })}
      </MapContainer>

      {/* Top-Left Map Legend Pill */}
      <div className="absolute top-gutter-md left-12 z-[400] px-3 py-1.5 rounded-full bg-card-bg border border-card-border shadow-sm flex items-center gap-gutter-sm pointer-events-none">
        <span className="w-2.5 h-2.5 rounded-full bg-cobalt-blue shrink-0" aria-hidden="true" />
        <span className="font-label text-label-md text-deep-slate tabular-nums">
          {radiusKm} km Radar · {locationLabel}
        </span>
      </div>

      {/* Floating Selected Worker Preview Card */}
      {selectedWorker && (
        <div className="absolute bottom-gutter-md left-gutter-md right-gutter-md sm:left-auto sm:w-80 z-[400] bg-card-bg border border-card-border rounded-md p-gutter-md shadow-lg flex flex-col gap-gutter-sm">
          <div className="flex items-center gap-gutter-sm">
            <div
              className="w-11 h-11 rounded-full bg-cobalt-blue-tint border border-cobalt-blue-border flex items-center justify-center font-headline text-label-lg text-light-primary shrink-0"
              aria-hidden="true"
            >
              {getInitials(selectedWorker.name)}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-gutter-xs">
                <p className="font-title text-title-md text-deep-slate truncate">
                  {selectedWorker.name}
                </p>
                <button
                  type="button"
                  onClick={onClearSelectedWorker}
                  aria-label="Close worker preview"
                  className="text-neutral-subtle hover:text-deep-slate p-0.5 rounded"
                >
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    close
                  </span>
                </button>
              </div>
              <div className="flex items-center justify-between gap-gutter-xs">
                <p className="font-body text-body-sm text-neutral-text truncate">
                  {(selectedWorker.skills || ['Helper']).join(', ')}
                  {typeof selectedWorker.distanceKm === 'number'
                    ? ` · ${selectedWorker.distanceKm.toFixed(1)} km`
                    : ''}{' '}
                  · {Number(selectedWorker.rating ?? 4.8).toFixed(1)} ★
                </p>
                <span className="font-headline text-label-lg text-deep-slate tabular-nums shrink-0">
                  ₹{selectedWorker.dailyRate}/day
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onHireWorker(selectedWorker)}
            className="w-full py-2 px-gutter-md rounded bg-light-primary text-light-on-primary hover:bg-cobalt-blue-hover font-label text-label-lg transition-colors duration-state-change"
          >
            Hire Now
          </button>
        </div>
      )}
    </section>
  );
}
