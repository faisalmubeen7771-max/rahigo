import React, { useState } from 'react';
import { Award, CheckCircle2, Crown, Flame, ShieldCheck, Trophy } from 'lucide-react';
import { COPY } from '../i18n';
import type { Language, PlatformConfig, PublicProfile, UserAccount } from '../types';

interface ChampionArenaViewProps {
  lang: Language;
  account: UserAccount;
  config: PlatformConfig;
  leaderboard: PublicProfile[];
}

export const ChampionArenaView: React.FC<ChampionArenaViewProps> = ({
  lang,
  account,
  config,
  leaderboard,
}) => {
  const t = COPY[lang];
  const [imgFailed, setImgFailed] = useState(false);

  const sorted = [...leaderboard].sort((a, b) => b.xp - a.xp);
  const topLeader = sorted[0];

  const missions = [
    {
      id: 'm1',
      title: lang === 'ur' ? 'پہلا ویریفائیڈ ٹرپ مکمل کریں' : 'Complete Verified Ride or Pick-Drop',
      reward: '+150 XP',
      progress: Math.min(1, account.completedTrips),
      target: 1,
    },
    {
      id: 'm2',
      title: lang === 'ur' ? '5 ٹرپس کا ہفتہ وار ہدف' : 'Complete 5 Fleet Trips',
      reward: '+500 XP Bonus',
      progress: Math.min(5, account.completedTrips),
      target: 5,
    },
    {
      id: 'm3',
      title: lang === 'ur' ? 'مسلسل ڈیوٹی اسٹریک برقرار رکھیں' : 'Hold 7-Day Verified Duty Streak',
      reward: 'Champion Crown Eligibility',
      progress: Math.min(7, account.streakDays),
      target: 7,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Champion Header Banner */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-900 text-white dark:border-slate-800">
        <div className="grid grid-cols-1 items-center gap-4 p-5 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <p className="text-xs font-semibold text-amber-400">
              {t.winnerCrown} · PKR {config.weeklyPrizePoolPkr.toLocaleString()} Pool
            </p>
            <h2 className="mt-1 text-xl font-bold text-balance">{t.leaderboardTitle}</h2>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
              {t.leaderboardSub}
            </p>

            {topLeader && (
              <div className="mt-4 flex items-center gap-3 border-t border-slate-800 pt-3">
                <Crown className="h-5 w-5 shrink-0 text-amber-400" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-white">
                    #1 {topLeader.displayName}{' '}
                    {topLeader.uid === account.uid ? '(You)' : ''}
                  </p>
                  <p className="font-mono-tabular text-xs text-emerald-400">
                    {topLeader.xp.toLocaleString()} XP · {topLeader.completedTrips} trips ·{' '}
                    {topLeader.streakDays}d streak
                  </p>
                </div>
              </div>
            )}
          </div>

          <div className="flex justify-center sm:justify-end">
            {!imgFailed ? (
              <img
                src="/src/assets/images/champion_trophy_badge_1796916061944.jpg"
                alt="RaahiGo Champion Trophy"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="h-32 w-32 rounded-xl object-cover shadow-lg"
              />
            ) : (
              <div className="flex h-32 w-32 items-center justify-center rounded-xl bg-emerald-900/50">
                <Trophy className="h-12 w-12 text-amber-400" />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Active Missions */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Flame className="h-4 w-4 text-amber-600" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Rider Missions &amp; Streaks
            </h3>
          </div>
          <span className="font-mono-tabular text-xs font-bold text-emerald-700 dark:text-emerald-400">
            Your XP: {account.xp.toLocaleString()}
          </span>
        </div>

        <div className="mt-4 space-y-3.5">
          {missions.map((m) => {
            const pct = Math.round((m.progress / m.target) * 100);
            const done = m.progress >= m.target;
            return (
              <div key={m.id}>
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {m.title}
                  </span>
                  <span className="font-mono-tabular font-semibold text-emerald-700 dark:text-emerald-400">
                    {m.reward} ({m.progress}/{m.target})
                  </span>
                </div>
                <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div
                    className={`h-full rounded-full transition-all ${
                      done ? 'bg-emerald-600' : 'bg-amber-500'
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Live Verified Rider Leaderboard */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2">
          <Award className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Verified Rider Standings
          </h3>
        </div>

        <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
          {sorted.map((rider, index) => (
            <div
              key={rider.uid}
              className={`flex items-center justify-between py-3 text-xs ${
                rider.uid === account.uid
                  ? 'bg-emerald-50/60 px-2 rounded-lg dark:bg-emerald-950/30'
                  : ''
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className={`font-mono-tabular w-6 text-center font-bold ${
                    index === 0 ? 'text-amber-600' : 'text-slate-500'
                  }`}
                >
                  #{index + 1}
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate font-semibold text-slate-900 dark:text-white">
                      {rider.displayName}
                    </span>
                    {rider.verified && (
                      <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                    )}
                    {index === 0 && (
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-amber-500" />
                    )}
                  </div>
                  <p className="text-[11px] text-slate-500">
                    {rider.riderCode || 'RG'} · {rider.completedTrips} trips
                  </p>
                </div>
              </div>

              <div className="text-right shrink-0">
                <p className="font-mono-tabular font-bold text-slate-900 dark:text-white">
                  {rider.xp.toLocaleString()} XP
                </p>
                <p className="font-mono-tabular text-[11px] text-slate-500">
                  {rider.streakDays}d streak
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
