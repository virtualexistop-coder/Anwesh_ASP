import { MAP_LIST } from '../game/maps';
import type { MapId } from '../game/types';

interface MapSelectorProps {
  selectedMapId: MapId;
  onSelectMap?: (mapId: MapId) => void;
  disabled?: boolean;
  compact?: boolean;
}

function MapThumbnail({ mapId }: { mapId: MapId }) {
  if (mapId === 'beach') {
    return (
      <svg viewBox="0 0 64 42" className="h-10 w-16 shrink-0 rounded-lg border border-white/15" aria-hidden="true">
        <rect width="64" height="42" fill="#075c96" />
        <rect x="8" y="6" width="48" height="30" rx="6" fill="#eed690" />
        <rect x="14" y="11" width="36" height="20" rx="4" fill="#74c657" />
        <circle cx="22" cy="20" r="4.5" fill="#94a3b8" stroke="#182433" strokeWidth="1.2" />
        <circle cx="42" cy="18" r="5" fill="#22c55e" stroke="#14532d" strokeWidth="1.2" />
        <circle cx="34" cy="26" r="4" fill="#4ade80" stroke="#15803d" strokeWidth="1.2" />
      </svg>
    );
  }
  if (mapId === 'glacier') {
    return (
      <svg viewBox="0 0 64 42" className="h-10 w-16 shrink-0 rounded-lg border border-white/15" aria-hidden="true">
        <rect width="64" height="42" fill="#07355c" />
        <rect x="8" y="6" width="48" height="30" rx="6" fill="#93c5fd" />
        <rect x="14" y="11" width="36" height="20" rx="4" fill="#f0f9ff" />
        <polygon points="22,14 27,20 22,25 17,20" fill="#7dd3fc" stroke="#0f172a" strokeWidth="1.2" />
        <polygon points="43,12 49,24 37,24" fill="#38bdf8" stroke="#0f172a" strokeWidth="1.2" />
        <circle cx="32" cy="26" r="4" fill="#bae6fd" stroke="#0ea5e9" strokeWidth="1.2" />
      </svg>
    );
  }
  if (mapId === 'volcanic') {
    return (
      <svg viewBox="0 0 64 42" className="h-10 w-16 shrink-0 rounded-lg border border-white/15" aria-hidden="true">
        <rect width="64" height="42" fill="#691207" />
        <rect x="8" y="6" width="48" height="30" rx="6" fill="#44403c" />
        <rect x="14" y="11" width="36" height="20" rx="4" fill="#78716c" />
        <circle cx="22" cy="20" r="4.8" fill="#292524" stroke="#0c0a09" strokeWidth="1.2" />
        <path d="M20 18 L24 22" stroke="#f97316" strokeWidth="1.4" strokeLinecap="round" />
        <circle cx="42" cy="17" r="5" fill="#ea580c" stroke="#1c1917" strokeWidth="1.2" />
        <circle cx="33" cy="26" r="4" fill="#7f1d1d" stroke="#292524" strokeWidth="1.2" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 64 42" className="h-10 w-16 shrink-0 rounded-lg border border-white/15" aria-hidden="true">
      <rect width="64" height="42" fill="#044232" />
      <rect x="8" y="6" width="48" height="30" rx="6" fill="#a8a29e" />
      <rect x="14" y="11" width="36" height="20" rx="4" fill="#65a30d" />
      <rect x="18" y="16" width="8" height="8" rx="1.5" fill="#78716c" stroke="#182433" strokeWidth="1.2" />
      <circle cx="42" cy="17" r="5.2" fill="#16a34a" stroke="#14532d" strokeWidth="1.2" />
      <circle cx="32" cy="26" r="4.2" fill="#15803d" stroke="#052e16" strokeWidth="1.2" />
    </svg>
  );
}

export function MapSelector({
  selectedMapId,
  onSelectMap,
  disabled = false,
  compact = false,
}: MapSelectorProps) {
  return (
    <div className={compact ? 'grid grid-cols-2 gap-2 sm:grid-cols-4' : 'grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4'}>
      {MAP_LIST.map((map) => {
        const isSelected = selectedMapId === map.id;
        return (
          <button
            key={map.id}
            type="button"
            disabled={disabled || !onSelectMap}
            onClick={() => onSelectMap?.(map.id)}
            aria-pressed={isSelected}
            className={`flex items-center gap-2.5 rounded-2xl border p-2.5 text-left transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffeb3b] ${
              disabled || !onSelectMap
                ? isSelected
                  ? 'border-[#ffcc00] bg-[#ffcc00]/15'
                  : 'cursor-default border-white/10 bg-[#041b33]/75 opacity-75'
                : isSelected
                  ? 'cursor-pointer border-[#ffcc00] bg-[#ffcc00]/18 shadow-[0_0_0_1px_rgba(255,204,0,0.4)]'
                  : 'cursor-pointer border-white/15 bg-[#041b33]/85 hover:-translate-y-0.5 hover:border-white/30 hover:bg-white/10'
            }`}
          >
            <MapThumbnail mapId={map.id} />
            <div className="min-w-0 leading-tight">
              <div className="truncate text-xs font-bold text-white whitespace-nowrap">
                {map.shortName}
              </div>
              <div className={`mt-0.5 truncate text-[11px] font-semibold whitespace-nowrap ${isSelected ? 'text-[#ffcc00]' : 'text-sky-200/75'}`}>
                {map.trait}
              </div>
            </div>
          </button>
        );
      })}
    </div>
  );
}
