import React, {useState} from 'react';
import {Download, Share, Smartphone, WifiOff, X} from 'lucide-react';
import {useOnlineStatus} from '../hooks/useOnlineStatus';
import {usePWAInstall} from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC<{compact?: boolean}> = ({
  compact = false,
}) => {
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return compact ? null : (
      <span className="text-xs font-semibold text-[#00B875]">
        Installed as App
      </span>
    );
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="inline-flex items-center gap-2 rounded-xl bg-[#00B875] px-3.5 py-2 text-xs font-bold text-white hover:brightness-105 active:scale-[0.98] transition whitespace-nowrap shrink-0"
      >
        <Download className="w-4 h-4" />
        <span>Install OPay App</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#E7FBF2] px-3 py-2 text-xs font-semibold text-[#008A54] hover:bg-[#D5F5E7] transition whitespace-nowrap shrink-0"
        >
          <Smartphone className="w-3.5 h-3.5 text-[#00B875]" />
          <span>Add to Home Screen</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
            <div className="w-full max-w-sm rounded-2xl bg-white border border-zinc-200 p-5 text-[#111827] shadow-2xl">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-base font-bold">Install on iPhone / iPad</h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Close iOS install instructions"
                  className="p-1.5 rounded-lg text-zinc-500 hover:bg-zinc-100"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <ol className="space-y-2.5 text-sm text-zinc-600">
                <li className="flex items-start gap-2">
                  <span className="font-bold text-[#00B875]">1.</span>
                  <span>
                    Tap the <strong className="text-[#111827] inline-flex items-center gap-1"><Share className="w-3.5 h-3.5" /> Share</strong> button in Safari&apos;s toolbar.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-bold text-[#00B875]">2.</span>
                  <span>
                    Scroll down and select <strong className="text-[#111827]">Add to Home Screen</strong>.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-bold text-[#00B875]">3.</span>
                  <span>
                    Tap <strong className="text-[#111827]">Add</strong> to launch OPay in standalone mode.
                  </span>
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full rounded-full bg-[#00B875] py-2.5 text-sm font-bold text-white"
              >
                Got It
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setShowIOSGuide(true)}
        className="inline-flex items-center gap-1.5 rounded-xl bg-[#E7FBF2] px-3 py-2 text-xs font-semibold text-[#008A54] hover:bg-[#D5F5E7] transition whitespace-nowrap shrink-0"
      >
        <Download className="w-3.5 h-3.5 text-[#00B875]" />
        <span>Install PWA Guide</span>
      </button>

      {showIOSGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl bg-white border border-zinc-200 p-5 text-[#111827] shadow-2xl">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-base font-bold">Install OPay PWA</h3>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                aria-label="Close PWA install guide"
                className="p-1.5 rounded-lg text-zinc-500 hover:bg-zinc-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-zinc-600 leading-relaxed mb-3">
              This app includes a Web App Manifest and offline Service Worker.
            </p>
            <ul className="space-y-2 text-xs text-zinc-600">
              <li>
                <strong className="text-[#111827]">Android / Desktop Chrome:</strong> Click the install icon in the browser address bar or choose &ldquo;Install app&rdquo; in the menu.
              </li>
              <li>
                <strong className="text-[#111827]">iPhone Safari:</strong> Tap Share &rarr; Add to Home Screen.
              </li>
            </ul>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="mt-4 w-full rounded-full bg-[#00B875] py-2.5 text-sm font-bold text-white"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;
  return (
    <div
      role="status"
      className="bg-amber-50 border-b border-amber-200 px-3 py-1.5 text-[11px] font-medium text-amber-800 flex items-center justify-center gap-2"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>Offline Mode — Secure local storage active</span>
    </div>
  );
};
