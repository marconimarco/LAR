import React, { useState } from 'react';
import { Download, Menu, RefreshCw, Siren, Wifi, WifiOff } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useLar } from '../context/LarContext';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { EmergencyPanicModal } from './EmergencyPanicModal';
import { InstallAppModal } from './InstallAppModal';

interface HeaderProps {
  onOpenMobileMenu: () => void;
}

export const Header: React.FC<HeaderProps> = ({ onOpenMobileMenu }) => {
  const {
    activeProfile,
    isOnline,
    simulatedOffline,
    toggleSimulatedOffline,
    pendingSyncItems,
    persistenceNotice,
    syncNow,
    lastSyncAt,
  } = useLar();
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showInstallModal, setShowInstallModal] = useState(false);
  const [showEmergencyModal, setShowEmergencyModal] = useState(false);
  const [showNetworkPopover, setShowNetworkPopover] = useState(false);

  const handleInstallClick = async () => {
    if (isInstalled) {
      setShowInstallModal(true);
      return;
    }
    if (isInstallable) {
      const outcome = await install();
      if (outcome === 'unavailable') {
        setShowInstallModal(true);
      }
      return;
    }
    setShowInstallModal(true);
  };

  const queueCount = pendingSyncItems.length;

  return (
    <>
      <header className="fixed inset-x-0 top-0 z-40 h-16 border-b border-[#e4dfd5] bg-[#faf8f5]/95 backdrop-blur-sm">
        <div className="mx-auto flex h-full max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6">
          {/* Zona 1: Menu mobile + Logo testuale */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onOpenMobileMenu}
              aria-label="Apri menu di navigazione"
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#e4dfd5] bg-white text-[#1f261e] transition-colors hover:bg-[#f3efe8] lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <Link
              to="/"
              className="font-serif text-lg font-semibold tracking-tight text-[#2e5a27] whitespace-nowrap shrink-0 sm:text-xl"
            >
              L.A.R. Smart Network
            </Link>
          </div>

          {/* Zona 2 & 3: Badge stato connessione/coda + Pulsante Scarica l'App */}
          <div className="flex items-center gap-3 shrink-0">
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowNetworkPopover((prev) => !prev)}
                aria-expanded={showNetworkPopover}
                className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  isOnline
                    ? 'border-[#2e5a27]/25 bg-[#eef3ec] text-[#2e5a27] hover:bg-[#e3ece0]'
                    : 'border-[#b85d3b]/35 bg-[#f9efe9] text-[#94482c] hover:bg-[#f3e3da]'
                }`}
              >
                {isOnline ? (
                  <Wifi className="h-3.5 w-3.5 shrink-0" />
                ) : (
                  <WifiOff className="h-3.5 w-3.5 shrink-0" />
                )}
                <span className="hidden sm:inline">
                  {isOnline ? 'Online' : 'Modalità Offline (Campagna/Cantina)'}
                </span>
                <span className="sm:hidden">{isOnline ? 'Online' : 'Offline'}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  {queueCount} in coda
                </span>
              </button>

              {showNetworkPopover && (
                <div className="absolute right-0 mt-2 w-80 rounded-xl border border-[#e4dfd5] bg-white p-4 shadow-lg z-50">
                  <div className="flex items-center justify-between border-b border-[#e4dfd5] pb-2.5">
                    <span className="text-xs font-semibold text-[#1f261e]">
                      Stato Sincronizzazione · lar-sync-queue
                    </span>
                    <span className="font-mono text-xs tabular-nums text-[#596157]">
                      {queueCount} in coda
                    </span>
                  </div>
                  <p className="mt-2.5 text-xs leading-relaxed text-[#596157]">
                    {persistenceNotice
                      ? `${persistenceNotice}. Le modifiche restano salvate sul dispositivo.`
                      : isOnline
                        ? 'Connessione attiva. Le operazioni vengono salvate in locale e sincronizzate immediatamente.'
                        : 'Modalità Offline (Campagna/Cantina) attiva: tutte le registrazioni restano nella coda sicura e partiranno al rientro del segnale.'}
                  </p>
                  {lastSyncAt && (
                    <p className="mt-1.5 font-mono text-[11px] text-[#596157] tabular-nums">
                      Ultimo sync: {new Date(lastSyncAt).toLocaleTimeString('it-IT')}
                    </p>
                  )}
                  <div className="mt-3 flex flex-col gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        toggleSimulatedOffline();
                      }}
                      className="w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-left text-xs font-medium text-[#1f261e] transition-colors hover:bg-[#f3efe8]"
                    >
                      {simulatedOffline
                        ? 'Disattiva simulazione Campagna/Cantina'
                        : 'Simula Modalità Offline (Campagna/Cantina)'}
                    </button>
                    {isOnline && queueCount > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          syncNow();
                          setShowNetworkPopover(false);
                        }}
                        className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#2e5a27] px-3 py-2 text-xs font-medium text-[#faf8f5] transition-colors hover:bg-[#22441c]"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        Sincronizza coda ora
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>

            {activeProfile.role !== 'guest' && (
              <button
                type="button"
                onClick={() => setShowEmergencyModal(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#8f2d1e] px-3 py-2 text-xs sm:text-sm font-semibold text-[#faf8f5] transition-colors hover:bg-[#722216] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#2e5a27]"
              >
                <Siren className="h-4 w-4 shrink-0" />
                <span className="hidden md:inline">Modalità Emergenza</span>
                <span className="md:hidden">Emergenza</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => void handleInstallClick()}
              className="inline-flex items-center gap-2 rounded-lg bg-[#b85d3b] px-4 py-2 text-xs sm:text-sm font-medium text-[#faf8f5] transition-colors hover:bg-[#94482c] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#2e5a27]"
            >
              <Download className="h-4 w-4 shrink-0" />
              <span>{isInstalled ? 'App Installata' : "Scarica l'App"}</span>
            </button>
          </div>
        </div>
      </header>

      <InstallAppModal
        isOpen={showInstallModal}
        onClose={() => setShowInstallModal(false)}
        isInstalled={isInstalled}
        isIOS={isIOS}
      />

      <EmergencyPanicModal
        isOpen={showEmergencyModal}
        onClose={() => setShowEmergencyModal(false)}
      />
    </>
  );
};
