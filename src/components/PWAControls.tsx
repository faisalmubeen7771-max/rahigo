import React, { useState } from 'react';
import { CheckCircle2, Download, Smartphone, WifiOff, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import type { Language } from '../types';

export const PWAInstallButton: React.FC<{ lang: Language }> = ({ lang }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className="inline-flex items-center gap-2 rounded-lg border border-emerald-600/30 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 transition-colors hover:bg-emerald-100 whitespace-nowrap shrink-0 dark:border-emerald-500/30 dark:bg-emerald-950/60 dark:text-emerald-300"
      >
        <Download className="h-3.5 w-3.5" />
        <span>{lang === 'ur' ? 'ایپ انسٹال کریں' : 'Install App'}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
        >
          <Smartphone className="h-3.5 w-3.5" />
          <span>{lang === 'ur' ? 'iPhone پر انسٹال' : 'Install on iOS'}</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
            <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Install RaahiGo on iOS
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                1. Tap the <strong>Share</strong> button in Safari.<br />
                2. Scroll down and tap <strong>Add to Home Screen</strong>.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full rounded-lg bg-emerald-700 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800"
              >
                Got it
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="fixed bottom-20 left-4 z-50 flex items-center gap-2 rounded-lg bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white shadow-lg md:bottom-4">
      <WifiOff className="h-3.5 w-3.5" />
      <span>Offline Mode — Cached app shell active</span>
    </div>
  );
};

export const PlayStoreReadinessModal: React.FC<{
  open: boolean;
  onClose: () => void;
  lang: Language;
}> = ({ open, onClose, lang }) => {
  if (!open) return null;

  const checks = [
    {
      title: lang === 'ur' ? 'PWA ویب مینی فیسٹ اور سروس ورکر' : 'Web App Manifest & Service Worker',
      detail: 'Configured with standalone display, 192px/512px & maskable icons, and Workbox offline cache.',
    },
    {
      title: lang === 'ur' ? 'فائر بیس ویریفائیڈ اکاؤنٹس اور رولز' : 'Verified Auth & Firestore Security Rules',
      detail: 'Email-verified Google Sign-In, PII isolation, and role-based Customer/Rider/Owner enforcement.',
    },
    {
      title: lang === 'ur' ? 'Android Play Store (TWA / Bubblewrap) پیکجنگ' : 'Google Play Store Packaging (TWA)',
      detail: 'Run `npx @bubblewrap/cli init --manifest https://<your-app-url>/manifest.webmanifest` to build signed `.aab` for Google Play Console.',
    },
    {
      title: lang === 'ur' ? 'Google Maps API Key پابندیاں' : 'Production API Key Restrictions',
      detail: 'Restrict your Maps key to your Play Store SHA-256 fingerprint & production domain before launch.',
    },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">
              {lang === 'ur' ? 'پلے اسٹور اور ویریفکیشن ریڈینیس' : 'Play Store & Verification Readiness'}
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {lang === 'ur'
                ? 'RaahiGo کو PWA اور Trusted Web Activity (AAB) کے ذریعے Google Play پر شائع کرنے کے لیے مکمل تیاری'
                : 'RaahiGo is engineered as an installable PWA ready to wrap as an Android App Bundle (AAB) via TWA.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 divide-y divide-slate-100 border-y border-slate-100 dark:divide-slate-800 dark:border-slate-800">
          {checks.map((item) => (
            <div key={item.title} className="flex items-start gap-3 py-3.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{item.title}</p>
                <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">{item.detail}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-emerald-700 px-5 py-2.5 text-xs font-semibold text-white hover:bg-emerald-800"
          >
            {lang === 'ur' ? 'بند کریں' : 'Close'}
          </button>
        </div>
      </div>
    </div>
  );
};
