import React, { useState } from 'react';
import { Download, Smartphone, CheckCircle2 } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return (
      <div className="flex items-center gap-2 text-sm text-emerald-600 dark:text-emerald-400">
        <CheckCircle2 className="h-4 w-4 shrink-0" />
        <span>Uygulama cihazınızda kurulu (Tam ekran modunda).</span>
      </div>
    );
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-sky-500 px-5 text-sm font-semibold text-slate-950 transition-colors hover:bg-sky-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
      >
        <Download className="h-4 w-4" />
        <span>Ana Ekrana / Uygulama Olarak Kur</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <div className="flex flex-col gap-2">
        <button
          type="button"
          onClick={() => setShowIOSGuide((v) => !v)}
          className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-slate-300 px-4 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:text-slate-100 dark:hover:bg-slate-800"
        >
          <Smartphone className="h-4 w-4" />
          <span>iPhone / iPad’e Nasıl Kurulur?</span>
        </button>

        {showIOSGuide && (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm leading-relaxed text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
            <p>1. Safari alt çubuğundaki <strong>Paylaş</strong> düğmesine dokunun.</p>
            <p className="mt-1">2. Listede aşağı kaydırıp <strong>Ana Ekrana Ekle</strong> seçeneğine dokunun.</p>
          </div>
        )}
      </div>
    );
  }

  return (
    <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
      Chrome veya Edge tarayıcı menüsünden <strong>“Ana ekrana ekle”</strong> veya <strong>“Uygulamayı yükle”</strong> seçeneğiyle çevrimdışı tam ekran olarak kurabilirsiniz.
    </p>
  );
};
