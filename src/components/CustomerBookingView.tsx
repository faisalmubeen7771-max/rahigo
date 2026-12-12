import React, { useState } from 'react';
import {
  Bike,
  CheckCircle2,
  Link2,
  MapPin,
  Package,
  ShieldCheck,
  Star,
  Timer,
  XCircle,
  Zap,
} from 'lucide-react';
import { COPY } from '../i18n';
import {
  calculateFareBreakdown,
  cancelRideOrder,
  connectCustomerToRider,
  createRideOrder,
  rateRideOrder,
} from '../services/raahiService';
import type {
  AccountConnection,
  Language,
  LatLngPoint,
  PlatformConfig,
  RideOrder,
  ServiceType,
  UserAccount,
} from '../types';
import { PlaceSearchInput, type SelectedLocation } from './PlaceSearchInput';
import type { RouteMetrics } from './LiveRideMap';

const QUICK_ROUTES: Array<{
  label: string;
  pickup: SelectedLocation;
  dropoff: SelectedLocation;
}> = [
  {
    label: 'Lahore: Liberty → Mall Road',
    pickup: { address: 'Liberty Market, Gulberg III, Lahore', point: { lat: 31.5112, lng: 74.3441 } },
    dropoff: { address: 'The Mall Road, GPO Chowk, Lahore', point: { lat: 31.5656, lng: 74.3142 } },
  },
  {
    label: 'Karachi: Clifton → Saddar',
    pickup: { address: 'Clifton Block 5, Karachi', point: { lat: 24.8138, lng: 67.0299 } },
    dropoff: { address: 'Empress Market, Saddar, Karachi', point: { lat: 24.8615, lng: 67.0273 } },
  },
  {
    label: 'Islamabad: F-7 → Blue Area',
    pickup: { address: 'Jinnah Super Market, F-7, Islamabad', point: { lat: 33.7215, lng: 73.0561 } },
    dropoff: { address: 'Blue Area, Jinnah Avenue, Islamabad', point: { lat: 33.7104, lng: 73.0631 } },
  },
];

interface CustomerBookingViewProps {
  lang: Language;
  account: UserAccount;
  config: PlatformConfig;
  pickup: SelectedLocation | null;
  dropoff: SelectedLocation | null;
  routeMetrics: RouteMetrics | null;
  routeError: string | null;
  mapSelectTarget: 'pickup' | 'dropoff' | null;
  myOrders: RideOrder[];
  connections: AccountConnection[];
  onChangePickup: (loc: SelectedLocation) => void;
  onChangeDropoff: (loc: SelectedLocation) => void;
  onSetMapSelectTarget: (target: 'pickup' | 'dropoff' | null) => void;
}

