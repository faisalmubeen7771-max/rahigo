import React, { useEffect, useRef, useState } from 'react';
import {
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import { Bike, Navigation } from 'lucide-react';
import type { LatLngPoint, PublicProfile } from '../types';

export interface RouteMetrics {
  distanceKm: number;
  durationMin: number;
}

interface LiveRideMapProps {
  pickup: LatLngPoint | null;
  dropoff: LatLngPoint | null;
  pickupLabel?: string;
  dropoffLabel?: string;
  onlineRiders: PublicProfile[];
  mapSelectTarget: 'pickup' | 'dropoff' | null;
  onMapClickLocation: (point: LatLngPoint) => void;
  onRouteComputed: (metrics: RouteMetrics | null, errorMsg?: string | null) => void;
}

function serializePoint(pt: LatLngPoint | null): string {
  if (!pt) return '';
  return `${pt.lat.toFixed(5)},${pt.lng.toFixed(5)}`;
}

const RouteDisplayLayer: React.FC<{
  pickup: LatLngPoint | null;
  dropoff: LatLngPoint | null;
  onRouteComputed: (metrics: RouteMetrics | null, errorMsg?: string | null) => void;
}> = ({ pickup, dropoff, onRouteComputed }) => {
  const map = useMap();
  const routesLib = useMapsLibrary('routes');

  const polylinesRef = useRef<google.maps.Polyline[]>([]);
  const lastFetchedKeyRef = useRef<string | null>(null);
  const inFlightRef = useRef<{
    key: string;
    promise: ReturnType<typeof google.maps.routes.Route.computeRoutes>;
  } | null>(null);

  const pickupRef = useRef(pickup);
  const dropoffRef = useRef(dropoff);
  const onRouteComputedRef = useRef(onRouteComputed);

  useEffect(() => {
    pickupRef.current = pickup;
    dropoffRef.current = dropoff;
    onRouteComputedRef.current = onRouteComputed;
  });

  const originKey = serializePoint(pickup);
  const destKey = serializePoint(dropoff);

  useEffect(() => {
    if (!originKey || !destKey) {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
      lastFetchedKeyRef.current = null;
      inFlightRef.current = null;
      onRouteComputedRef.current(null, null);
      return;
    }

    if (!routesLib || !map) {
      polylinesRef.current.forEach((p) => p.setMap(null));
      return;
    }

    const requestKey = `${originKey}->${destKey}`;
    if (lastFetchedKeyRef.current === requestKey) {
      polylinesRef.current.forEach((p) => {
        if (p.getMap() !== map) p.setMap(map);
      });
      return;
    }

    let cancelled = false;
    const reusesInFlight = inFlightRef.current?.key === requestKey;
    let activePromise: ReturnType<typeof google.maps.routes.Route.computeRoutes>;

    if (reusesInFlight && inFlightRef.current) {
      activePromise = inFlightRef.current.promise;
    } else {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
      lastFetchedKeyRef.current = null;

      const request: google.maps.routes.ComputeRoutesRequest = {
        origin: pickupRef.current!,
        destination: dropoffRef.current!,
        travelMode: 'DRIVING',
        fields: ['path', 'distanceMeters', 'durationMillis', 'viewport'],
      };

      activePromise = routesLib.Route.computeRoutes(request);
      inFlightRef.current = { key: requestKey, promise: activePromise };
    }

    activePromise
      .then(({ routes }) => {
        if (cancelled) return;
        if (inFlightRef.current?.key === requestKey) {
          inFlightRef.current = null;
        }
        lastFetchedKeyRef.current = requestKey;

        const primaryRoute = routes?.[0];
        if (!primaryRoute) {
          onRouteComputedRef.current(null, 'No route found between points.');
          return;
        }

        const newPolylines = primaryRoute.createPolylines();
        newPolylines.forEach((polyline: google.maps.Polyline) => {
          polyline.setOptions({
            strokeColor: '#059669',
            strokeOpacity: 0.92,
            strokeWeight: 6,
          });
          polyline.setMap(map);
        });
        polylinesRef.current = newPolylines;

        if (primaryRoute.viewport) {
          map.fitBounds(primaryRoute.viewport, 60);
        }

        const distanceKm = Number(((primaryRoute.distanceMeters ?? 0) / 1000).toFixed(2));
        const durationMin = Math.max(3, Math.round((primaryRoute.durationMillis ?? 0) / 60000));
        onRouteComputedRef.current({ distanceKm, durationMin }, null);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (inFlightRef.current?.key === requestKey) {
          inFlightRef.current = null;
        }
        lastFetchedKeyRef.current = requestKey;
        const msg = String(err instanceof Error ? err.message : err);
        if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        // Fallback haversine polyline & estimate if Routes API quota is hit
        if (pickupRef.current && dropoffRef.current && map) {
          const p1 = pickupRef.current;
          const p2 = dropoffRef.current;
          const R = 6371;
          const dLat = ((p2.lat - p1.lat) * Math.PI) / 180;
          const dLng = ((p2.lng - p1.lng) * Math.PI) / 180;
          const a =
            Math.sin(dLat / 2) * Math.sin(dLat / 2) +
            Math.cos((p1.lat * Math.PI) / 180) *
              Math.cos((p2.lat * Math.PI) / 180) *
              Math.sin(dLng / 2) *
              Math.sin(dLng / 2);
          const straightKm = 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
          const roadKm = Number(Math.max(1.2, straightKm * 1.28).toFixed(2));
          const etaMin = Math.max(4, Math.round(roadKm * 2.6));
          onRouteComputedRef.current(
            { distanceKm: roadKm, durationMin: etaMin },
            null
          );
        } else {
          onRouteComputedRef.current(null, 'Unable to compute route.');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [routesLib, map, originKey, destKey]);

  useEffect(() => {
    return () => {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
    };
  }, []);

  return null;
};

const RiderMarkerItem: React.FC<{ rider: PublicProfile }> = ({ rider }) => {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const [open, setOpen] = useState(false);

  if (typeof rider.currentLat !== 'number' || typeof rider.currentLng !== 'number') {
    return null;
  }

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: rider.currentLat, lng: rider.currentLng }}
        onClick={() => setOpen((v) => !v)}
        title={rider.displayName}
      >
        <div className="flex items-center gap-1 rounded-full border-2 border-white bg-emerald-700 px-2 py-1 text-[11px] font-bold text-white shadow-md">
          <Bike className="h-3.5 w-3.5" />
          <span>{rider.riderCode || 'RG'}</span>
        </div>
      </AdvancedMarker>
      {open && marker && (
        <InfoWindow anchor={marker} onCloseClick={() => setOpen(false)}>
          <div className="p-1 text-xs text-slate-900">
            <p className="font-bold">{rider.displayName}</p>
            <p className="text-slate-600">
              {rider.vehicleModel || 'Motorbike'} · {rider.vehiclePlate || 'Verified Fleet'}
            </p>
            <p className="mt-0.5 font-medium text-emerald-700">
              {rider.verified ? 'Verified Rider' : 'Active Rider'} · {rider.rating.toFixed(1)}★
            </p>
          </div>
        </InfoWindow>
      )}
    </>
  );
};

export const LiveRideMap: React.FC<LiveRideMapProps> = ({
  pickup,
  dropoff,
  pickupLabel,
  dropoffLabel,
  onlineRiders,
  mapSelectTarget,
  onMapClickLocation,
  onRouteComputed,
}) => {
  const defaultCenter = pickup ?? { lat: 31.5204, lng: 74.3587 }; // Lahore central default

  return (
    <div className="relative h-full min-h-[380px] w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 dark:border-slate-800 dark:bg-slate-900">
      {mapSelectTarget && (
        <div className="pointer-events-none absolute left-1/2 top-3 z-20 -translate-x-1/2 rounded-lg bg-slate-900/90 px-3.5 py-1.5 text-xs font-semibold text-white shadow-md backdrop-blur-xs">
          Click anywhere on the map to set{' '}
          {mapSelectTarget === 'pickup' ? 'Pickup Point' : 'Drop-off Destination'}
        </div>
      )}

      <GoogleMap
        defaultCenter={defaultCenter}
        defaultZoom={13}
        mapId="DEMO_MAP_ID"
        gestureHandling="greedy"
        disableDefaultUI={false}
        streetViewControl={false}
        mapTypeControl={false}
        internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
        className="h-full w-full"
        onClick={(ev) => {
          if (ev.detail.latLng) {
            onMapClickLocation({
              lat: ev.detail.latLng.lat,
              lng: ev.detail.latLng.lng,
            });
          }
        }}
      >
        <RouteDisplayLayer
          pickup={pickup}
          dropoff={dropoff}
          onRouteComputed={onRouteComputed}
        />

        {pickup && (
          <AdvancedMarker position={pickup} title={pickupLabel || 'Pickup'}>
            <Pin background="#059669" borderColor="#064E3B" glyphColor="#FFFFFF" />
          </AdvancedMarker>
        )}

        {dropoff && (
          <AdvancedMarker position={dropoff} title={dropoffLabel || 'Drop-off'}>
            <Pin background="#D97706" borderColor="#78350F" glyphColor="#FFFFFF" />
          </AdvancedMarker>
        )}

        {onlineRiders.map((rider) => (
          <RiderMarkerItem key={rider.uid} rider={rider} />
        ))}
      </GoogleMap>

      <div className="pointer-events-none absolute bottom-3 left-3 z-10 flex items-center gap-2 rounded-lg border border-slate-200/80 bg-white/95 px-3 py-1.5 text-[11px] font-medium text-slate-700 shadow-sm backdrop-blur-xs dark:border-slate-700 dark:bg-slate-900/95 dark:text-slate-200">
        <Navigation className="h-3.5 w-3.5 text-emerald-600" />
        <span>
          {onlineRiders.length} active rider{onlineRiders.length === 1 ? '' : 's'} on map
        </span>
      </div>
    </div>
  );
};
