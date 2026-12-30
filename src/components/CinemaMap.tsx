import { useEffect, useState } from 'react';
import {
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import { ExternalLink, MapPin, Star } from 'lucide-react';
import type { TheaterPlace, UserLocation } from '../lib/types';
import { formatDistanceLabel } from '../lib/booking';

interface CinemaMapProps {
  userLocation: UserLocation;
  theaters: TheaterPlace[];
  selectedTheaterId?: string | null;
  onSelectTheater?: (theater: TheaterPlace) => void;
  heightClass?: string;
}

function MapViewportSync({
  userLocation,
  theaters,
}: {
  userLocation: UserLocation;
  theaters: TheaterPlace[];
}) {
  const map = useMap();
  const coreLib = useMapsLibrary('core');
  const theaterCount = theaters.length;
  const lat = userLocation.lat;
  const lng = userLocation.lng;

  useEffect(() => {
    if (!map || !Number.isFinite(lat) || !Number.isFinite(lng)) return;
    try {
      if (theaterCount === 0 || !coreLib?.LatLngBounds) {
        map.panTo({ lat, lng });
        map.setZoom(13);
        return;
      }
      const bounds = new coreLib.LatLngBounds();
      bounds.extend({ lat, lng });
      for (const theater of theaters) {
        if (
          Number.isFinite(theater.location.lat) &&
          Number.isFinite(theater.location.lng)
        ) {
          bounds.extend(theater.location);
        }
      }
      map.fitBounds(bounds, 56);
    } catch {
      // Ignore transient map viewport sync failures during unmount or offline state
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, coreLib, lat, lng, theaterCount]);

  return null;
}

export function CinemaMap({
  userLocation,
  theaters,
  selectedTheaterId,
  onSelectTheater,
  heightClass = 'h-[340px]',
}: CinemaMapProps) {
  const markerLib = useMapsLibrary('marker');
  const [activeTheater, setActiveTheater] = useState<TheaterPlace | null>(null);

  useEffect(() => {
    if (!selectedTheaterId) return;
    const found = theaters.find((t) => t.id === selectedTheaterId) ?? null;
    if (found) setActiveTheater(found);
  }, [selectedTheaterId, theaters]);

  return (
    <div className={`w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-100 ${heightClass}`}>
      <GoogleMap
        defaultCenter={{ lat: userLocation.lat, lng: userLocation.lng }}
        defaultZoom={13}
        mapId="DEMO_MAP_ID"
        internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
        gestureHandling="greedy"
        disableDefaultUI={false}
        mapTypeControl={false}
        streetViewControl={false}
        className="w-full h-full"
      >
        <MapViewportSync userLocation={userLocation} theaters={theaters} />

        {/* Live User Location Marker */}
        {markerLib && (
          <AdvancedMarker
            position={{ lat: userLocation.lat, lng: userLocation.lng }}
            title={`Your location: ${userLocation.label}`}
          >
            <div className="flex h-7 w-7 items-center justify-center rounded-full bg-blue-600 text-white shadow-md ring-4 ring-blue-600/25">
              <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
            </div>
          </AdvancedMarker>
        )}

        {/* Real Nearby Movie Theater Markers */}
        {markerLib &&
          theaters.map((theater, idx) => {
            const isSelected = activeTheater?.id === theater.id || selectedTheaterId === theater.id;
            return (
              <AdvancedMarker
                key={theater.id}
                position={theater.location}
                title={theater.name}
                zIndex={isSelected ? 100 : 10 + (theaters.length - idx)}
                onClick={() => {
                  setActiveTheater(theater);
                }}
              >
                {isSelected ? (
                  <div className="flex items-center gap-1.5 rounded-full bg-slate-900 px-3 py-1 text-[11px] font-bold text-white shadow-lg ring-2 ring-amber-400 cursor-pointer whitespace-nowrap">
                    <span className="h-2 w-2 rounded-full bg-amber-400 shrink-0" />
                    <span className="max-w-[130px] truncate">{theater.name}</span>
                  </div>
                ) : (
                  <div className="flex h-7 w-7 items-center justify-center rounded-full bg-rose-600 text-[10px] font-extrabold text-white shadow-md ring-2 ring-white transition-transform hover:scale-125 hover:bg-slate-900 cursor-pointer">
                    {idx + 1}
                  </div>
                )}
              </AdvancedMarker>
            );
          })}

        {activeTheater && (
          <InfoWindow
            position={activeTheater.location}
            onCloseClick={() => setActiveTheater(null)}
          >
            <div className="max-w-[230px] p-1 text-slate-900 space-y-1.5">
              <p className="text-sm font-bold leading-tight">{activeTheater.name}</p>
              {activeTheater.address && (
                <p className="text-xs text-slate-600 leading-snug">{activeTheater.address}</p>
              )}
              <div className="flex items-center gap-2 text-[11px] text-slate-600">
                {activeTheater.distanceKm !== null && (
                  <span>{formatDistanceLabel(activeTheater.distanceKm)}</span>
                )}
                {activeTheater.rating !== null && (
                  <span className="inline-flex items-center gap-0.5 font-medium text-amber-700">
                    <Star className="h-3 w-3 fill-amber-500 text-amber-500" />
                    {activeTheater.rating.toFixed(1)}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2 pt-1">
                {onSelectTheater && (
                  <button
                    type="button"
                    onClick={() => onSelectTheater(activeTheater)}
                    className="rounded-md bg-rose-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-rose-700 cursor-pointer"
                  >
                    View shows
                  </button>
                )}
                {activeTheater.googleMapsUri && (
                  <a
                    href={activeTheater.googleMapsUri}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 hover:text-slate-900"
                  >
                    <span>Map</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
            </div>
          </InfoWindow>
        )}
      </GoogleMap>
    </div>
  );
}