export const CustomerBookingView: React.FC<CustomerBookingViewProps> = ({
  lang,
  account,
  config,
  pickup,
  dropoff,
  routeMetrics,
  routeError,
  mapSelectTarget,
  myOrders,
  connections,
  onChangePickup,
  onChangeDropoff,
  onSetMapSelectTarget,
}) => {
  const t = COPY[lang];
  const [serviceType, setServiceType] = useState<ServiceType>('bike_ride');
  const [parcelNote, setParcelNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [bookingMessage, setBookingMessage] = useState<string | null>(null);
  const [riderCodeInput, setRiderCodeInput] = useState('RG-0001');
  const [connectStatus, setConnectStatus] = useState<string | null>(null);

  const effectiveDistance = routeMetrics?.distanceKm ?? 4.2;
  const effectiveDuration = routeMetrics?.durationMin ?? 11;
  const pricing = calculateFareBreakdown(serviceType, effectiveDistance, config);

  const activeOrder = myOrders.find((o) =>
    ['searching', 'accepted', 'arriving', 'picked_up'].includes(o.status)
  );
  const completedUnrated = myOrders.find(
    (o) => o.status === 'completed' && o.customerRating == null
  );

  const handleUseGps = () => {
    if (!navigator.geolocation) {
      setBookingMessage('Geolocation is not supported on this device.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const pt: LatLngPoint = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        };
        onChangePickup({
          address: `Current GPS (${pt.lat.toFixed(4)}, ${pt.lng.toFixed(4)})`,
          point: pt,
        });
      },
      () => {
        setBookingMessage('Location permission denied — select on map or use a preset route.');
      }
    );
  };

  const handleBook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pickup || !dropoff) {
      setBookingMessage('Select both Pickup and Drop-off locations first.');
      return;
    }
    setSubmitting(true);
    setBookingMessage(null);
    try {
      await createRideOrder({
        customer: account,
        serviceType,
        pickupAddress: pickup.address,
        pickupPoint: pickup.point,
        dropoffAddress: dropoff.address,
        dropoffPoint: dropoff.point,
        parcelNote,
        distanceKm: effectiveDistance,
        durationMin: effectiveDuration,
        config,
      });
      setParcelNote('');
      setBookingMessage('Order dispatched live! Nearby verified riders can now accept it.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConnectRider = async (e: React.FormEvent) => {
    e.preventDefault();
    setConnectStatus(null);
    const res = await connectCustomerToRider(account, riderCodeInput);
    setConnectStatus(res.message);
  };

  return (
    <div className="space-y-6">
      {/* Booking Form */}
      <form
        onSubmit={(e) => void handleBook(e)}
        className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            {t.navBook}
          </h2>
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {account.verificationStatus === 'verified' ? t.verifiedBadge : t.customerMode}
          </span>
        </div>

        {/* Service Selector */}
        <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
          {(
            [
              { id: 'bike_ride', label: t.serviceBike, Icon: Bike },
              { id: 'pick_drop', label: t.servicePickDrop, Icon: Package },
              { id: 'express_parcel', label: t.serviceParcel, Icon: Zap },
            ] as const
          ).map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setServiceType(id)}
              className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                serviceType === id
                  ? 'bg-white text-emerald-800 shadow-xs dark:bg-slate-900 dark:text-emerald-400'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{label}</span>
            </button>
          ))}
        </div>

        {/* Quick City Presets */}
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          {QUICK_ROUTES.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => {
                onChangePickup(preset.pickup);
                onChangeDropoff(preset.dropoff);
                onSetMapSelectTarget(null);
              }}
              className="rounded-md border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-600 transition-colors hover:border-emerald-500 hover:text-emerald-700 dark:border-slate-700 dark:text-slate-300"
            >
              {preset.label}
            </button>
          ))}
        </div>

        <div className="mt-4 space-y-3.5">
          <PlaceSearchInput
            label={t.pickupLabel}
            placeholder={t.pickupPlaceholder}
            value={pickup?.address ?? ''}
            accentColor="emerald"
            activePinMode={mapSelectTarget === 'pickup'}
            onActivatePinMode={() =>
              onSetMapSelectTarget(mapSelectTarget === 'pickup' ? null : 'pickup')
            }
            onSelectLocation={onChangePickup}
            onUseCurrentGps={handleUseGps}
          />

          <PlaceSearchInput
            label={t.dropoffLabel}
            placeholder={t.dropoffPlaceholder}
            value={dropoff?.address ?? ''}
            accentColor="amber"
            activePinMode={mapSelectTarget === 'dropoff'}
            onActivatePinMode={() =>
              onSetMapSelectTarget(mapSelectTarget === 'dropoff' ? null : 'dropoff')
            }
            onSelectLocation={onChangeDropoff}
          />

          {serviceType !== 'bike_ride' && (
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {t.parcelNoteLabel}
              </label>
              <input
                type="text"
                maxLength={200}
                value={parcelNote}
                onChange={(e) => setParcelNote(e.target.value)}
                placeholder={t.parcelNotePlaceholder}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </div>
          )}
        </div>

        {/* Route & Commission Breakdown */}
        {pickup && dropoff && (
          <div className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-100 pt-4 dark:border-slate-800 sm:grid-cols-4">
            <div>
              <p className="text-[11px] text-slate-500">{t.distance}</p>
              <p className="font-mono-tabular text-sm font-bold text-slate-900 dark:text-white">
                {effectiveDistance} km
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-500">{t.eta}</p>
              <p className="font-mono-tabular text-sm font-bold text-slate-900 dark:text-white">
                {effectiveDuration} min
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-500">{t.estimatedFare}</p>
              <p className="font-mono-tabular text-sm font-bold text-emerald-700 dark:text-emerald-400">
                PKR {pricing.farePkr}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-500">
                {t.commissionSplit} ({pricing.commissionRate}%)
              </p>
              <p className="font-mono-tabular text-sm font-bold text-slate-700 dark:text-slate-300">
                PKR {pricing.commissionPkr}
              </p>
            </div>
          </div>
        )}

        {routeError && (
          <p className="mt-2 text-xs text-amber-600 dark:text-amber-400">{routeError}</p>
        )}

        {bookingMessage && (
          <p className="mt-3 text-xs font-medium text-emerald-700 dark:text-emerald-400">
            {bookingMessage}
          </p>
        )}

        <button
          type="submit"
          disabled={submitting || !pickup || !dropoff}
          className="mt-4 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <MapPin className="h-4 w-4" />
          <span>{submitting ? 'Dispatching...' : t.bookNow}</span>
        </button>
      </form>

      {/* Active Order Live Tracker */}
      {activeOrder && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-5 dark:border-emerald-900/60 dark:bg-emerald-950/20">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-xs font-medium text-emerald-800 dark:text-emerald-300">
                Order #{activeOrder.orderCode} · {activeOrder.serviceType.replace('_', ' ')}
              </p>
              <h3 className="mt-0.5 text-base font-bold text-slate-900 dark:text-white">
                Status: {activeOrder.status.replace('_', ' ').toUpperCase()}
              </h3>
            </div>
            <div className="text-right">
              <p className="text-[11px] text-slate-500">Security PIN</p>
              <p className="font-mono-tabular text-lg font-bold text-emerald-800 dark:text-emerald-300">
                {activeOrder.otpCode}
              </p>
            </div>
          </div>

          <div className="mt-3 space-y-1 text-xs text-slate-600 dark:text-slate-300">
            <p className="truncate">From: {activeOrder.pickupAddress}</p>
            <p className="truncate">To: {activeOrder.dropoffAddress}</p>
            {activeOrder.riderName ? (
              <p className="font-semibold text-slate-900 dark:text-white">
                Assigned Rider: {activeOrder.riderName} ({activeOrder.riderVehicle})
              </p>
            ) : (
              <p className="flex items-center gap-1.5 text-amber-700 dark:text-amber-400">
                <Timer className="h-3.5 w-3.5" />
                Waiting for nearby rider to accept...
              </p>
            )}
          </div>

          {(activeOrder.status === 'searching' || activeOrder.status === 'accepted') && (
            <button
              type="button"
              onClick={() => void cancelRideOrder(activeOrder.id)}
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <XCircle className="h-3.5 w-3.5 text-rose-600" />
              <span>{t.cancelOrder}</span>
            </button>
          )}
        </div>
      )}

      {/* Rating Prompt for Last Completed Trip */}
      {completedUnrated && (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
            Rate completed trip #{completedUnrated.orderCode} with {completedUnrated.riderName || 'Rider'}
          </p>
          <div className="mt-2.5 flex items-center gap-2">
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                type="button"
                onClick={() => void rateRideOrder(completedUnrated.id, star)}
                className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-amber-500 transition-colors hover:bg-amber-50 dark:border-slate-700 dark:hover:bg-slate-800"
                title={`Rate ${star} stars`}
              >
                <Star className="h-4 w-4 fill-amber-400" />
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Connect Customer Account Directly with Rider */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-start gap-3">
          <Link2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700 dark:text-emerald-400" />
          <div className="flex-1">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              {t.connectRiderTitle}
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              {t.connectRiderDesc}
            </p>
          </div>
        </div>

        <form onSubmit={(e) => void handleConnectRider(e)} className="mt-3.5 flex gap-2">
          <input
            type="text"
            value={riderCodeInput}
            onChange={(e) => setRiderCodeInput(e.target.value)}
            placeholder={t.riderCodePlaceholder}
            className="flex-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm uppercase text-slate-900 placeholder:normal-case focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          />
          <button
            type="submit"
            className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap dark:bg-emerald-700 dark:hover:bg-emerald-800"
          >
            {t.connectBtn}
          </button>
        </form>

        {connectStatus && (
          <p className="mt-2 text-xs font-medium text-emerald-700 dark:text-emerald-400">
            {connectStatus}
          </p>
        )}

        {connections.length > 0 && (
          <div className="mt-4 divide-y divide-slate-100 border-t border-slate-100 pt-2 dark:divide-slate-800 dark:border-slate-800">
            {connections.map((conn) => (
              <div key={conn.id} className="flex items-center justify-between py-2 text-xs">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-emerald-600" />
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {conn.riderName}
                  </span>
                  <span className="font-mono-tabular text-slate-500">{conn.riderCode}</span>
                </div>
                <span className="inline-flex items-center gap-1 font-medium text-emerald-700 dark:text-emerald-400">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Connected
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
