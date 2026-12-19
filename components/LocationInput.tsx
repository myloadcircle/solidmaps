'use client';

import { useEffect, useRef, useState } from 'react';
import { api } from '@/lib/api';
import { isPlusCode, normalizePlusCode } from '@/lib/pluscode';
import type { GeocodeResult } from '@/shared/types';

/**
 * Nominatim returns a full comma-laden `display_name`. A list of those is a wall
 * of text, so the primary line shows just the place/street; the rest is the subtitle.
 */
function splitLabel(text: string): { title: string; subtitle: string } {
  const parts = text
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length <= 1) return { title: text, subtitle: '' };
  // A bare house number reads poorly on its own — pair it with the street.
  const take = /^\d+[a-z]?$/i.test(parts[0]) ? Math.min(2, parts.length - 1) : 1;
  return { title: parts.slice(0, take).join(', '), subtitle: parts.slice(take).join(', ') };
}

interface LocationInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  /** When set, renders a crosshair action that fills the field with the device's current fix. */
  onUseLocation?: () => void;
  locating?: boolean;
}

export default function LocationInput({
  value,
  onChange,
  placeholder,
  onUseLocation,
  locating = false,
}: LocationInputProps) {
  const [suggestions, setSuggestions] = useState<GeocodeResult[]>([]);
  const [open, setOpen] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    const trimmed = value.trim();
    if (trimmed.length < 3 || isPlusCode(trimmed) || /^-?\d/.test(trimmed)) {
      setSuggestions([]);
      setOpen(false);
      return;
    }
    debounceRef.current = setTimeout(() => {
      api
        .geocode(trimmed)
        .then((results) => {
          setSuggestions(results.slice(0, 5));
          setOpen(results.length > 0);
        })
        .catch(() => {
          setSuggestions([]);
          setOpen(false);
        });
    }, 300);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [value]);

  return (
    <div className="relative">
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onBlur={() => {
          const trimmed = value.trim();
          if (isPlusCode(trimmed)) onChange(normalizePlusCode(trimmed));
          setTimeout(() => setOpen(false), 150);
        }}
        onFocus={() => {
          if (suggestions.length > 0) setOpen(true);
        }}
        placeholder={placeholder}
        autoComplete="off"
        className={`w-full rounded-xl border border-slate-600 bg-slate-800 px-3 py-2 text-sm placeholder:text-slate-500 ${
          onUseLocation ? 'pr-10' : ''
        }`}
      />
      {onUseLocation && (
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={onUseLocation}
          disabled={locating}
          aria-label="Use my current location"
          title="Use my current location"
          className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 transition hover:text-sky-400 disabled:opacity-50"
        >
          {locating ? (
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              className="h-4 w-4 animate-spin"
              aria-hidden="true"
            >
              <path d="M21 12a9 9 0 1 1-6.2-8.6" strokeLinecap="round" />
            </svg>
          ) : (
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              className="h-4 w-4"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="3.5" />
              <path d="M12 2v3M12 19v3M2 12h3M19 12h3" strokeLinecap="round" />
            </svg>
          )}
        </button>
      )}
      {open && suggestions.length > 0 && (
        <ul className="absolute z-10 mt-1 max-h-56 w-full overflow-y-auto rounded-xl border border-slate-700 bg-slate-900 shadow-xl">
          {suggestions.map((s) => {
            const { title, subtitle } = splitLabel(s.text);
            return (
              <li key={s.id}>
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    onChange(s.text);
                    setSuggestions([]);
                    setOpen(false);
                  }}
                  className="w-full px-3 py-2 text-left hover:bg-slate-800"
                >
                  <span className="block truncate text-sm text-slate-100">{title}</span>
                  {subtitle && <span className="block truncate text-[11px] text-slate-500">{subtitle}</span>}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
