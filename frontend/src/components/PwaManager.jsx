import React, { useEffect, useState } from 'react';
import { Download, RefreshCw, Share, WifiOff, X } from 'lucide-react';

const DISMISS_KEY = 'ck_pwa_install_dismissed_at';
const DISMISS_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 hari

function isStandaloneMode() {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    window.navigator.standalone === true
  );
}

function isIosSafari() {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent.toLowerCase();
  const isIos = /iphone|ipad|ipod/.test(ua);
  const isSafari = /safari/.test(ua) && !/crios|fxios|edgios|opr\//.test(ua);
  return isIos && isSafari;
}

function wasRecentlyDismissed() {
  try {
    const raw = localStorage.getItem(DISMISS_KEY);
    if (!raw) return false;
    return Date.now() - Number(raw) < DISMISS_TTL_MS;
  } catch {
    return false;
  }
}

export default function PwaManager() {
  const [online, setOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [installPrompt, setInstallPrompt] = useState(null);
  const [showIosHint, setShowIosHint] = useState(false);
  const [dismissed, setDismissed] = useState(() => wasRecentlyDismissed());
  const [waitingWorker, setWaitingWorker] = useState(null);

  useEffect(() => {
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    const standalone = isStandaloneMode();
    if (!standalone && isIosSafari() && !wasRecentlyDismissed()) {
      setShowIosHint(true);
    }

    const onBeforeInstall = (e) => {
      e.preventDefault();
      if (!isStandaloneMode()) {
        setInstallPrompt(e);
      }
    };
    const onAppInstalled = () => {
      setInstallPrompt(null);
      setShowIosHint(false);
    };
    const onSwUpdate = (e) => {
      if (e.detail?.worker) {
        setWaitingWorker(e.detail.worker);
      }
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onAppInstalled);
    window.addEventListener('ck-sw-update', onSwUpdate);

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onAppInstalled);
      window.removeEventListener('ck-sw-update', onSwUpdate);
    };
  }, []);

  const handleDismiss = () => {
    setDismissed(true);
    setShowIosHint(false);
    try {
      localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {}
  };

  const handleInstall = async () => {
    if (!installPrompt) return;
    try {
      await installPrompt.prompt();
      const { outcome } = await installPrompt.userChoice;
      if (outcome === 'accepted') {
        setInstallPrompt(null);
      }
    } catch {}
  };

  const handleApplyUpdate = () => {
    if (!waitingWorker) return;
    waitingWorker.postMessage({ type: 'SKIP_WAITING' });
    setWaitingWorker(null);
  };

  const showInstallBanner = !dismissed && (Boolean(installPrompt) || showIosHint);

  if (online && !waitingWorker && !showInstallBanner) return null;

  return (
    <div style={st.wrap}>
      {!online && (
        <div style={{ ...st.banner, ...st.offlineBanner }}>
          <div style={st.left}>
            <WifiOff size={15} style={{ flexShrink: 0 }} />
            <span>Mode Offline — koneksi internet dibutuhkan untuk sinkronisasi.</span>
          </div>
        </div>
      )}

      {waitingWorker && (
        <div style={{ ...st.banner, ...st.cardBanner }}>
          <div style={st.left}>
            <RefreshCw size={15} style={{ flexShrink: 0, color: 'var(--primary)' }} />
            <span>Versi aplikasi terbaru siap digunakan.</span>
          </div>
          <button type="button" onClick={handleApplyUpdate} style={st.primaryBtn}>
            Muat Ulang
          </button>
        </div>
      )}

      {showInstallBanner && (
        <div style={{ ...st.banner, ...st.cardBanner }}>
          <div style={st.left}>
            <img
              src="/icons/icon-192.png"
              alt="Catatan Keuangan"
              style={st.appIcon}
            />
            <div style={{ minWidth: 0 }}>
              <div style={{ fontWeight: 700, fontSize: 12.5, color: 'var(--text)' }}>
                Install Catatan Keuangan
              </div>
              <div style={{ fontSize: 11, color: 'var(--text-sub)', lineHeight: 1.35 }}>
                {installPrompt ? (
                  'Akses cepat dari layar utama seperti aplikasi native.'
                ) : (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, flexWrap: 'wrap' }}>
                    Tap <Share size={11} /> lalu pilih <b>Add to Home Screen</b>.
                  </span>
                )}
              </div>
            </div>
          </div>
          <div style={st.actions}>
            {installPrompt && (
              <button type="button" onClick={handleInstall} style={st.primaryBtn}>
                <Download size={13} /> Install
              </button>
            )}
            <button
              type="button"
              onClick={handleDismiss}
              aria-label="Tutup"
              style={st.closeBtn}
            >
              <X size={15} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

const st = {
  wrap: {
    position: 'fixed',
    bottom: 14,
    left: '50%',
    transform: 'translateX(-50%)',
    width: 'calc(100% - 24px)',
    maxWidth: 660,
    zIndex: 4000,
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
    pointerEvents: 'none',
  },
  banner: {
    pointerEvents: 'auto',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    padding: '10px 14px',
    borderRadius: 16,
    boxShadow: '0 10px 30px rgba(0,0,0,0.18)',
    fontSize: 12,
  },
  offlineBanner: {
    background: '#991b1b',
    color: '#ffffff',
    fontWeight: 600,
  },
  cardBanner: {
    background: 'var(--bg-card)',
    color: 'var(--text)',
    border: '1px solid var(--border)',
  },
  left: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    minWidth: 0,
  },
  appIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    flexShrink: 0,
  },
  actions: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    flexShrink: 0,
  },
  primaryBtn: {
    background: 'var(--primary)',
    color: '#111111',
    border: 'none',
    borderRadius: 12,
    padding: '7px 12px',
    fontSize: 12,
    fontWeight: 800,
    display: 'inline-flex',
    alignItems: 'center',
    gap: 5,
    flexShrink: 0,
  },
  closeBtn: {
    background: 'transparent',
    border: 'none',
    color: 'var(--text-sub)',
    padding: 4,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
};
