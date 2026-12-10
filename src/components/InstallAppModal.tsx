import React from 'react';
import { CheckCircle2, PlusSquare, Share, Smartphone, X } from 'lucide-react';

interface InstallAppModalProps {
  isOpen: boolean;
  onClose: () => void;
  isInstalled: boolean;
  isIOS: boolean;
}

export const InstallAppModal: React.FC<InstallAppModalProps> = ({
  isOpen,
  onClose,
  isInstalled,
  isIOS,
}) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1f261e]/55 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="install-modal-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-[#e4dfd5] bg-[#faf8f5] p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4 border-b border-[#e4dfd5] pb-4">
          <div>
            <p className="text-xs font-medium text-[#b85d3b]">
              L.A.R. Smart Network · Applicazione Web Progressiva
            </p>
            <h2
              id="install-modal-title"
              className="mt-1 font-serif text-xl font-semibold text-[#1f261e]"
            >
              {isInstalled
                ? 'App già installata sul dispositivo'
                : isIOS
                  ? 'Installa su iPhone o iPad'
                  : 'Installa L.A.R. Smart Network'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Chiudi finestra installazione"
            className="rounded-lg p-2 text-[#596157] transition-colors hover:bg-[#f3efe8] hover:text-[#1f261e] focus-visible:outline-2 focus-visible:outline-[#2e5a27]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {isInstalled ? (
          <div className="mt-5 space-y-4">
            <div className="flex items-start gap-3 rounded-xl border border-[#2e5a27]/25 bg-[#eef3ec] p-4">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#2e5a27]" />
              <div className="text-sm leading-relaxed text-[#1f261e]">
                <p className="font-semibold text-[#2e5a27]">
                  L.A.R. Smart Network è già attiva in modalità autonoma.
                </p>
                <p className="mt-1 text-[#465144]">
                  L’applicazione è installata nella schermata Home o nel launcher del sistema con supporto offline per campagna e cantina.
                </p>
              </div>
            </div>
          </div>
        ) : isIOS ? (
          <div className="mt-5 space-y-4">
            <p className="text-sm leading-relaxed text-[#596157]">
              Su iOS e iPadOS Safari richiede il salvataggio manuale sulla schermata Home per abilitare la modalità autonoma senza barra del browser:
            </p>
            <ol className="space-y-3">
              <li className="flex items-start gap-3 rounded-xl border border-[#e4dfd5] bg-white p-3.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#eef3ec] text-[#2e5a27]">
                  <Share className="h-4 w-4" />
                </span>
                <div className="text-sm text-[#1f261e]">
                  <span className="font-semibold">1. Tocca Condividi</span>
                  <p className="mt-0.5 text-xs text-[#596157]">
                    Premi l’icona quadrata con freccia verso l’alto nella barra inferiore o superiore di Safari.
                  </p>
                </div>
              </li>
              <li className="flex items-start gap-3 rounded-xl border border-[#e4dfd5] bg-white p-3.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#f9efe9] text-[#b85d3b]">
                  <PlusSquare className="h-4 w-4" />
                </span>
                <div className="text-sm text-[#1f261e]">
                  <span className="font-semibold">2. Aggiungi alla schermata Home</span>
                  <p className="mt-0.5 text-xs text-[#596157]">
                    Scorri il foglio delle azioni e seleziona <strong>Aggiungi alla schermata Home</strong>, poi conferma su <strong>Aggiungi</strong>.
                  </p>
                </div>
              </li>
            </ol>
          </div>
        ) : (
          <div className="mt-5 space-y-4">
            <div className="flex items-start gap-3 rounded-xl border border-[#e4dfd5] bg-white p-4">
              <Smartphone className="mt-0.5 h-5 w-5 shrink-0 text-[#2e5a27]" />
              <div className="text-sm leading-relaxed text-[#1f261e]">
                <p className="font-semibold">Installazione dal browser</p>
                <p className="mt-1 text-[#596157]">
                  Se il prompt automatico non è apparso (ad esempio in modalità anteprima o su browser senza supporto nativo), apri il menu del browser (tre puntini o icona installa nella barra indirizzi) e seleziona{' '}
                  <strong>Installa L.A.R. Smart Network</strong>.
                </p>
              </div>
            </div>
          </div>
        )}

        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-[#2e5a27] px-5 py-2.5 text-sm font-medium text-[#faf8f5] transition-colors hover:bg-[#22441c] focus-visible:outline-2 focus-visible:outline-[#2e5a27]"
          >
            Ho capito
          </button>
        </div>
      </div>
    </div>
  );
};
