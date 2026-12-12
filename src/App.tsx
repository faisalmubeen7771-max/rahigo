import React, { useCallback, useEffect, useState } from 'react';
import { APIProvider } from '@vis.gl/react-google-maps';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  where,
} from 'firebase/firestore';
import {
  Bike,
  CheckCircle2,
  Coins,
  Crown,
  Globe,
  LogOut,
  MapPin,
  Moon,
  Package,
  ShieldCheck,
  Smartphone,
  Sun,
  UserCheck,
} from 'lucide-react';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from './firebase';
import { COPY } from './i18n';
import { ensureUserAccount, isOwnerEmail } from './services/raahiService';
import {
  DEFAULT_PLATFORM_CONFIG,
  type AccountConnection,
  type CommissionEntry,
  type Language,
  type LatLngPoint,
  type PlatformConfig,
  type PublicProfile,
  type RideOrder,
  type UserAccount,
} from './types';
import { ChampionArenaView } from './components/ChampionArenaView';
import { CustomerBookingView } from './components/CustomerBookingView';
import { LiveRideMap, type RouteMetrics } from './components/LiveRideMap';
import { OwnerConsoleView } from './components/OwnerConsoleView';
import type { SelectedLocation } from './components/PlaceSearchInput';
import {
  OfflineIndicator,
  PlayStoreReadinessModal,
  PWAInstallButton,
} from './components/PWAControls';
import { RiderHubView } from './components/RiderHubView';

type ActiveTab = 'customer' | 'rider' | 'owner' | 'rewards';

const MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [account, setAccount] = useState<UserAccount | null>(null);
  const [publicProfile, setPublicProfile] = useState<PublicProfile | null>(null);

  const [lang, setLang] = useState<Language>('en');
  const [dark, setDark] = useState(false);
  const [activeTab, setActiveTab] = useState<ActiveTab>('customer');
  const [showPlayGuide, setShowPlayGuide] = useState(false);
  const [quotaExceeded, setQuotaExceeded] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [parcelImgFailed, setParcelImgFailed] = useState(false);

  // Map & Route State
  const [pickup, setPickup] = useState<SelectedLocation | null>({
    address: 'Liberty Market, Gulberg III, Lahore',
    point: { lat: 31.5112, lng: 74.3441 },
  });
  const [dropoff, setDropoff] = useState<SelectedLocation | null>({
    address: 'The Mall Road, GPO Chowk, Lahore',
    point: { lat: 31.5656, lng: 74.3142 },
  });
  const [mapSelectTarget, setMapSelectTarget] = useState<'pickup' | 'dropoff' | null>(null);
  const [routeMetrics, setRouteMetrics] = useState<RouteMetrics | null>(null);
  const [routeError, setRouteError] = useState<string | null>(null);

  // Firestore Real-time Data
  const [config, setConfig] = useState<PlatformConfig>(DEFAULT_PLATFORM_CONFIG);
  const [onlineRiders, setOnlineRiders] = useState<PublicProfile[]>([]);
  const [leaderboard, setLeaderboard] = useState<PublicProfile[]>([]);
  const [myOrders, setMyOrders] = useState<RideOrder[]>([]);
  const [searchingOrders, setSearchingOrders] = useState<RideOrder[]>([]);
  const [myRiderOrders, setMyRiderOrders] = useState<RideOrder[]>([]);
  const [customerConnections, setCustomerConnections] = useState<AccountConnection[]>([]);
  const [riderConnections, setRiderConnections] = useState<AccountConnection[]>([]);
  const [allUsers, setAllUsers] = useState<UserAccount[]>([]);
  const [allOrders, setAllOrders] = useState<RideOrder[]>([]);
  const [commissionEntries, setCommissionEntries] = useState<CommissionEntry[]>([]);

  const t = COPY[lang];

  // Dark mode DOM class sync
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
  }, [dark]);

  // Google Maps Demo Quota Event Listener
  useEffect(() => {
    const onQuota = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  // Auth Readiness Gate
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      if (user) {
        void ensureUserAccount(user).then((acc) => {
          setAccount(acc);
        });
      } else {
        setAccount(null);
        setPublicProfile(null);
      }
    });
    return unsub;
  }, []);

  const uid = firebaseUser?.uid;
  const userEmail = firebaseUser?.email;
  const isOwner = Boolean(firebaseUser && isOwnerEmail(userEmail) && firebaseUser.emailVerified);

  // Real-time Subscriptions (strictly gated on authReady && uid, bounded with limit)
  useEffect(() => {
    if (!authReady || !uid) return;

    const unsubUser = onSnapshot(
      doc(db, 'users', uid),
      (snap) => {
        if (snap.exists()) {
          setAccount(snap.data() as UserAccount);
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, `users/${uid}`)
    );

    const unsubPub = onSnapshot(
      doc(db, 'publicProfiles', uid),
      (snap) => {
        if (snap.exists()) {
          setPublicProfile(snap.data() as PublicProfile);
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, `publicProfiles/${uid}`)
    );

    const unsubCfg = onSnapshot(
      doc(db, 'platformSettings', 'config'),
      (snap) => {
        if (snap.exists()) {
          setConfig(snap.data() as PlatformConfig);
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, 'platformSettings/config')
    );

    const pubProfilesQuery = query(
      collection(db, 'publicProfiles'),
      where('role', 'in', ['rider', 'owner', 'customer']),
      limit(40)
    );
    const unsubLeaderboard = onSnapshot(
      pubProfilesQuery,
      (snap) => {
        const list = snap.docs.map((d) => d.data() as PublicProfile);
        setLeaderboard(list);
        setOnlineRiders(list.filter((p) => p.isOnline));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'publicProfiles')
    );

    const sortByNewest = (list: RideOrder[]) =>
      list.sort(
        (a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0)
      );

    const myOrdersQuery = query(
      collection(db, 'orders'),
      where('customerId', '==', uid),
      limit(25)
    );
    const unsubMyOrders = onSnapshot(
      myOrdersQuery,
      (snap) => {
        setMyOrders(
          sortByNewest(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<RideOrder, 'id'>) }))
          )
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'orders/customer')
    );

    const searchingQuery = query(
      collection(db, 'orders'),
      where('status', '==', 'searching'),
      limit(25)
    );
    const unsubSearching = onSnapshot(
      searchingQuery,
      (snap) => {
        setSearchingOrders(
          sortByNewest(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<RideOrder, 'id'>) }))
          )
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'orders/searching')
    );

    const riderOrdersQuery = query(
      collection(db, 'orders'),
      where('riderId', '==', uid),
      limit(25)
    );
    const unsubRiderOrders = onSnapshot(
      riderOrdersQuery,
      (snap) => {
        setMyRiderOrders(
          sortByNewest(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<RideOrder, 'id'>) }))
          )
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'orders/rider')
    );

    const custConnQuery = query(
      collection(db, 'connections'),
      where('customerId', '==', uid),
      limit(25)
    );
    const unsubCustConn = onSnapshot(
      custConnQuery,
      (snap) => {
        setCustomerConnections(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AccountConnection, 'id'>) }))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'connections/customer')
    );

    const riderConnQuery = query(
      collection(db, 'connections'),
      where('riderId', '==', uid),
      limit(25)
    );
    const unsubRiderConn = onSnapshot(
      riderConnQuery,
      (snap) => {
        setRiderConnections(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AccountConnection, 'id'>) }))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'connections/rider')
    );

    return () => {
      unsubUser();
      unsubPub();
      unsubCfg();
      unsubLeaderboard();
      unsubMyOrders();
      unsubSearching();
      unsubRiderOrders();
      unsubCustConn();
      unsubRiderConn();
    };
  }, [authReady, uid]);

  // Owner-only real-time listeners
  useEffect(() => {
    if (!authReady || !uid || !isOwner) return;

    const unsubAllUsers = onSnapshot(
      query(collection(db, 'users'), limit(50)),
      (snap) => {
        setAllUsers(snap.docs.map((d) => d.data() as UserAccount));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'users/admin')
    );

    const unsubAllOrders = onSnapshot(
      query(collection(db, 'orders'), orderBy('createdAt', 'desc'), limit(40)),
      (snap) => {
        setAllOrders(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<RideOrder, 'id'>) }))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'orders/admin')
    );

    const unsubLedger = onSnapshot(
      query(collection(db, 'commissionLedger'), orderBy('createdAt', 'desc'), limit(40)),
      (snap) => {
        setCommissionEntries(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CommissionEntry, 'id'>) }))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'commissionLedger')
    );

    return () => {
      unsubAllUsers();
      unsubAllOrders();
      unsubLedger();
    };
  }, [authReady, uid, isOwner]);

  const handleSignIn = async () => {
    setAuthBusy(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      console.error('Sign in failed:', err);
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  const handleMapClickLocation = useCallback(
    (point: LatLngPoint) => {
      const label = `Pinned (${point.lat.toFixed(4)}, ${point.lng.toFixed(4)})`;
      if (mapSelectTarget === 'dropoff') {
        setDropoff({ address: label, point });
        setMapSelectTarget(null);
      } else {
        setPickup({ address: label, point });
        if (mapSelectTarget === 'pickup') setMapSelectTarget(null);
      }
    },
    [mapSelectTarget]
  );

  const handleRouteComputed = useCallback(
    (metrics: RouteMetrics | null, errorMsg?: string | null) => {
      setRouteMetrics(metrics);
      setRouteError(errorMsg ?? null);
    },
    []
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Tier 1/2 Google Maps Quota Banner */}
      {quotaExceeded && (
        <div className="sticky top-0 z-50 border-b border-amber-200 bg-amber-50 px-4 py-2.5 text-center text-xs text-amber-900 shadow-sm md:text-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-amber-950 underline hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      {/* Strict 3-Zone Top Navigation Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/95">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-8 px-4 sm:px-6">
          {/* Zone 1: Single-line Brand Wordmark */}
          <a
            href="#top"
            className="text-xl font-extrabold tracking-tight text-emerald-800 whitespace-nowrap shrink-0 dark:text-emerald-400"
          >
            {t.brand}
          </a>

          {/* Zone 2: Concise single-line nav links */}
          <nav className="hidden items-center gap-6 text-sm font-medium text-slate-600 md:flex dark:text-slate-300">
            <button
              type="button"
              onClick={() => setActiveTab('customer')}
              className={`hover:text-emerald-700 hover:underline whitespace-nowrap shrink-0 dark:hover:text-emerald-400 ${
                activeTab === 'customer' ? 'font-bold text-emerald-800 dark:text-emerald-400' : ''
              }`}
            >
              {t.navBook}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('rider')}
              className={`hover:text-emerald-700 hover:underline whitespace-nowrap shrink-0 dark:hover:text-emerald-400 ${
                activeTab === 'rider' ? 'font-bold text-emerald-800 dark:text-emerald-400' : ''
              }`}
            >
              {t.navRider}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('owner')}
              className={`hover:text-emerald-700 hover:underline whitespace-nowrap shrink-0 dark:hover:text-emerald-400 ${
                activeTab === 'owner' ? 'font-bold text-emerald-800 dark:text-emerald-400' : ''
              }`}
            >
              {t.navOwner}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('rewards')}
              className={`hover:text-emerald-700 hover:underline whitespace-nowrap shrink-0 dark:hover:text-emerald-400 ${
                activeTab === 'rewards' ? 'font-bold text-emerald-800 dark:text-emerald-400' : ''
              }`}
            >
              {t.navRewards}
            </button>
          </nav>

          {/* Zone 3: 1 Primary Action */}
          <div className="shrink-0">
            {firebaseUser ? (
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>{t.signOut}</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={authBusy}
                onClick={() => void handleSignIn()}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-emerald-800 whitespace-nowrap shrink-0 disabled:opacity-50"
              >
                <UserCheck className="h-3.5 w-3.5" />
                <span>{authBusy ? 'Signing in...' : t.signInGoogle}</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main id="top" className="mx-auto max-w-7xl px-4 pb-24 pt-5 sm:px-6 md:pb-10">
        {/* Workspace Utility Toolbar (below header) */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
            {account ? (
              <>
                <span className="font-semibold text-slate-900 dark:text-white">
                  {account.displayName}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  {account.role === 'owner'
                    ? 'Platform Owner & Rider'
                    : account.role === 'rider'
                      ? 'Verified Rider'
                      : 'Customer'}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular">Code: {account.riderCode}</span>
                <span aria-hidden="true">·</span>
                <span>Commission: {config.commissionRate}%</span>
              </>
            ) : (
              <span>
                Pakistan Urban Bike Rides · Pick &amp; Drop · Verified Accounts · Champion League
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setLang((l) => (l === 'en' ? 'ur' : 'en'))}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <Globe className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
              <span>{lang === 'en' ? 'اردو' : 'English'}</span>
            </button>

            <button
              type="button"
              onClick={() => setDark((d) => !d)}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              aria-label="Toggle theme"
            >
              {dark ? <Sun className="h-3.5 w-3.5 text-amber-400" /> : <Moon className="h-3.5 w-3.5" />}
            </button>

            <button
              type="button"
              onClick={() => setShowPlayGuide(true)}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <Smartphone className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
              <span>{t.playStoreReady}</span>
            </button>

            <PWAInstallButton lang={lang} />
          </div>
        </div>

        {/* Landing / Auth Gate vs Live Authenticated Mobility Workspace */}
        {!authReady ? (
          <div className="flex h-64 items-center justify-center text-sm text-slate-500">
            Initializing RaahiGo...
          </div>
        ) : !firebaseUser || !account ? (
          <div className="space-y-8">
            <section className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
              <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-7 dark:border-slate-800 dark:bg-slate-900 lg:col-span-6">
                <div>
                  <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                    RaahiGo Mobility Network · Lahore · Karachi · Islamabad
                  </p>
                  <h1 className="mt-2 text-3xl font-extrabold leading-tight tracking-tight text-slate-900 text-balance sm:text-4xl dark:text-white">
                    {t.heroTitle}
                  </h1>
                  <p className="mt-4 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                    {t.heroSubtitle}
                  </p>

                  <div className="mt-6 grid grid-cols-2 gap-4 border-t border-slate-100 pt-5 text-xs dark:border-slate-800">
                    <div className="flex items-start gap-2.5">
                      <Bike className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                      <div>
                        <p className="font-bold text-slate-900 dark:text-white">
                          Customer + Rider + Owner
                        </p>
                        <p className="text-slate-500">Switch roles &amp; connect accounts directly</p>
                      </div>
                    </div>
                    <div className="flex items-start gap-2.5">
                      <Coins className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                      <div>
                        <p className="font-bold text-slate-900 dark:text-white">
                          Live Commission Ledger
                        </p>
                        <p className="text-slate-500">Transparent % cut &amp; instant rider net</p>
                      </div>
                    </div>
                    <div className="flex items-start gap-2.5">
                      <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                      <div>
                        <p className="font-bold text-slate-900 dark:text-white">
                          CNIC &amp; License Verified
                        </p>
                        <p className="text-slate-500">Owner approval queue &amp; PIN rides</p>
                      </div>
                    </div>
                    <div className="flex items-start gap-2.5">
                      <Crown className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                      <div>
                        <p className="font-bold text-slate-900 dark:text-white">
                          Champion League Rewards
                        </p>
                        <p className="text-slate-500">Earn XP, daily streaks &amp; #1 Winner crown</p>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="mt-7 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    disabled={authBusy}
                    onClick={() => void handleSignIn()}
                    className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-emerald-700 px-6 py-3 text-sm font-bold text-white hover:bg-emerald-800"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    <span>{t.signInGoogle}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowPlayGuide(true)}
                    className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                  >
                    <Smartphone className="h-4 w-4" />
                    <span>{t.playStoreReady}</span>
                  </button>
                </div>
              </div>

              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 dark:border-slate-800 dark:bg-slate-900 lg:col-span-6">
                {!heroImgFailed ? (
                  <img
                    src="/src/assets/images/hero_rider_fleet_1796916066779.jpg"
                    alt="RaahiGo Rider Fleet"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="h-full min-h-[320px] w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full min-h-[320px] flex-col items-center justify-center bg-emerald-950 p-8 text-white">
                    <Bike className="h-14 w-14 text-emerald-400" />
                    <p className="mt-3 font-display text-xl font-bold">RaahiGo Live Fleet</p>
                  </div>
                )}
              </div>
            </section>

            {/* Secondary Showcase Strip */}
            <section className="grid grid-cols-1 gap-6 md:grid-cols-2">
              <div className="flex items-center gap-5 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                {!parcelImgFailed ? (
                  <img
                    src="/src/assets/images/parcel_delivery_box_1796916062459.jpg"
                    alt="RaahiGo Pick & Drop Delivery"
                    referrerPolicy="no-referrer"
                    onError={() => setParcelImgFailed(true)}
                    className="h-28 w-36 shrink-0 rounded-xl object-cover"
                  />
                ) : (
                  <div className="flex h-28 w-36 shrink-0 items-center justify-center rounded-xl bg-emerald-50">
                    <Package className="h-8 w-8 text-emerald-700" />
                  </div>
                )}
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">
                    Same-Hour Pick &amp; Drop Parcels
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    Send documents, parcels, or shop orders across town with 4-digit PIN handoff, live Google Maps route tracking, and verified riders.
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">
                    Play Store &amp; Google Maps Ready
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    Installable PWA with offline shell caching, Android Trusted Web Activity readiness, and live Google Maps routing &amp; search.
                  </p>
                </div>
                <MapPin className="h-10 w-10 shrink-0 text-emerald-700 dark:text-emerald-400" />
              </div>
            </section>
          </div>
        ) : (
          <APIProvider
            apiKey={MAPS_API_KEY}
            language="en"
            region="PK"
          >
            {/* Role Mode Switcher Strip */}
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-1 rounded-xl bg-slate-200/70 p-1 dark:bg-slate-800">
                {(
                  [
                    { id: 'customer', label: t.customerMode, Icon: MapPin },
                    { id: 'rider', label: t.riderMode, Icon: Bike },
                    { id: 'owner', label: t.ownerMode, Icon: ShieldCheck },
                    { id: 'rewards', label: t.navRewards, Icon: Crown },
                  ] as const
                ).map(({ id, label, Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setActiveTab(id)}
                    className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                      activeTab === id
                        ? 'bg-white text-emerald-800 shadow-xs dark:bg-slate-900 dark:text-emerald-400'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* 2-Column Workspace: Active Role Panel + Live Google Map */}
            <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
              <div className="lg:col-span-5">
                {activeTab === 'customer' && (
                  <CustomerBookingView
                    lang={lang}
                    account={account}
                    config={config}
                    pickup={pickup}
                    dropoff={dropoff}
                    routeMetrics={routeMetrics}
                    routeError={routeError}
                    mapSelectTarget={mapSelectTarget}
                    myOrders={myOrders}
                    connections={customerConnections}
                    onChangePickup={setPickup}
                    onChangeDropoff={setDropoff}
                    onSetMapSelectTarget={setMapSelectTarget}
                  />
                )}

                {activeTab === 'rider' && (
                  <RiderHubView
                    lang={lang}
                    account={account}
                    publicProfile={publicProfile}
                    searchingOrders={searchingOrders}
                    myRiderOrders={myRiderOrders}
                    connectedCustomers={riderConnections}
                  />
                )}

                {activeTab === 'owner' && (
                  <OwnerConsoleView
                    lang={lang}
                    account={account}
                    config={config}
                    allUsers={allUsers}
                    allOrders={allOrders}
                    commissionEntries={commissionEntries}
                  />
                )}

                {activeTab === 'rewards' && (
                  <ChampionArenaView
                    lang={lang}
                    account={account}
                    config={config}
                    leaderboard={leaderboard}
                  />
                )}
              </div>

              <div className="lg:sticky lg:top-20 lg:col-span-7 lg:h-[calc(100vh-8rem)]">
                <LiveRideMap
                  pickup={pickup?.point ?? null}
                  dropoff={dropoff?.point ?? null}
                  pickupLabel={pickup?.address}
                  dropoffLabel={dropoff?.address}
                  onlineRiders={onlineRiders}
                  mapSelectTarget={mapSelectTarget}
                  onMapClickLocation={handleMapClickLocation}
                  onRouteComputed={handleRouteComputed}
                />
              </div>
            </div>
          </APIProvider>
        )}
      </main>

      {/* Mobile Bottom Tab Navigation (<= 15% sticky height cap) */}
      {firebaseUser && (
        <nav className="fixed bottom-0 left-0 right-0 z-40 grid h-16 grid-cols-4 border-t border-slate-200 bg-white/95 backdrop-blur-md md:hidden dark:border-slate-800 dark:bg-slate-900/95">
          {(
            [
              { id: 'customer', label: t.customerMode, Icon: MapPin },
              { id: 'rider', label: t.riderMode, Icon: Bike },
              { id: 'owner', label: t.ownerMode, Icon: ShieldCheck },
              { id: 'rewards', label: 'Arena', Icon: Crown },
            ] as const
          ).map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`flex flex-col items-center justify-center gap-1 text-[11px] font-semibold ${
                activeTab === id
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="h-5 w-5" />
              <span>{label}</span>
            </button>
          ))}
        </nav>
      )}

      <OfflineIndicator />
      <PlayStoreReadinessModal
        open={showPlayGuide}
        onClose={() => setShowPlayGuide(false)}
        lang={lang}
      />
    </div>
  );
}
