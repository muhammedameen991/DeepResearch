import React, { useState } from 'react';
import { Download, X } from 'lucide-react';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import { useToast } from '../../hooks/useToast';

export const PWAInstallButton: React.FC<{ variant?: 'compact' | 'full' }> = ({
  variant = 'compact',
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const { notify } = useToast();

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={async () => {
          const accepted = await install();
          if (accepted) {
            notify('DeepResearch installed to your device.', 'success');
          }
        }}
        className={`inline-flex items-center gap-2 rounded-lg border border-[var(--dr-border)] bg-[var(--dr-card)] hover:bg-[var(--dr-sidebar)] text-[var(--dr-text)] font-medium transition-colors whitespace-nowrap shrink-0 ${
          variant === 'full' ? 'px-4 py-2 text-sm w-full justify-center' : 'px-3 py-1.5 text-xs'
        }`}
      >
        <Download className="w-3.5 h-3.5 text-[var(--dr-accent)]" />
        <span>Install App</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={`inline-flex items-center gap-2 rounded-lg border border-[var(--dr-border)] bg-[var(--dr-card)] hover:bg-[var(--dr-sidebar)] text-[var(--dr-text)] font-medium transition-colors whitespace-nowrap shrink-0 ${
            variant === 'full' ? 'px-4 py-2 text-sm w-full justify-center' : 'px-3 py-1.5 text-xs'
          }`}
        >
          <Download className="w-3.5 h-3.5 text-[var(--dr-accent)]" />
          <span>Install on iOS</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
            <div className="w-full max-w-sm rounded-xl border border-[var(--dr-border)] bg-[var(--dr-card)] p-6 shadow-xl">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-semibold text-[var(--dr-text)]">
                  Install DeepResearch on iOS
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Close installation guide"
                  className="text-[var(--dr-secondary)] hover:text-[var(--dr-text)]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <ol className="mt-3 space-y-2 text-sm text-[var(--dr-secondary)] list-decimal pl-5">
                <li>Tap the Share icon in the Safari navigation toolbar.</li>
                <li>Scroll down and choose Add to Home Screen.</li>
                <li>Confirm to launch DeepResearch in standalone offline mode.</li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full rounded-lg bg-[var(--dr-primary)] py-2 text-sm font-medium text-white hover:opacity-90 transition-opacity"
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
