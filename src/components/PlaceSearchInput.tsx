import React, { useCallback, useState } from 'react';
import { useMapsLibrary } from '@vis.gl/react-google-maps';
import { Crosshair, MapPin, RotateCcw } from 'lucide-react';
import { useAutocompleteSuggestions } from '../hooks/useAutocompleteSuggestions';
import type { LatLngPoint } from '../types';

export interface SelectedLocation {
  address: string;
  point: LatLngPoint;
}

interface PlaceSearchInputProps {
  label: string;
  placeholder: string;
  value: string;
  accentColor: 'emerald' | 'amber';
  activePinMode: boolean;
  onActivatePinMode: () => void;
  onSelectLocation: (loc: SelectedLocation) => void;
  onUseCurrentGps?: () => void;
}

export const PlaceSearchInput: React.FC<PlaceSearchInputProps> = ({
  label,
  placeholder,
  value,
  accentColor,
  activePinMode,
  onActivatePinMode,
  onSelectLocation,
  onUseCurrentGps,
}) => {
  const placesLib = useMapsLibrary('places');
  const [queryText, setQueryText] = useState(value);
  const [isOpen, setIsOpen] = useState(false);

  // Sync external changes (e.g. map click)
  React.useEffect(() => {
    setQueryText(value);
  }, [value]);

  const { suggestions, isLoading, error, retry, resetSession } =
    useAutocompleteSuggestions(isOpen ? queryText : '', {
      includedRegionCodes: ['pk'],
    });

  const handleSelect = useCallback(
    async (suggestion: google.maps.places.AutocompleteSuggestion) => {
      if (!placesLib || !suggestion.placePrediction) return;
      const place = suggestion.placePrediction.toPlace();
      try {
        await place.fetchFields({
          fields: ['displayName', 'formattedAddress', 'location'],
        });
        if (place.location) {
          const formatted =
            place.formattedAddress ||
            place.displayName ||
            suggestion.placePrediction.text.text;
          setQueryText(formatted);
          setIsOpen(false);
          onSelectLocation({
            address: formatted,
            point: {
              lat: place.location.lat(),
              lng: place.location.lng(),
            },
          });
          resetSession();
        }
      } catch (err: unknown) {
        const msg = String(err instanceof Error ? err.message : err);
        if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        console.error('Place detail fetch halted:', err);
      }
    },
    [placesLib, onSelectLocation, resetSession]
  );

  const ringClass =
    accentColor === 'emerald'
      ? 'focus:border-emerald-600 focus:ring-emerald-600/20'
      : 'focus:border-amber-600 focus:ring-amber-600/20';

  const pinClass =
    accentColor === 'emerald' ? 'text-emerald-600' : 'text-amber-600';

  return (
    <div className="relative">
      <div className="mb-1.5 flex items-center justify-between">
        <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
          {label}
        </label>
        <div className="flex items-center gap-2">
          {onUseCurrentGps && (
            <button
              type="button"
              onClick={onUseCurrentGps}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 hover:underline dark:text-emerald-400"
            >
              <Crosshair className="h-3 w-3" />
              <span>GPS</span>
            </button>
          )}
          <button
            type="button"
            onClick={onActivatePinMode}
            className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium transition-colors ${
              activePinMode
                ? 'bg-emerald-700 text-white'
                : 'text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800'
            }`}
          >
            <MapPin className="h-3 w-3" />
            <span>{activePinMode ? 'Click Map' : 'Set on Map'}</span>
          </button>
        </div>
      </div>

      <div className="relative">
        <MapPin
          className={`pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 ${pinClass}`}
        />
        <input
          type="text"
          value={queryText}
          placeholder={placeholder}
          onFocus={() => setIsOpen(true)}
          onChange={(e) => {
            setQueryText(e.target.value);
            setIsOpen(true);
          }}
          className={`w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 ${ringClass}`}
        />
      </div>

      {isOpen && (isLoading || error || suggestions.length > 0) && (
        <div className="absolute left-0 right-0 z-30 mt-1.5 max-h-56 overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-lg dark:border-slate-700 dark:bg-slate-900">
          {isLoading && (
            <div className="px-3.5 py-2.5 text-xs text-slate-500">
              Searching places...
            </div>
          )}
          {error && (
            <div className="flex items-center justify-between px-3.5 py-2.5 text-xs text-amber-700 dark:text-amber-400">
              <span>Search paused — click map or retry</span>
              <button
                type="button"
                onClick={retry}
                className="inline-flex items-center gap-1 font-semibold underline"
              >
                <RotateCcw className="h-3 w-3" />
                Retry
              </button>
            </div>
          )}
          {suggestions.map((suggestion) => {
            const pred = suggestion.placePrediction;
            if (!pred) return null;
            return (
              <button
                key={pred.placeId || pred.text.text}
                type="button"
                onClick={() => void handleSelect(suggestion)}
                className="flex w-full items-start gap-2.5 border-b border-slate-100 px-3.5 py-2.5 text-left text-xs text-slate-800 transition-colors last:border-b-0 hover:bg-emerald-50 dark:border-slate-800 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                <span className="line-clamp-2">{pred.text.text}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
