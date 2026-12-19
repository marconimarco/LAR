/** Pagina Fidelity, Gift Card e adozioni rurali L.A.R. (`/fidelity-gift`). */
import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Award, Calendar, CheckCircle2, Gift, Info, MapPin } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { QRCodeBlock } from '../components/ui/QRCodeBlock';
import { useLar } from '../context/LarContext';
import {
  ITALIAN_REGIONS,
  ITALY_MAP_VIEWBOX,
  getProvinceInfo,
  getRegionById,
  getRegionForProvince,
  projectLatLng,
} from '../data/italyRegionsMap';
import type { GiftCard } from '../types/lar';
import { withBasePath } from '../utils/assetUrl';
import { getStructureCoords } from '../utils/quboSolver';

function extractGiftCode(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  try {
    if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
      const parsed = new URL(trimmed);
      const codeParam = parsed.searchParams.get('code');
      if (codeParam) return codeParam.trim().toUpperCase();
    }
  } catch {
    // Non è un URL completo
  }
  const upper = trimmed.toUpperCase();
  if (upper.startsWith('LAR-GIFT:')) {
    return (upper.split(':')[1] ?? upper).trim();
  }
  return upper;
}

type PeriodFilter = 'all' | 'month' | 'year';

export const FidelityGiftPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const { activeProfile, appState, issueGiftCard, redeemGiftCardToFidelity } = useLar();
  const isStaff = activeProfile.role === 'staff';
  const canIssueGiftCard = activeProfile.role === 'admin' || activeProfile.role === 'member';
  const isMemberLocked = activeProfile.role === 'member' && Boolean(activeProfile.structureId);

  const [issuerStructureId, setIssuerStructureId] = useState<string>(
    activeProfile.structureId ?? appState.agriturismi[0]?.id ?? 'agri-podere-sg'
  );
  const [amountEur, setAmountEur] = useState(100);
  const [recipientName, setRecipientName] = useState('');
  const [senderName, setSenderName] = useState(activeProfile.fullName);
  const [message, setMessage] = useState('Buon soggiorno autentico nella rete L.A.R.!');
  const [giftFeedback, setGiftFeedback] = useState<string | null>(null);
  const [lastIssuedGiftCard, setLastIssuedGiftCard] = useState<GiftCard | null>(null);

  const [redeemCode, setRedeemCode] = useState<string>(() => searchParams.get('code') ?? '');
  const [redeemStatus, setRedeemStatus] = useState<{ ok: boolean; message: string } | null>(
    null
  );

  // Filtri Mappa Italia & Periodo per Staff L.A.R.
  const [mapRegionId, setMapRegionId] = useState<string | null>(null);
  const [mapProvince, setMapProvince] = useState<string>('ALL');
  const [mapAgriturismoId, setMapAgriturismoId] = useState<string>('ALL');
  const [periodFilter, setPeriodFilter] = useState<PeriodFilter>('all');

  useEffect(() => {
    if (activeProfile.structureId) {
      setIssuerStructureId(activeProfile.structureId);
    }
  }, [activeProfile.structureId]);

  useEffect(() => {
    const paramCode = searchParams.get('code');
    if (paramCode) {
      setRedeemCode(paramCode.trim().toUpperCase());
    }
  }, [searchParams]);

  useEffect(() => {
    setSenderName(activeProfile.fullName);
  }, [activeProfile.fullName]);

  const resolveCardRegionId = (gc: GiftCard): string => {
    const linkedFarm =
      (gc.agriturismoId ? appState.agriturismi.find((a) => a.id === gc.agriturismoId) : undefined) ??
      appState.agriturismi.find((a) => gc.senderName.toLowerCase().includes(a.name.toLowerCase()));
    const prov = gc.province ?? linkedFarm?.province ?? 'BO';
    const reg = getRegionForProvince(prov);
    if (reg) return reg.id;
    const byName = gc.region ?? linkedFarm?.region;
    if (byName) {
      const matched = ITALIAN_REGIONS.find(
        (r) => r.name.toLowerCase() === byName.trim().toLowerCase()
      );
      if (matched) return matched.id;
    }
    return 'emilia-romagna';
  };

  const resolveCardProvince = (gc: GiftCard): string => {
    if (gc.province) return gc.province;
    const linkedFarm =
      (gc.agriturismoId ? appState.agriturismi.find((a) => a.id === gc.agriturismoId) : undefined) ??
      appState.agriturismi.find((a) => gc.senderName.toLowerCase().includes(a.name.toLowerCase()));
    return linkedFarm?.province ?? 'BO';
  };

  const resolveCardFarmId = (gc: GiftCard): string | null => {
    if (gc.agriturismoId) return gc.agriturismoId;
    const linked = appState.agriturismi.find((a) =>
      gc.senderName.toLowerCase().includes(a.name.toLowerCase())
    );
    return linked?.id ?? null;
  };

  const activeRegion = useMemo(
    () => (mapRegionId ? getRegionById(mapRegionId) ?? null : null),
    [mapRegionId]
  );

  const staffFilteredGiftCards = useMemo(() => {
    const nowMs = Date.now();
    return appState.giftCards.filter((gc) => {
      if (periodFilter !== 'all') {
        const createdMs = new Date(gc.createdAt).getTime();
        const maxDays = periodFilter === 'month' ? 31 : 366;
        if (!Number.isNaN(createdMs) && nowMs - createdMs > maxDays * 86400000) {
          return false;
        }
      }
      if (mapRegionId && resolveCardRegionId(gc) !== mapRegionId) return false;
      if (mapProvince !== 'ALL' && resolveCardProvince(gc) !== mapProvince) return false;
      if (mapAgriturismoId !== 'ALL' && resolveCardFarmId(gc) !== mapAgriturismoId) return false;
      return true;
    });
  }, [appState.agriturismi, appState.giftCards, mapAgriturismoId, mapProvince, mapRegionId, periodFilter]);

  const cardsCountByRegion = useMemo(() => {
    const map = new Map<string, number>();
    appState.giftCards.forEach((gc) => {
      const regId = resolveCardRegionId(gc);
      map.set(regId, (map.get(regId) ?? 0) + 1);
    });
    return map;
  }, [appState.agriturismi, appState.giftCards]);

  const staffGiftStats = useMemo(() => {
    const totalCount = staffFilteredGiftCards.length;
    const totalIssuedEur = staffFilteredGiftCards.reduce((sum, gc) => sum + gc.amountEur, 0);
    const totalRemainingEur = staffFilteredGiftCards.reduce((sum, gc) => sum + gc.remainingEur, 0);
    return { totalCount, totalIssuedEur, totalRemainingEur };
  }, [staffFilteredGiftCards]);

  const handleIssueGiftCard = (event: React.FormEvent) => {
    event.preventDefault();
    if (!canIssueGiftCard || !recipientName.trim()) return;
    const selectedFarm = appState.agriturismi.find((a) => a.id === issuerStructureId);
    const issued = issueGiftCard({
      amountEur,
      recipientName: recipientName.trim(),
      senderName: senderName.trim() || selectedFarm?.name || activeProfile.fullName,
      agriturismoId: selectedFarm?.id,
      message: message.trim(),
    });
    setRecipientName('');
    setLastIssuedGiftCard(issued);
    setGiftFeedback(
      `Gift Card ${issued.code} da € ${issued.amountEur} emessa per ${issued.recipientName}. È subito visibile e pronta per il riscatto anche nell’account dell’ospite.`
    );
  };

  const handleRedeem = (event: React.FormEvent) => {
    event.preventDefault();
    const extracted = extractGiftCode(redeemCode);
    if (!extracted) {
      setRedeemStatus({
        ok: false,
        message: 'Inserisci un codice Gift Card valido prima di convertire il saldo.',
      });
      return;
    }
    const res = redeemGiftCardToFidelity(extracted);
    setRedeemStatus(res);
    if (res.ok) {
      setRedeemCode('');
    }
  };

  if (isStaff) {
    return (
      <div className="space-y-8">
        <div className="flex flex-col justify-between gap-4 border-b border-[#e4dfd5] pb-5 lg:flex-row lg:items-end">
          <div>
            <p className="text-xs font-medium text-[#b85d3b]">
              Monitoraggio Consortile · Sola Lettura Staff L.A.R.
            </p>
            <h1 className="mt-1 font-serif text-3xl font-semibold text-[#1f261e]">
              Analitica Gift Card Emesse in Italia
            </h1>
            <p className="mt-1 text-sm text-[#596157]">
              Esplora le Gift Card generate dagli agriturismi L.A.R. per regione, provincia, città o singola struttura e per arco temporale.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-[#e4dfd5] bg-white p-1 text-xs">
            {(
              [
                { id: 'all', label: 'Tutto il periodo' },
                { id: 'month', label: 'Ultimo mese' },
                { id: 'year', label: 'Ultimo anno' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setPeriodFilter(opt.id)}
                className={`rounded-lg px-3 py-1.5 font-medium whitespace-nowrap ${
                  periodFilter === opt.id
                    ? 'bg-[#2e5a27] text-[#faf8f5]'
                    : 'text-[#596157] hover:bg-[#faf8f5]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* KPI Analitica Gift Card */}
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-[#e4dfd5] bg-white p-5">
            <p className="text-xs font-medium text-[#596157]">Gift Card nel Filtro</p>
            <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#2e5a27]">
              {staffGiftStats.totalCount}
            </p>
            <p className="mt-1 text-xs text-[#596157]">
              {activeRegion ? activeRegion.name : 'Tutta l’Italia'}
            </p>
          </div>
          <div className="rounded-2xl border border-[#e4dfd5] bg-white p-5">
            <p className="text-xs font-medium text-[#596157]">Valore Totale Emesso</p>
            <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#1f261e]">
              € {staffGiftStats.totalIssuedEur.toLocaleString('it-IT')}
            </p>
            <p className="mt-1 text-xs text-[#596157]">Valore nominale generato</p>
          </div>
          <div className="rounded-2xl border border-[#e4dfd5] bg-white p-5">
            <p className="text-xs font-medium text-[#596157]">Credito Ancora Spendibile</p>
            <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#b85d3b]">
              € {staffGiftStats.totalRemainingEur.toLocaleString('it-IT')}
            </p>
            <p className="mt-1 text-xs text-[#596157]">In attesa di utilizzo ospiti</p>
          </div>
        </div>

        {/* Mappa Italia + Filtri Territoriali + Tabella Gift Card */}
        <div className="grid gap-6 lg:grid-cols-12 items-start">
          <section className="rounded-2xl border border-[#e4dfd5] bg-white p-5 space-y-4 lg:col-span-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e4dfd5] pb-3">
              <div className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-[#2e5a27]" />
                <h2 className="font-serif text-base font-semibold text-[#1f261e]">
                  Mappa Italia Gift Card
                </h2>
              </div>
              {activeRegion && (
                <button
                  type="button"
                  onClick={() => {
                    setMapRegionId(null);
                    setMapProvince('ALL');
                    setMapAgriturismoId('ALL');
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#2e5a27]/30 bg-[#eef3ec] px-2.5 py-1 text-xs font-medium text-[#2e5a27]"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Italia
                </button>
              )}
            </div>

            <div className="grid gap-2 sm:grid-cols-2">
              <select
                aria-label="Filtra regione Gift Card"
                value={mapRegionId ?? 'ALL'}
                onChange={(e) => {
                  const val = e.target.value;
                  setMapRegionId(val === 'ALL' ? null : val);
                  setMapProvince('ALL');
                  setMapAgriturismoId('ALL');
                }}
                className="rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-2.5 py-1.5 text-xs text-[#1f261e]"
              >
                <option value="ALL">Tutta l’Italia</option>
                {ITALIAN_REGIONS.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name} ({cardsCountByRegion.get(r.id) ?? 0})
                  </option>
                ))}
              </select>

              <select
                aria-label="Filtra agriturismo Gift Card"
                value={mapAgriturismoId}
                onChange={(e) => setMapAgriturismoId(e.target.value)}
                className="rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-2.5 py-1.5 text-xs text-[#1f261e]"
              >
                <option value="ALL">Tutti gli agriturismi</option>
                {appState.agriturismi.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} ({a.province})
                  </option>
                ))}
              </select>
            </div>

            {activeRegion && (
              <select
                aria-label="Filtra provincia Gift Card"
                value={mapProvince}
                onChange={(e) => setMapProvince(e.target.value)}
                className="w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-2.5 py-1.5 text-xs text-[#1f261e]"
              >
                <option value="ALL">Tutte le province ({activeRegion.name})</option>
                {activeRegion.provinces.map((p) => (
                  <option key={p.code} value={p.code}>
                    {p.name} ({p.code})
                  </option>
                ))}
              </select>
            )}

            <div className="overflow-hidden rounded-xl border border-[#e4dfd5] bg-[#f7f4ee] p-3">
              <svg
                viewBox={activeRegion ? activeRegion.zoomViewBox : ITALY_MAP_VIEWBOX}
                preserveAspectRatio="xMidYMid meet"
                className="h-72 w-full"
                role="img"
                aria-label="Distribuzione geografica Gift Card in Italia"
              >
                {ITALIAN_REGIONS.map((reg) => {
                  const cnt = cardsCountByRegion.get(reg.id) ?? 0;
                  const isSel = activeRegion?.id === reg.id;
                  const scale = activeRegion ? activeRegion.zoomBox.width / 600 : 1;
                  return (
                    <path
                      key={reg.id}
                      d={reg.path}
                      fill={isSel ? '#e9f2e6' : cnt > 0 ? '#eef4ec' : '#ffffff'}
                      stroke={isSel ? '#2e5a27' : cnt > 0 ? '#6f8f69' : '#cfc7b8'}
                      strokeWidth={(isSel ? 2.2 : 1.1) * scale}
                      onClick={() => {
                        setMapRegionId(reg.id);
                        setMapProvince('ALL');
                      }}
                      className="cursor-pointer transition-colors hover:fill-[#dde8da]"
                    />
                  );
                })}
                {appState.agriturismi.map((farm) => {
                  const coords = getStructureCoords(farm);
                  const pt = projectLatLng(coords.lat, coords.lng);
                  const scale = activeRegion ? activeRegion.zoomBox.width / 600 : 1;
                  const hasCards = appState.giftCards.some(
                    (gc) => resolveCardFarmId(gc) === farm.id
                  );
                  return (
                    <circle
                      key={farm.id}
                      cx={pt.x}
                      cy={pt.y}
                      r={(mapAgriturismoId === farm.id ? 8.5 : hasCards ? 6.5 : 4.5) * scale}
                      fill={
                        mapAgriturismoId === farm.id
                          ? '#b85d3b'
                          : hasCards
                            ? '#2e5a27'
                            : '#9aa097'
                      }
                      stroke="#ffffff"
                      strokeWidth={1.6 * scale}
                      onClick={() => setMapAgriturismoId(farm.id)}
                      className="cursor-pointer"
                    />
                  );
                })}
              </svg>
            </div>
          </section>

          {/* Tabella Sola Lettura Gift Card Generate */}
          <section className="rounded-2xl border border-[#e4dfd5] bg-white lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e4dfd5] px-6 py-4">
              <div>
                <h2 className="font-serif text-xl font-semibold text-[#1f261e]">
                  Registro Gift Card Emesse ({staffFilteredGiftCards.length})
                </h2>
                <p className="text-xs text-[#596157]">
                  Elenco in sola lettura senza pulsanti di emissione, conversione o scaricamento.
                </p>
              </div>
              <Calendar className="h-4 w-4 text-[#596157]" />
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#e4dfd5] bg-[#faf8f5] text-[#596157]">
                  <tr>
                    <th className="px-5 py-3 font-medium">Data</th>
                    <th className="px-5 py-3 font-medium">Codice</th>
                    <th className="px-5 py-3 font-medium">Agriturismo / Area</th>
                    <th className="px-5 py-3 font-medium">Destinatario</th>
                    <th className="px-5 py-3 text-right font-medium">Valore</th>
                    <th className="px-5 py-3 font-medium">Stato</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e4dfd5]">
                  {staffFilteredGiftCards.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-5 py-6 text-center text-[#596157]">
                        Nessuna Gift Card emessa nell’area o periodo selezionato.
                      </td>
                    </tr>
                  ) : (
                    staffFilteredGiftCards.map((gc) => {
                      const prov = resolveCardProvince(gc);
                      const provInfo = getProvinceInfo(prov);
                      return (
                        <tr key={gc.id} className="hover:bg-[#faf8f5]">
                          <td className="px-5 py-3 font-mono tabular-nums text-[#596157] whitespace-nowrap">
                            {new Date(gc.createdAt).toLocaleDateString('it-IT')}
                          </td>
                          <td className="px-5 py-3 font-mono font-semibold text-[#b85d3b] whitespace-nowrap">
                            {gc.code}
                          </td>
                          <td className="px-5 py-3">
                            <p className="font-medium text-[#1f261e]">
                              {gc.agriturismoName ?? gc.senderName}
                            </p>
                            <p className="text-[11px] text-[#596157]">
                              {provInfo?.name ?? prov} · {gc.region ?? getRegionForProvince(prov)?.name ?? 'Italia'}
                            </p>
                          </td>
                          <td className="px-5 py-3 text-[#1f261e]">{gc.recipientName}</td>
                          <td className="px-5 py-3 text-right font-mono font-semibold tabular-nums text-[#1f261e] whitespace-nowrap">
                            € {gc.amountEur}
                          </td>
                          <td className="px-5 py-3 font-semibold whitespace-nowrap">
                            <span className={gc.remainingEur > 0 ? 'text-[#2e5a27]' : 'text-[#596157]'}>
                              {gc.remainingEur > 0
                                ? `Spendibile (€ ${gc.remainingEur})`
                                : 'Riscattata'}
                            </span>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="border-b border-[#e4dfd5] pb-5">
        <p className="text-xs font-medium text-[#b85d3b]">
          Vantaggi Circolari · Utilizzabili in tutte le strutture L.A.R. in Italia
        </p>
        <h1 className="mt-1 font-serif text-3xl font-semibold text-[#1f261e]">
          Passaporto Fidelity L.A.R. &amp; Gift Card
        </h1>
        <p className="mt-1 text-sm text-[#596157]">
          Accumula il 5% di cashback su prenotazioni dirette, acquisti in Bottega e adozioni rurali, oppure riscatta una Gift Card emessa dall’agriturismo o dal Consorzio.
        </p>
      </div>

      {/* Passaporto Fidelity */}
      <section className="grid items-center gap-6 rounded-2xl border border-[#2e5a27]/30 bg-white p-6 sm:p-8 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-8">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#2e5a27]">
            <Award className="h-4 w-4" />
            <span>Passaporto Fidelity L.A.R. · {appState.fidelity.tierLabel}</span>
          </div>
          <h2 className="font-serif text-2xl font-semibold text-[#1f261e]">
            Saldo cashback spendibile:{' '}
            <span className="font-mono tabular-nums text-[#2e5a27]">
              € {appState.fidelity.balanceEur.toFixed(2)}
            </span>
          </h2>
          <p className="font-mono text-xs text-[#596157]">
            Codice tessera digitale: {appState.fidelity.passportCode}
          </p>

          <form onSubmit={handleRedeem} className="mt-4 flex flex-col gap-2 pt-2 sm:flex-row">
            <input
              type="text"
              value={redeemCode}
              onChange={(e) => setRedeemCode(e.target.value)}
              placeholder="Inserisci il codice Gift Card ricevuto"
              aria-label="Codice Gift Card da riscattare"
              className="flex-1 rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 font-mono text-xs uppercase"
            />
            <button
              type="submit"
              disabled={!redeemCode.trim()}
              className="rounded-lg bg-[#2e5a27] px-4 py-2 text-xs font-medium text-[#faf8f5] hover:bg-[#22441c] disabled:opacity-50 whitespace-nowrap"
            >
              Converti Gift Card in saldo
            </button>
          </form>

          {redeemStatus && (
            <p
              className={`text-xs font-medium ${
                redeemStatus.ok ? 'text-[#2e5a27]' : 'text-[#b85d3b]'
              }`}
            >
              {redeemStatus.message}
            </p>
          )}
        </div>

        <div className="flex flex-col items-center lg:col-span-4 lg:items-end">
          <p className="mb-2 text-[11px] font-medium text-[#596157]">
            QR Tessera Personale Fidelity
          </p>
          <QRCodeBlock
            value={`${window.location.origin}${withBasePath('fidelity-gift')}`}
            size={160}
            label={appState.fidelity.passportCode}
            downloadFileName={`lar-fidelity-${appState.fidelity.passportCode}.png`}
          />
        </div>
      </section>

      <div className="grid gap-8 lg:grid-cols-12">
        {/* Emissione Gift Card (riservata ad Admin e Titolare Agriturismo) */}
        {canIssueGiftCard ? (
          <form
            onSubmit={handleIssueGiftCard}
            className="space-y-4 rounded-2xl border border-[#e4dfd5] bg-white p-6 lg:col-span-5"
          >
            <div className="flex items-center gap-2 border-b border-[#e4dfd5] pb-3">
              <Gift className="h-4 w-4 text-[#b85d3b]" />
              <h2 className="font-serif text-lg font-semibold text-[#1f261e]">
                Emetti una Gift Card L.A.R. (Titolare / Admin)
              </h2>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#1f261e]">
                Struttura emittente
              </label>
              <select
                value={issuerStructureId}
                disabled={isMemberLocked}
                onChange={(e) => setIssuerStructureId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-xs disabled:opacity-75"
              >
                {appState.agriturismi.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} ({a.province})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-4 gap-2">
              {[50, 100, 150, 250].map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setAmountEur(val)}
                  className={`rounded-lg border py-2 font-mono text-xs font-semibold tabular-nums ${
                    amountEur === val
                      ? 'border-[#2e5a27] bg-[#eef3ec] text-[#2e5a27]'
                      : 'border-[#e4dfd5] bg-[#faf8f5] text-[#596157]'
                  }`}
                >
                  € {val}
                </button>
              ))}
            </div>

            <div>
              <label className="block text-xs font-medium text-[#1f261e]">Destinatario</label>
              <input
                required
                type="text"
                value={recipientName}
                onChange={(e) => setRecipientName(e.target.value)}
                placeholder="Nome di chi riceve il regalo"
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#1f261e]">Mittente / Firma</label>
              <input
                required
                type="text"
                value={senderName}
                onChange={(e) => setSenderName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#1f261e]">Dedica personale</label>
              <textarea
                rows={2}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm"
              />
            </div>

            {giftFeedback && (
              <div className="flex items-start gap-2 rounded-lg bg-[#eef3ec] p-3 text-xs text-[#2e5a27]">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{giftFeedback}</span>
              </div>
            )}

            {lastIssuedGiftCard && (
              <div className="flex flex-col items-center gap-2 rounded-xl border border-[#2e5a27]/30 bg-[#faf8f5] p-4 text-center">
                <p className="text-xs font-semibold text-[#2e5a27]">
                  QR Code Univoco Nuova Gift Card (€ {lastIssuedGiftCard.amountEur})
                </p>
                <QRCodeBlock
                  key={lastIssuedGiftCard.id}
                  value={`${window.location.origin}${withBasePath(
                    `fidelity-gift?code=${encodeURIComponent(lastIssuedGiftCard.code)}`
                  )}`}
                  size={160}
                  label={lastIssuedGiftCard.code}
                  downloadFileName={`gift-card-${lastIssuedGiftCard.code}.png`}
                />
              </div>
            )}

            <button
              type="submit"
              className="w-full rounded-lg bg-[#b85d3b] px-4 py-2.5 text-xs font-medium text-[#faf8f5] hover:bg-[#94482c]"
            >
              Emetti Gift Card (€ {amountEur})
            </button>
          </form>
        ) : (
          <div className="space-y-4 rounded-2xl border border-[#e4dfd5] bg-white p-6 lg:col-span-5">
            <div className="flex items-center gap-2 border-b border-[#e4dfd5] pb-3">
              <Info className="h-4 w-4 text-[#2e5a27]" />
              <h2 className="font-serif text-lg font-semibold text-[#1f261e]">
                Come funzionano le Gift Card L.A.R.
              </h2>
            </div>
            <p className="text-xs leading-relaxed text-[#596157]">
              Le Gift Card vengono emesse dai titolari degli agriturismi associati o dalla sede consortile L.A.R. e risultano subito pronte anche nel tuo account.
            </p>
            <p className="text-xs leading-relaxed text-[#596157]">
              Seleziona «Usa per riscatto» su una Gift Card attiva qui a lato oppure inserisci il codice nella casella in alto per convertire il credito sul tuo Passaporto Fidelity.
            </p>
          </div>
        )}

        {/* Movimenti Fidelity & Gift Cards Attive */}
        <div className="space-y-6 lg:col-span-7">
          <div className="rounded-2xl border border-[#e4dfd5] bg-white p-6">
            <h3 className="font-serif text-lg font-semibold text-[#1f261e]">
              Movimenti Passaporto Fidelity
            </h3>
            <div className="mt-4 divide-y divide-[#e4dfd5]">
              {appState.fidelity.movements.slice(0, 6).map((mov) => (
                <div key={mov.id} className="flex items-center justify-between py-2.5 text-xs">
                  <div>
                    <p className="font-medium text-[#1f261e]">{mov.label}</p>
                    <p className="text-[#596157] tabular-nums">
                      {new Date(mov.createdAt).toLocaleDateString('it-IT')}
                    </p>
                  </div>
                  <span
                    className={`font-mono font-semibold tabular-nums ${
                      mov.kind === 'accredito' ? 'text-[#2e5a27]' : 'text-[#b85d3b]'
                    }`}
                  >
                    {mov.kind === 'accredito' ? '+' : '-'} € {mov.amountEur.toFixed(2)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-[#e4dfd5] bg-white p-6">
            <h3 className="font-serif text-lg font-semibold text-[#1f261e]">
              Gift Card emesse in rete
            </h3>
            <div className="mt-4 space-y-4">
              {appState.giftCards.map((gc) => (
                <div
                  key={gc.id}
                  className="flex flex-col justify-between gap-4 rounded-xl border border-[#e4dfd5] bg-[#faf8f5] p-4 sm:flex-row sm:items-center"
                >
                  <div className="space-y-1">
                    <p className="font-mono text-xs font-semibold text-[#b85d3b]">
                      {gc.code}
                      {gc.agriturismoName ? ` · ${gc.agriturismoName}` : ''}
                    </p>
                    <p className="text-sm font-medium text-[#1f261e]">
                      Per: {gc.recipientName} · Da: {gc.senderName}
                    </p>
                    <p className="text-xs text-[#596157]">{gc.message}</p>
                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      <span className="font-mono text-base font-semibold tabular-nums text-[#1f261e]">
                        € {gc.remainingEur} / € {gc.amountEur}
                      </span>
                      <span className="text-xs text-[#596157]">
                        {gc.remainingEur > 0 ? 'Spendibile' : 'Riscattata'}
                      </span>
                      {gc.remainingEur > 0 && (
                        <button
                          type="button"
                          onClick={() => setRedeemCode(gc.code)}
                          className="rounded border border-[#2e5a27]/30 bg-white px-2.5 py-1 text-[11px] font-medium text-[#2e5a27] hover:bg-[#eef3ec]"
                        >
                          Usa per riscatto
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="shrink-0 self-center sm:self-auto">
                    <QRCodeBlock
                      key={gc.id}
                      value={`${window.location.origin}${withBasePath(
                        `fidelity-gift?code=${encodeURIComponent(gc.code)}`
                      )}`}
                      size={120}
                      label={gc.code}
                      downloadFileName={`gift-card-${gc.code}.png`}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
