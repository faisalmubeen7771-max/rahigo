import React, { useState } from 'react';
import {
  BadgeCheck,
  CheckCircle2,
  Coins,
  Lock,
  Settings2,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import { COPY } from '../i18n';
import {
  adminSavePlatformConfig,
  adminSettleCommission,
  adminUpdateVerification,
  isOwnerEmail,
} from '../services/raahiService';
import type {
  CommissionEntry,
  Language,
  PlatformConfig,
  RideOrder,
  UserAccount,
} from '../types';

interface OwnerConsoleViewProps {
  lang: Language;
  account: UserAccount;
  config: PlatformConfig;
  allUsers: UserAccount[];
  allOrders: RideOrder[];
  commissionEntries: CommissionEntry[];
}

export const OwnerConsoleView: React.FC<OwnerConsoleViewProps> = ({
  lang,
  account,
  config,
  allUsers,
  allOrders,
  commissionEntries,
}) => {
  const t = COPY[lang];
  const isOwner = isOwnerEmail(account.email) || account.role === 'owner';

  const [commissionRate, setCommissionRate] = useState(config.commissionRate);
  const [baseFarePkr, setBaseFarePkr] = useState(config.baseFarePkr);
  const [perKmRatePkr, setPerKmRatePkr] = useState(config.perKmRatePkr);
  const [parcelBasePkr, setParcelBasePkr] = useState(config.parcelBasePkr);
  const [weeklyPrizePoolPkr, setWeeklyPrizePoolPkr] = useState(config.weeklyPrizePoolPkr);
  const [savingConfig, setSavingConfig] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  if (!isOwner) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
        <Lock className="mx-auto h-8 w-8 text-amber-600" />
        <h3 className="mt-3 text-base font-bold text-slate-900 dark:text-white">
          Owner Access Protected
        </h3>
        <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
          Only the verified platform owner can modify commission rates, approve account verifications, and settle platform ledger payouts.
        </p>
      </div>
    );
  }

  const grossVolume = commissionEntries.reduce((acc, c) => acc + c.farePkr, 0);
  const totalCommission = commissionEntries.reduce((acc, c) => acc + c.commissionPkr, 0);
  const activeCount = allOrders.filter((o) =>
    ['searching', 'accepted', 'arriving', 'picked_up'].includes(o.status)
  ).length;
  const verifiedCount = allUsers.filter((u) => u.verificationStatus === 'verified').length;

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingConfig(true);
    setFeedback(null);
    try {
      await adminSavePlatformConfig(
        {
          commissionRate: Number(commissionRate),
          baseFarePkr: Number(baseFarePkr),
          perKmRatePkr: Number(perKmRatePkr),
          parcelBasePkr: Number(parcelBasePkr),
          weeklyPrizePoolPkr: Number(weeklyPrizePoolPkr),
        },
        account.email
      );
      setFeedback('Commission rate and live fare tariff saved!');
    } finally {
      setSavingConfig(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* 4-Column KPI Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-[11px] font-medium text-slate-500">{t.totalRevenue}</p>
          <p className="font-mono-tabular mt-1 text-lg font-bold text-slate-900 dark:text-white">
            PKR {grossVolume.toLocaleString()}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-[11px] font-medium text-slate-500">{t.totalCommission}</p>
          <p className="font-mono-tabular mt-1 text-lg font-bold text-emerald-700 dark:text-emerald-400">
            PKR {totalCommission.toLocaleString()}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-[11px] font-medium text-slate-500">{t.activeTrips}</p>
          <p className="font-mono-tabular mt-1 text-lg font-bold text-amber-600 dark:text-amber-400">
            {activeCount}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-[11px] font-medium text-slate-500">{t.verifiedUsers}</p>
          <p className="font-mono-tabular mt-1 text-lg font-bold text-slate-900 dark:text-white">
            {verifiedCount}
          </p>
        </div>
      </div>

      {/* Commission & Tariff Controls */}
      <form
        onSubmit={(e) => void handleSaveConfig(e)}
        className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex items-center gap-2">
          <Settings2 className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            {t.ownerSettingsTitle}
          </h3>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-400">
              {t.commissionRateLabel}
            </label>
            <input
              type="number"
              min={0}
              max={40}
              value={commissionRate}
              onChange={(e) => setCommissionRate(Number(e.target.value))}
              className="font-mono-tabular w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-400">
              {t.baseFareLabel}
            </label>
            <input
              type="number"
              min={20}
              value={baseFarePkr}
              onChange={(e) => setBaseFarePkr(Number(e.target.value))}
              className="font-mono-tabular w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-400">
              {t.perKmLabel}
            </label>
            <input
              type="number"
              min={5}
              value={perKmRatePkr}
              onChange={(e) => setPerKmRatePkr(Number(e.target.value))}
              className="font-mono-tabular w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-400">
              {t.parcelBaseLabel}
            </label>
            <input
              type="number"
              min={30}
              value={parcelBasePkr}
              onChange={(e) => setParcelBasePkr(Number(e.target.value))}
              className="font-mono-tabular w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-400">
              {t.prizePoolLabel}
            </label>
            <input
              type="number"
              min={0}
              value={weeklyPrizePoolPkr}
              onChange={(e) => setWeeklyPrizePoolPkr(Number(e.target.value))}
              className="font-mono-tabular w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
            />
          </div>
        </div>

        {feedback && (
          <p className="mt-3 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
            {feedback}
          </p>
        )}

        <button
          type="submit"
          disabled={savingConfig}
          className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-emerald-700 px-5 py-2 text-xs font-bold text-white hover:bg-emerald-800"
        >
          <TrendingUp className="h-4 w-4" />
          <span>{savingConfig ? 'Saving...' : t.saveConfig}</span>
        </button>
      </form>

      {/* Account Verification Queue */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Accounts &amp; Verification Registry ({allUsers.length})
          </h3>
        </div>

        <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
          {allUsers.map((u) => (
            <div
              key={u.uid}
              className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs"
            >
              <div>
                <p className="font-semibold text-slate-900 dark:text-white">
                  {u.displayName} · {u.role.toUpperCase()}
                </p>
                <p className="text-slate-500">
                  {u.email} · {u.vehicleModel || 'No Bike'} ({u.vehiclePlate || 'No Plate'}) ·{' '}
                  {u.verificationStatus}
                </p>
              </div>
              {u.verificationStatus !== 'verified' ? (
                <button
                  type="button"
                  onClick={() => void adminUpdateVerification(u.uid, 'verified')}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
                >
                  <BadgeCheck className="h-3.5 w-3.5" />
                  <span>{t.approveVerify}</span>
                </button>
              ) : (
                <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-400">
                  <CheckCircle2 className="h-4 w-4" />
                  Verified
                </span>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Commission Ledger */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2">
          <Coins className="h-4 w-4 text-amber-600" />
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Commission Ledger ({commissionEntries.length})
          </h3>
        </div>

        {commissionEntries.length === 0 ? (
          <p className="mt-3 text-xs text-slate-500">
            Completed orders will automatically record commission splits here.
          </p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                  <th className="py-2 pr-3 font-semibold">Order</th>
                  <th className="py-2 pr-3 font-semibold">Rider</th>
                  <th className="py-2 pr-3 text-right font-semibold">Gross</th>
                  <th className="py-2 pr-3 text-right font-semibold">Commission</th>
                  <th className="py-2 text-right font-semibold">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {commissionEntries.map((entry) => (
                  <tr key={entry.id}>
                    <td className="font-mono-tabular py-2.5 pr-3 font-semibold text-slate-800 dark:text-slate-200">
                      #{entry.orderCode}
                    </td>
                    <td className="py-2.5 pr-3 text-slate-600 dark:text-slate-300">
                      {entry.riderName}
                    </td>
                    <td className="font-mono-tabular py-2.5 pr-3 text-right text-slate-800 dark:text-slate-200">
                      PKR {entry.farePkr}
                    </td>
                    <td className="font-mono-tabular py-2.5 pr-3 text-right font-bold text-emerald-700 dark:text-emerald-400">
                      PKR {entry.commissionPkr} ({entry.commissionRate}%)
                    </td>
                    <td className="py-2.5 text-right">
                      {entry.settled ? (
                        <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                          Settled
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void adminSettleCommission(entry.id)}
                          className="rounded-md bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-slate-800 dark:bg-emerald-700"
                        >
                          {t.settleCommission}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
