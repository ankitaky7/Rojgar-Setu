import { getInitials } from '../utils/geo';

export default function WorkerCard({ worker, isSelected, onSelect, onHire }) {
  const skills = Array.isArray(worker.skills) && worker.skills.length > 0 ? worker.skills : ['Helper'];
  const distanceLabel =
    typeof worker.distanceKm === 'number' ? `${worker.distanceKm.toFixed(1)} km away` : 'Nearby';
  const ratingLabel = Number(worker.rating ?? 4.8).toFixed(1);

  return (
    <article
      className={`bg-card-bg rounded-md p-gutter-md flex flex-col gap-gutter-md transition-colors duration-state-change ${
        isSelected
          ? 'border-2 border-cobalt-blue'
          : 'border border-card-border hover:border-light-outline'
      }`}
    >
      <div className="flex items-start justify-between gap-gutter-md">
        <div className="flex items-center gap-gutter-sm min-w-0">
          <div className="relative shrink-0">
            <div
              className="w-12 h-12 rounded-full bg-cobalt-blue-tint border border-cobalt-blue-border flex items-center justify-center font-headline text-title-md text-light-primary"
              aria-hidden="true"
            >
              {getInitials(worker.name)}
            </div>
            <span
              className="absolute bottom-0 right-0 w-3.5 h-3.5 rounded-full bg-emerald-green ring-2 ring-card-bg animate-pulse"
              aria-label="Online now"
            />
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-gutter-xs flex-wrap">
              <h2 className="font-title text-title-md text-deep-slate truncate">{worker.name}</h2>
              <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-emerald-green-tint border border-emerald-green-border text-light-tertiary">
                <span
                  className="material-symbols-outlined text-body-sm"
                  style={{ fontVariationSettings: "'FILL' 1" }}
                  aria-hidden="true"
                >
                  verified
                </span>
                <span className="font-label text-label-sm">Verified</span>
              </span>
            </div>

            <div className="flex items-center gap-gutter-sm mt-0.5 flex-wrap">
              {skills.map((skill, index) => (
                <span
                  key={skill}
                  className={`px-2 py-0.5 rounded font-label text-label-sm ${
                    index === 0
                      ? 'bg-cobalt-blue-tint text-light-primary'
                      : 'bg-light-secondary-container text-deep-slate'
                  }`}
                >
                  {skill}
                </span>
              ))}
              <span className="font-body text-body-sm text-neutral-text tabular-nums">
                {distanceLabel}
              </span>
              <span className="inline-flex items-center gap-0.5 font-label text-label-sm text-deep-slate tabular-nums">
                <span
                  className="material-symbols-outlined text-warning-amber text-body-md"
                  style={{ fontVariationSettings: "'FILL' 1" }}
                  aria-hidden="true"
                >
                  star
                </span>
                {ratingLabel}
              </span>
            </div>
          </div>
        </div>

        <div className="text-right shrink-0">
          <p className="font-headline text-title-lg text-deep-slate tabular-nums">
            ₹{Number(worker.dailyRate || 500).toLocaleString('en-IN')}
            <span className="font-body text-body-sm text-neutral-subtle">/day</span>
          </p>
        </div>
      </div>

      <footer className="flex items-center gap-gutter-sm pt-gutter-sm border-t border-card-border">
        <button
          type="button"
          onClick={() => onSelect(worker)}
          className="flex-1 py-2 px-gutter-md rounded bg-card-bg border border-card-border text-deep-slate hover:bg-light-surface-container font-label text-label-lg transition-colors duration-state-change"
        >
          View Details
        </button>
        <button
          type="button"
          onClick={() => onHire(worker)}
          className="flex-1 py-2 px-gutter-md rounded bg-light-primary text-light-on-primary hover:bg-cobalt-blue-hover font-label text-label-lg transition-colors duration-state-change"
        >
          Hire Now
        </button>
      </footer>
    </article>
  );
}
