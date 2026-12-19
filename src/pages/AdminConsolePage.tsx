import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Database, RefreshCw } from 'lucide-react';
import { useLar } from '../context/LarContext';
import { apiFetchJson, publicFetchJson } from '../services/apiClient';

interface DbHealthState {
  configured: boolean;
  connected: boolean;
  driver: string;
  tablesCount: number;
  tables: string[];
  migration?: {
    migrated: boolean;
    ranAt: string | null;
    seededStructures: number;
    error: string | null;
  } | null;
}

export const AdminConsolePage: React.FC = () => {
  const { appState, pendingSyncItems, isOnline, syncNow } = useLar();
  const [dbHealth, setDbHealth] = useState<DbHealthState | null>(null);
  const [checkingDb, setCheckingDb] = useState(false);
  const [migratingDb, setMigratingDb] = useState(false);
  const [dbNotice, setDbNotice] = useState<string | null>(null);

  const loadDbHealth = useCallback(async () => {
    setCheckingDb(true);
    try {
      const res = await publicFetchJson<{ database: DbHealthState }>('/api/health');
      if (res.ok && res.data?.database) {
        setDbHealth(res.data.database);
      }
    } finally {
      setCheckingDb(false);
    }
  }, []);

  useEffect(() => {
    void loadDbHealth();
  }, [loadDbHealth]);

  const handleRunMigration = async () => {
    setMigratingDb(true);
    setDbNotice(null);
    try {
      const res = await apiFetchJson<{
        migrated: boolean;
        driver: string;
        tablesCount: number;
        tables: string[];
        seededStructures: number;
        ranAt?: string;
        error?: string;
      }>('/api/admin/db-migrate', { method: 'POST' });
      if (res.ok && res.data) {
        setDbNotice(
          `Migrazione Neon completata: ${res.data.tablesCount} tabelle collegate con Foreign Key e indici (${res.data.driver}).`
        );
        await loadDbHealth();
      } else {
        setDbNotice(
          res.error ||
            'Accedi con un account Admin Firebase reale per lanciare la creazione tabelle su Neon.'
        );
      }
    } finally {
      setMigratingDb(false);
    }
  };

  const activeCount = appState.agriturismi.filter((a) => a.status === 'attivo').length;
  const totalRevenue = appState.agriturismi.reduce((acc, a) => acc + a.monthlyRevenueEur, 0);
  const collectedFees = appState.agriturismi
    .filter((a) => a.feePaid)
    .reduce((acc, a) => acc + a.annualFeeEur, 0);
  const totalFees = appState.agriturismi.reduce((acc, a) => acc + a.annualFeeEur, 0);

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 border-b border-[#e4dfd5] pb-5 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-medium text-[#b85d3b]">
            Amministrazione Consortile · San Giorgio di Piano (BO)
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-[#1f261e]">
            Regia Centrale L.A.R. Emilia-Romagna
          </h1>
          <p className="mt-1 text-sm text-[#596157]">
            Visione integrale su strutture associate, flussi finanziari aggregati, quote consortili e sincronizzazione dei terminali in campo.
          </p>
        </div>
        {isOnline && pendingSyncItems.length > 0 && (
          <button
            type="button"
            onClick={syncNow}
            className="inline-flex items-center gap-2 rounded-lg bg-[#2e5a27] px-4 py-2 text-xs font-medium text-[#faf8f5] whitespace-nowrap shrink-0"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Sincronizza coda ({pendingSyncItems.length})
          </button>
        )}
      </div>

      {/* 4 KPI Consortili */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-[#e4dfd5] bg-white p-5">
          <p className="text-xs text-[#596157]">Strutture attive in rete</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#2e5a27]">
            {activeCount} / {appState.agriturismi.length}
          </p>
          <p className="mt-1 text-xs text-[#596157]">Emilia-Romagna</p>
        </div>

        <div className="rounded-xl border border-[#e4dfd5] bg-white p-5">
          <p className="text-xs text-[#596157]">Fatturato aggregato rete</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#1f261e]">
            € {totalRevenue.toLocaleString('it-IT')}
          </p>
          <p className="mt-1 text-xs text-[#596157]">Mese corrente</p>
        </div>

        <div className="rounded-xl border border-[#e4dfd5] bg-white p-5">
          <p className="text-xs text-[#596157]">Quote associative incassate</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#1f261e]">
            € {collectedFees.toLocaleString('it-IT')}
          </p>
          <p className="mt-1 text-xs tabular-nums text-[#596157]">
            Su € {totalFees.toLocaleString('it-IT')} previsti
          </p>
        </div>

        <div className="rounded-xl border border-[#e4dfd5] bg-white p-5">
          <p className="text-xs text-[#596157]">Operazioni in coda offline</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#b85d3b]">
            {pendingSyncItems.length}
          </p>
          <p className="mt-1 text-xs text-[#596157]">Tag SW: lar-sync-queue</p>
        </div>
      </section>

      {/* Stato Database Neon PostgreSQL */}
      <section className="rounded-2xl border border-[#e4dfd5] bg-white p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e4dfd5] pb-3">
          <div className="flex items-center gap-2.5">
            <Database className="h-5 w-5 text-[#2e5a27]" />
            <div>
              <h2 className="font-serif text-xl font-semibold text-[#1f261e]">
                Database Neon PostgreSQL ({dbHealth?.tablesCount ?? 0} tabelle attive)
              </h2>
              <p className="text-xs text-[#596157]">
                Schema relazionale completo (`001_init.sql`, `002_lar_modules.sql`, `003_relational_schema.sql`) con Foreign Key e indici.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={checkingDb}
              onClick={() => void loadDbHealth()}
              className="rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-1.5 text-xs font-medium text-[#1f261e] hover:bg-[#f3efe8] disabled:opacity-50"
            >
              {checkingDb ? 'Verifica...' : 'Aggiorna Stato'}
            </button>
            <button
              type="button"
              disabled={migratingDb}
              onClick={() => void handleRunMigration()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#2e5a27] px-3.5 py-1.5 text-xs font-medium text-[#faf8f5] hover:bg-[#22441c] disabled:opacity-50"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              {migratingDb ? 'Creazione tabelle...' : 'Verifica & Crea Tabelle Neon'}
            </button>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-3 text-xs">
          <div className="rounded-xl border border-[#e4dfd5] bg-[#faf8f5] p-3.5">
            <p className="text-[#596157]">Variabile `DATABASE_URL`</p>
            <p className={`mt-1 font-semibold ${dbHealth?.configured ? 'text-[#2e5a27]' : 'text-[#b85d3b]'}`}>
              {dbHealth === null ? 'Controllo...' : dbHealth.configured ? 'Configurata' : 'Non rilevata'}
            </p>
          </div>
          <div className="rounded-xl border border-[#e4dfd5] bg-[#faf8f5] p-3.5">
            <p className="text-[#596157]">Connessione Neon</p>
            <p className={`mt-1 font-semibold ${dbHealth?.connected ? 'text-[#2e5a27]' : 'text-[#b85d3b]'}`}>
              {dbHealth === null
                ? 'Controllo...'
                : dbHealth.connected
                  ? `Attiva (${dbHealth.driver})`
                  : 'Non connessa'}
            </p>
          </div>
          <div className="rounded-xl border border-[#e4dfd5] bg-[#faf8f5] p-3.5">
            <p className="text-[#596157]">Ultima migrazione server</p>
            <p className="mt-1 font-mono font-medium text-[#1f261e]">
              {dbHealth?.migration?.ranAt
                ? new Date(dbHealth.migration.ranAt).toLocaleString('it-IT')
                : 'Avvio automatico al boot'}
            </p>
          </div>
        </div>

        {dbNotice && (
          <p className="rounded-lg bg-[#eef3ec] px-3.5 py-2 text-xs font-medium text-[#2e5a27]">
            {dbNotice}
          </p>
        )}

        {dbHealth?.tables && dbHealth.tables.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-1">
            {dbHealth.tables.map((t) => (
              <span
                key={t}
                className="rounded border border-[#e4dfd5] bg-[#faf8f5] px-2 py-0.5 font-mono text-[11px] text-[#1f261e]"
              >
                {t}
              </span>
            ))}
          </div>
        )}
      </section>

      {/* Registro Coda Background Sync */}
      <section className="rounded-2xl border border-[#e4dfd5] bg-white">
        <div className="border-b border-[#e4dfd5] px-6 py-4">
          <h2 className="font-serif text-xl font-semibold text-[#1f261e]">
            Registro Background Sync (lar-sync-queue)
          </h2>
          <p className="mt-0.5 text-xs text-[#596157]">
            Tracciamento delle operazioni generate dai dispositivi in modalità Campagna/Cantina e sincronizzate al ritorno della connettività.
          </p>
        </div>
        {appState.syncQueue.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#596157]">
            Nessuna operazione accodata offline finora. Attiva la simulazione «Modalità Offline (Campagna/Cantina)» dall’intestazione per testare l’accodamento in tempo reale.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#e4dfd5] bg-[#faf8f5] text-xs text-[#596157]">
                <tr>
                  <th className="px-6 py-3 font-medium">ID Evento</th>
                  <th className="px-6 py-3 font-medium">Azione</th>
                  <th className="px-6 py-3 font-medium">Dettaglio</th>
                  <th className="px-6 py-3 font-medium">Operatore</th>
                  <th className="px-6 py-3 font-medium">Stato</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e4dfd5]">
                {appState.syncQueue.map((item) => (
                  <tr key={item.id}>
                    <td className="px-6 py-3 font-mono text-xs text-[#1f261e]">{item.id}</td>
                    <td className="px-6 py-3 font-mono text-xs text-[#596157]">{item.action}</td>
                    <td className="px-6 py-3 text-xs text-[#1f261e]">{item.summary}</td>
                    <td className="px-6 py-3 text-xs text-[#596157]">{item.actorName}</td>
                    <td className="px-6 py-3 text-xs font-semibold">
                      <span
                        className={
                          item.status === 'sincronizzato' ? 'text-[#2e5a27]' : 'text-[#b85d3b]'
                        }
                      >
                        {item.status === 'sincronizzato' ? 'Sincronizzato' : 'In coda'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
