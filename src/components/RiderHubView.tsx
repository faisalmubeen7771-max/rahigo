import React, { useState } from 'react';
import {
  BadgeCheck,
  Bike,
  CheckCircle2,
  MapPin,
  Navigation,
  PackageCheck,
  Power,
  ShieldAlert,
  Users,
} from 'lucide-react';
import { COPY } from '../i18n';
import {
  acceptRideOrder,
  advanceRideOrderStatus,
  submitVerificationDocs,
  toggleRiderDutyStatus,
} from '../services/raahiService';
import type {
  AccountConnection,
  Language,
  PublicProfile,
  RideOrder,
  UserAccount,
} from '../types';

interface RiderHubViewProps {
  lang: Language;
  account: UserAccount;
  publicProfile: PublicProfile | null;
  searchingOrders: RideOrder[];
  myRiderOrders: RideOrder[];
  connectedCustomers: AccountConnection[];
}

export const RiderHubView: React.FC<RiderHubViewProps> = ({
  lang,
  account,
  publicProfile,
  searchingOrders,
  myRiderOrders,
  connectedCustomers,
}) => {
  const t = COPY[lang];
  const isOnline = publicProfile?.isOnline ?? false;

  const [busyId, setBusyId] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Verification form
  const [fullName, setFullName] = useState(account.displayName);
  const [phone, setPhone] = useState(account.phone ?? '');
  const [cnicLast4, setCnicLast4] = useState(account.cnicLast4 ?? '');
  const [licenseNo, setLicenseNo] = useState(account.licenseNumber ?? '');
  const [vehicleModel, setVehicleModel] = useState(account.vehicleModel ?? 'Honda CD-70');
  const [vehiclePlate, setVehiclePlate] = useState(account.vehiclePlate ?? '');
  const [savingVerify, setSavingVerify] = useState(false);

  const activeTrip = myRiderOrders.find((o) =>
    ['accepted', 'arriving', 'picked_up'].includes(o.status)
  );

  const handleDutyToggle = () => {
    const nextOnline = !isOnline;
    if (nextOnline && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          void toggleRiderDutyStatus(account.uid, true, {
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
          });
        },
        () => {
          void toggleRiderDutyStatus(account.uid, true);
        }
      );
    } else {
      void toggleRiderDutyStatus(account.uid, nextOnline);
    }
  };

  const handleSyncGpsPin = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        void toggleRiderDutyStatus(account.uid, true, {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        });
        setStatusMsg('Live Rider GPS location synced to map.');
      },
      () => {
        setStatusMsg('Could not access GPS; using city center pin.');
      }
    );
  };

  const handleAccept = async (orderId: string) => {
    setBusyId(orderId);
    try {
      await acceptRideOrder(orderId, account);
      setStatusMsg('Order accepted! Navigate to pickup point.');
    } finally {
      setBusyId(null);
    }
  };

  const handleAdvance = async (
    order: RideOrder,
    next: 'arriving' | 'picked_up' | 'completed'
  ) => {
    setBusyId(order.id);
    try {
      await advanceRideOrderStatus(order, next, account);
      if (next === 'completed') {
        setStatusMsg(
          `Completed #${order.orderCode}! Net PKR ${order.riderNetPkr} added & XP awarded.`
        );
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleVerifySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingVerify(true);
    try {
      await submitVerificationDocs(account.uid, account, {
        displayName: fullName,
        phone,
        role: 'rider',
        cnicLast4,
        licenseNumber: licenseNo,
        vehicleModel,
        vehiclePlate,
      });
      setStatusMsg('Verification profile submitted!');
    } finally {
      setSavingVerify(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Rider Status & Earnings Header */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span>Rider Code: {account.riderCode || 'RG-1001'}</span>
              <span>·</span>
              <span>
                {account.verificationStatus === 'verified'
                  ? t.verifiedBadge
                  : account.verificationStatus === 'pending'
                    ? t.pendingBadge
                    : t.unverifiedBadge}
              </span>
            </div>
            <h2 className="mt-1 text-lg font-bold text-slate-900 dark:text-white">
              {account.displayName}
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleSyncGpsPin}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Navigation className="h-3.5 w-3.5 text-emerald-600" />
              <span>Sync GPS</span>
            </button>
            <button
              type="button"
              onClick={handleDutyToggle}
              className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold text-white transition-colors ${
                isOnline
                  ? 'bg-emerald-700 hover:bg-emerald-800'
                  : 'bg-slate-700 hover:bg-slate-800'
              }`}
            >
              <Power className="h-3.5 w-3.5" />
              <span>{isOnline ? t.goOffline : t.goOnline}</span>
            </button>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
          <div>
            <p className="text-[11px] text-slate-500">Net Wallet</p>
            <p className="font-mono-tabular text-base font-bold text-emerald-700 dark:text-emerald-400">
              PKR {account.walletBalancePkr.toLocaleString()}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-slate-500">Commission Paid</p>
            <p className="font-mono-tabular text-base font-bold text-slate-800 dark:text-slate-200">
              PKR {account.totalCommissionPaidPkr.toLocaleString()}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-slate-500">Trips &amp; XP</p>
            <p className="font-mono-tabular text-base font-bold text-amber-600 dark:text-amber-400">
              {account.completedTrips} · {account.xp} XP
            </p>
          </div>
        </div>

        {statusMsg && (
          <p className="mt-3 text-xs font-medium text-emerald-700 dark:text-emerald-400">
            {statusMsg}
          </p>
        )}
      </div>

      {/* Active Assigned Trip Controls */}
      {activeTrip && (
        <div className="rounded-2xl border border-emerald-300 bg-emerald-50/70 p-5 dark:border-emerald-800 dark:bg-emerald-950/30">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                Active Trip #{activeTrip.orderCode} · {activeTrip.customerName}
              </p>
              <h3 className="mt-0.5 text-base font-bold text-slate-900 dark:text-white">
                {activeTrip.status.replace('_', ' ').toUpperCase()} — PKR {activeTrip.riderNetPkr} Net
              </h3>
            </div>
            <span className="font-mono-tabular text-sm font-bold text-slate-800 dark:text-slate-200">
              PIN: {activeTrip.otpCode}
            </span>
          </div>

          <div className="mt-3 space-y-1 text-xs text-slate-700 dark:text-slate-300">
            <p className="flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-emerald-600" />
              <span>Pickup: {activeTrip.pickupAddress}</span>
            </p>
            <p className="flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-amber-600" />
              <span>Drop-off: {activeTrip.dropoffAddress}</span>
            </p>
            {activeTrip.parcelNote && (
              <p className="font-medium text-slate-800 dark:text-slate-200">
                Note: {activeTrip.parcelNote}
              </p>
            )}
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            {activeTrip.status === 'accepted' && (
              <button
                type="button"
                disabled={busyId === activeTrip.id}
                onClick={() => void handleAdvance(activeTrip, 'arriving')}
                className="min-h-[44px] rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800"
              >
                {t.arrivingBtn}
              </button>
            )}
            {(activeTrip.status === 'accepted' || activeTrip.status === 'arriving') && (
              <button
                type="button"
                disabled={busyId === activeTrip.id}
                onClick={() => void handleAdvance(activeTrip, 'picked_up')}
                className="min-h-[44px] rounded-xl bg-amber-600 px-4 py-2 text-xs font-bold text-white hover:bg-amber-700"
              >
                {t.pickedUpBtn}
              </button>
            )}
            {activeTrip.status === 'picked_up' && (
              <button
                type="button"
                disabled={busyId === activeTrip.id}
                onClick={() => void handleAdvance(activeTrip, 'completed')}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-800"
              >
                <PackageCheck className="h-4 w-4" />
                <span>{t.completeBtn}</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Available Live Orders */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            {t.availableOrders}
          </h3>
          <span className="font-mono-tabular text-xs font-semibold text-slate-500">
            {searchingOrders.length} open
          </span>
        </div>

        {searchingOrders.length === 0 ? (
          <div className="mt-4 rounded-xl border border-dashed border-slate-200 p-6 text-center dark:border-slate-800">
            <Bike className="mx-auto h-6 w-6 text-slate-400" />
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
              No searching orders right now. Switch to Customer Mode to create a Ride or Pick &amp; Drop order and pick it up here!
            </p>
          </div>
        ) : (
          <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
            {searchingOrders.map((order) => (
              <div key={order.id} className="py-3.5 first:pt-0 last:pb-0">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {order.customerName}
                      </span>
                      <span>·</span>
                      <span>{order.serviceType.replace('_', ' ')}</span>
                      <span>·</span>
                      <span className="font-mono-tabular">{order.distanceKm} km</span>
                    </div>
                    <p className="mt-1 truncate text-xs text-slate-700 dark:text-slate-300">
                      {order.pickupAddress} → {order.dropoffAddress}
                    </p>
                  </div>

                  <div className="text-right shrink-0">
                    <p className="font-mono-tabular text-sm font-bold text-emerald-700 dark:text-emerald-400">
                      PKR {order.riderNetPkr}
                    </p>
                    <p className="font-mono-tabular text-[11px] text-slate-500">
                      Gross {order.farePkr} (−{order.commissionRate}%)
                    </p>
                  </div>
                </div>

                <div className="mt-2.5 flex justify-end">
                  <button
                    type="button"
                    disabled={busyId === order.id}
                    onClick={() => void handleAccept(order.id)}
                    className="min-h-[40px] rounded-lg bg-emerald-700 px-4 py-1.5 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-50"
                  >
                    {busyId === order.id ? 'Accepting...' : t.acceptOrder}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Connected Customers */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2">
          <Users className="h-4 w-4 text-emerald-600" />
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Connected Customer Accounts ({connectedCustomers.length})
          </h3>
        </div>
        {connectedCustomers.length === 0 ? (
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            Customers can connect to your Rider Code ({account.riderCode}) from their Customer dashboard.
          </p>
        ) : (
          <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
            {connectedCustomers.map((conn) => (
              <div key={conn.id} className="flex items-center justify-between py-2 text-xs">
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  {conn.customerName}
                </span>
                <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Linked
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Rider Verification Profile */}
      <form
        onSubmit={(e) => void handleVerifySubmit(e)}
        className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            {account.verificationStatus === 'verified' ? (
              <BadgeCheck className="h-5 w-5 text-emerald-600" />
            ) : (
              <ShieldAlert className="h-5 w-5 text-amber-600" />
            )}
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              {t.verificationTitle}
            </h3>
          </div>
          <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
            {account.verificationStatus.toUpperCase()}
          </span>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <input
            type="text"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Full Legal Name"
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
          />
          <input
            type="text"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="Phone (+92 3XX XXXXXXX)"
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
          />
          <input
            type="text"
            maxLength={8}
            value={cnicLast4}
            onChange={(e) => setCnicLast4(e.target.value)}
            placeholder="CNIC Last 4 Digits"
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
          />
          <input
            type="text"
            value={licenseNo}
            onChange={(e) => setLicenseNo(e.target.value)}
            placeholder="Driving License No."
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
          />
          <input
            type="text"
            value={vehicleModel}
            onChange={(e) => setVehicleModel(e.target.value)}
            placeholder="Bike Model (e.g. Honda CG-125)"
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
          />
          <input
            type="text"
            value={vehiclePlate}
            onChange={(e) => setVehiclePlate(e.target.value)}
            placeholder="Number Plate (e.g. LEB-7771)"
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
          />
        </div>

        <button
          type="submit"
          disabled={savingVerify}
          className="mt-4 min-h-[44px] rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800 dark:bg-emerald-700 dark:hover:bg-emerald-800"
        >
          {savingVerify ? 'Saving...' : t.verifySubmit}
        </button>
      </form>
    </div>
  );
};
