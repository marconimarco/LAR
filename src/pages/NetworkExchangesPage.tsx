import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  ArrowRightLeft,
  CheckCircle2,
  Clock,
  Download,
  Leaf,
  MapPin,
  PackageCheck,
  Plus,
  PlusCircle,
  Recycle,
  Route,
  Search,
  Truck,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useLar } from '../context/LarContext';
import type {
  CircularDestination,
  CircularStreamType,
  SurplusCategory,
  SurplusListingType,
} from '../types/lar';
import { getStructureCoords, roadDistanceKm } from '../utils/quboSolver';

const STREAM_METADATA: Record<
  CircularStreamType,
  { label: string; defaultCer: string; defaultExample: string }
> = {
  olio_esausto: {
    label: 'Oli vegetali esausti cucina',
    defaultCer: '20 01 25',
    defaultExample: 'Olio di frittura filtrato cucina ristorante',
  },
  scarti_organici: {
    label: 'Scarti organici & potature',
    defaultCer: '02 01 03',
    defaultExample: 'Sfalci verdi, sarmenti potatura e scarti orto',
  },
  vinacce_fecce: {
    label: 'Vinacce & fecce di cantina',
    defaultCer: '02 07 01',
    defaultExample: 'Vinacce pressate di Pignoletto / Lambrusco',
  },
  siero_caseificio: {
    label: 'Siero & sottoprodotti caseificio',
    defaultCer: '02 05 01',
    defaultExample: 'Siero dolce residuale da lavorazione formaggi',
  },
  potature_vetro: {
    label: 'Vetro a rendere & imballaggi rete',
    defaultCer: '15 01 07',
    defaultExample: 'Bottiglie pesanti lavate e riutilizzabili L.A.R.',
  },
};

const DESTINATION_LABELS: Record<CircularDestination, string> = {
  scambio_socio_lar: 'Scambio sottoprodotto tra soci L.A.R.',
  compostaggio_interno: 'Compostaggio / riutilizzo aziendale',
  consorzio_recupero: 'Conferimento a consorzio recupero autorizzato',
};

function daysUntilExpiry(expiryIso: string): number {
  const now = new Date('2026-12-10T12:00:00Z').getTime();
  const target = new Date(`${expiryIso}T12:00:00Z`).getTime();
  return Math.round((target - now) / (1000 * 60 * 60 * 24));
}

export const NetworkExchangesPage: React.FC = () => {
  const {
    activeProfile,
    appState,
    createExchange,
    advanceExchangeStatus,
    addSurplusListing,
    updateSurplusStatus,
    addCircularWasteEntry,
    updateCircularEntryStatus,
    isOnline,
  } = useLar();

  const isStaffReadOnly = activeProfile.role === 'staff';
  const isMemberLocked = activeProfile.role === 'member' && Boolean(activeProfile.structureId);
  const canPlanRoutes = activeProfile.role === 'admin' || activeProfile.role === 'staff';

  const defaultBase =
    appState.agriturismi.find((a) => a.id === activeProfile.structureId) ?? appState.agriturismi[0];

  const [baseStructureId, setBaseStructureId] = useState<string>(defaultBase.id);

  useEffect(() => {
    setBaseStructureId(
      appState.agriturismi.find((a) => a.id === activeProfile.structureId)?.id ??
        appState.agriturismi[0]?.id ??
        ''
    );
  }, [activeProfile.structureId, appState.agriturismi]);

  const baseStructure =
    appState.agriturismi.find((a) => a.id === baseStructureId) ?? appState.agriturismi[0];

  // Tab Pubblica Offerta (Dare)
  const [publishMode, setPublishMode] = useState<'surplus' | 'cer'>('surplus');
  const [listingType, setListingType] = useState<SurplusListingType>('eccedenza');
  const [productName, setProductName] = useState('');
  const [category, setCategory] = useState<SurplusCategory>('Ortofrutta');
  const [quantity, setQuantity] = useState(20);
  const [unit, setUnit] = useState('kg');
  const [expiryDate, setExpiryDate] = useState('2026-12-15');
  const [pickupWindow, setPickupWindow] = useState('Domani 09:00 - 13:00');
  const [surplusNotes, setSurplusNotes] = useState('');

  // Form Sottoprodotto CER
  const [streamType, setStreamType] = useState<CircularStreamType>('vinacce_fecce');
  const [cerCode, setCerCode] = useState(STREAM_METADATA.vinacce_fecce.defaultCer);
  const [materialLabel, setMaterialLabel] = useState('');
  const [quantityKg, setQuantityKg] = useState(65);
  const [destination, setDestination] = useState<CircularDestination>('scambio_socio_lar');
  const [partnerName, setPartnerName] = useState(
    'Disponibile in bacheca soci L.A.R. Emilia-Romagna'
  );

  // Filtri Colonna Avere
  const [avereTypeFilter, setAvereTypeFilter] = useState<
    'tutti' | 'eccedenza' | 'urgenza' | 'cer'
  >('tutti');
  const [categoryFilter, setCategoryFilter] = useState<'tutte' | SurplusCategory>('tutte');
  const [maxDistanceKm, setMaxDistanceKm] = useState<number>(999);

  // Sub-tabs inferiori (Ordini Rete vs Registro CER & Bilancio ISO 21401)
  const [bottomTab, setBottomTab] = useState<'ordini' | 'cer'>('ordini');
  const [cerFilterTab, setCerFilterTab] = useState<'tutti' | 'scambi' | 'conferimenti'>('tutti');

  // Form Ordine Interno Filiera
  const [fromAgriturismo, setFromAgriturismo] = useState(
    appState.agriturismi[0]?.name ?? 'Podere San Giorgio'
  );
  const [toAgriturismo, setToAgriturismo] = useState(
    appState.agriturismi[1]?.name ?? 'Cantina & Corte delle Querce'
  );
  const [exchangeProduct, setExchangeProduct] = useState('');
  const [exchangeQty, setExchangeQty] = useState(25);
  const [exchangeUnit, setExchangeUnit] = useState('kg');
  const [estimatedValueEur, setEstimatedValueEur] = useState(120);

  const [feedback, setFeedback] = useState<string | null>(null);

  // Filtri sola lettura per Staff L.A.R.
  const [staffSearchQuery, setStaffSearchQuery] = useState('');
  const [staffStructureFilter, setStaffStructureFilter] = useState<string>('ALL');
  const [staffKindFilter, setStaffKindFilter] = useState<
    'tutti' | 'eccedenza' | 'urgenza' | 'ordini' | 'cer'
  >('tutti');

  const kpis = useMemo(() => {
    const activeExchanges = appState.exchanges.filter((e) => e.status !== 'consegnato').length;
    const openSurplus = appState.surplusListings.filter((s) => s.status === 'aperto').length;
    const entries = appState.circularEntries;
    const totalKg = entries.reduce((sum, i) => sum + i.quantityKg, 0);
    const totalCo2Kg = entries.reduce((sum, i) => sum + i.co2SavedKg, 0);
    const iso21401Score = Math.min(
      100,
      entries.reduce((sum, i) => sum + i.iso21401ContributionPoints, 0)
    );
    return { activeExchanges, openSurplus, totalKg, totalCo2Kg, iso21401Score };
  }, [appState.circularEntries, appState.exchanges, appState.surplusListings]);

  const enrichedSurplus = useMemo(() => {
    const baseCoord = getStructureCoords(baseStructure);
    return appState.surplusListings
      .map((item) => {
        const itemStruct = appState.agriturismi.find((a) => a.id === item.agriturismoId);
        const itemCoord = itemStruct
          ? getStructureCoords(itemStruct)
          : getStructureCoords({ id: item.agriturismoId, province: item.province });
        const distanceKm =
          item.agriturismoId === baseStructure.id ? 0 : roadDistanceKm(baseCoord, itemCoord);
        const daysLeft = daysUntilExpiry(item.expiryDate);
        return { ...item, distanceKm, daysLeft };
      })
      .sort((a, b) => a.daysLeft - b.daysLeft || a.distanceKm - b.distanceKm);
  }, [appState.agriturismi, appState.surplusListings, baseStructure]);

  // Colonna Sinistra: Cosa offro io (Dare) vs Mie richieste urgenti (Cerco / Avere)
  const myDareSurplus = useMemo(
    () =>
      enrichedSurplus.filter(
        (s) => s.agriturismoId === baseStructure.id && s.listingType === 'eccedenza'
      ),
    [baseStructure.id, enrichedSurplus]
  );

  const myUrgentRequests = useMemo(
    () =>
      enrichedSurplus.filter(
        (s) => s.agriturismoId === baseStructure.id && s.listingType === 'urgenza'
      ),
    [baseStructure.id, enrichedSurplus]
  );

  const myDareCer = useMemo(
    () => appState.circularEntries.filter((c) => c.agriturismoId === baseStructure.id),
    [appState.circularEntries, baseStructure.id]
  );

  // Tabelle cronologiche sola lettura per Staff L.A.R.
  const staffChronologicalTables = useMemo(() => {
    const q = staffSearchQuery.trim().toLowerCase();
    const matchesFilter = (
      farmName: string,
      title: string,
      kind: 'eccedenza' | 'urgenza' | 'ordini' | 'cer',
      extra = ''
    ) => {
      if (staffKindFilter !== 'tutti' && staffKindFilter !== kind) return false;
      if (staffStructureFilter !== 'ALL' && farmName !== staffStructureFilter) return false;
      if (!q) return true;
      return `${farmName} ${title} ${extra}`.toLowerCase().includes(q);
    };

    type StaffRow = {
      id: string;
      dateIso: string;
      kindLabel: string;
      agriturismo: string;
      counterparty: string;
      item: string;
      qtyLabel: string;
      statusLabel: string;
    };

    const dareRows: StaffRow[] = [];
    const avereRows: StaffRow[] = [];

    appState.surplusListings.forEach((s) => {
      const dateIso = s.createdAt ?? `${s.expiryDate}T12:00:00Z`;
      if (s.listingType === 'eccedenza') {
        if (matchesFilter(s.agriturismoName, s.productName, 'eccedenza', `${s.category} ${s.notes}`)) {
          dareRows.push({
            id: s.id,
            dateIso,
            kindLabel: 'Eccedenza offerta',
            agriturismo: `${s.agriturismoName} (${s.province})`,
            counterparty: s.claimedByStructure ? `Prenotato da ${s.claimedByStructure}` : 'Disponibile in rete',
            item: `${s.productName} (${s.category})`,
            qtyLabel: `${s.quantity} ${s.unit}`,
            statusLabel: s.status === 'aperto' ? 'Aperto' : s.status === 'prenotato' ? 'Prenotato' : 'Completato',
          });
        }
        if (s.claimedByStructure && matchesFilter(s.claimedByStructure, s.productName, 'eccedenza', s.agriturismoName)) {
          avereRows.push({
            id: `${s.id}-claim`,
            dateIso,
            kindLabel: 'Ritiro eccedenza',
            agriturismo: s.claimedByStructure,
            counterparty: `Da ${s.agriturismoName}`,
            item: s.productName,
            qtyLabel: `${s.quantity} ${s.unit}`,
            statusLabel: s.status === 'completato' ? 'Ritirato' : 'Prenotato',
          });
        }
      } else {
        if (matchesFilter(s.agriturismoName, s.productName, 'urgenza', `${s.category} ${s.notes}`)) {
          avereRows.push({
            id: s.id,
            dateIso,
            kindLabel: 'Cerco / Urgenza',
            agriturismo: `${s.agriturismoName} (${s.province})`,
            counterparty: s.claimedByStructure ? `Fornito da ${s.claimedByStructure}` : 'In cerca di fornitore',
            item: `${s.productName} (${s.category})`,
            qtyLabel: `${s.quantity} ${s.unit}`,
            statusLabel: s.status === 'aperto' ? 'Richiesta aperta' : s.status === 'prenotato' ? 'In consegna' : 'Evasa',
          });
        }
      }
    });

    appState.circularEntries.forEach((c) => {
      if (matchesFilter(c.agriturismoName, c.materialLabel, 'cer', `${c.cerCode} ${c.partnerName}`)) {
        dareRows.push({
          id: c.id,
          dateIso: c.recordedAt,
          kindLabel: `CER ${c.cerCode}`,
          agriturismo: c.agriturismoName,
          counterparty: c.partnerName,
          item: c.materialLabel,
          qtyLabel: `${c.quantityKg} kg`,
          statusLabel: c.status === 'conferito' ? 'Conferito' : c.status === 'prenotato_socio' ? 'Prenotato' : 'Disponibile',
        });
      }
    });

    appState.exchanges.forEach((ex) => {
      if (matchesFilter(ex.fromAgriturismo, ex.product, 'ordini', ex.toAgriturismo)) {
        dareRows.push({
          id: `${ex.id}-out`,
          dateIso: ex.requestedAt,
          kindLabel: 'Ordine filiera (uscita)',
          agriturismo: ex.fromAgriturismo,
          counterparty: `→ ${ex.toAgriturismo}`,
          item: ex.product,
          qtyLabel: `${ex.quantity} ${ex.unit}`,
          statusLabel: ex.status === 'consegnato' ? 'Consegnato' : ex.status === 'in_transito' ? 'In transito' : 'Richiesto',
        });
      }
      if (matchesFilter(ex.toAgriturismo, ex.product, 'ordini', ex.fromAgriturismo)) {
        avereRows.push({
          id: `${ex.id}-in`,
          dateIso: ex.requestedAt,
          kindLabel: 'Ordine filiera (entrata)',
          agriturismo: ex.toAgriturismo,
          counterparty: `← ${ex.fromAgriturismo}`,
          item: ex.product,
          qtyLabel: `${ex.quantity} ${ex.unit}`,
          statusLabel: ex.status === 'consegnato' ? 'Ricevuto' : ex.status === 'in_transito' ? 'In arrivo' : 'Richiesto',
        });
      }
    });

    const sortNewest = (a: StaffRow, b: StaffRow) =>
      new Date(b.dateIso).getTime() - new Date(a.dateIso).getTime();

    return {
      dareRows: dareRows.sort(sortNewest),
      avereRows: avereRows.sort(sortNewest),
    };
  }, [
    appState.circularEntries,
    appState.exchanges,
    appState.surplusListings,
    staffKindFilter,
    staffSearchQuery,
    staffStructureFilter,
  ]);

  // Colonna Destra: Cosa offrono gli altri / richieste aperte (Avere)
  const othersAvereSurplus = useMemo(() => {
    if (avereTypeFilter === 'cer') return [];
    return enrichedSurplus.filter((item) => {
      if (item.agriturismoId === baseStructure.id) return false;
      if (avereTypeFilter !== 'tutti' && item.listingType !== avereTypeFilter) return false;
      if (categoryFilter !== 'tutte' && item.category !== categoryFilter) return false;
      if (item.distanceKm > maxDistanceKm) return false;
      return true;
    });
  }, [avereTypeFilter, baseStructure.id, categoryFilter, enrichedSurplus, maxDistanceKm]);

  const othersAvereCer = useMemo(() => {
    if (avereTypeFilter === 'eccedenza' || avereTypeFilter === 'urgenza') return [];
    return appState.circularEntries.filter(
      (c) =>
        c.agriturismoId !== baseStructure.id &&
        c.destination === 'scambio_socio_lar' &&
        c.status !== 'conferito'
    );
  }, [appState.circularEntries, avereTypeFilter, baseStructure.id]);

  const filteredCerEntries = useMemo(() => {
    if (cerFilterTab === 'scambi') {
      return appState.circularEntries.filter((e) => e.destination === 'scambio_socio_lar');
    }
    if (cerFilterTab === 'conferimenti') {
      return appState.circularEntries.filter((e) => e.destination !== 'scambio_socio_lar');
    }
    return appState.circularEntries;
  }, [appState.circularEntries, cerFilterTab]);

  const handlePublishSurplus = (event: React.FormEvent) => {
    event.preventDefault();
    if (!productName.trim() || isStaffReadOnly) return;
    const created = addSurplusListing({
      listingType,
      agriturismoId: baseStructure.id,
      productName: productName.trim(),
      category,
      quantity,
      unit,
      expiryDate,
      pickupWindow,
      notes: surplusNotes.trim(),
    });
    setFeedback(
      created.listingType === 'urgenza'
        ? `Richiesta urgente ${created.id} (${created.productName}) pubblicata nella bacheca Cerco / Avere della rete.`
        : `Offerta ${created.id} (${created.productName}) pubblicata nella colonna Dare.`
    );
    setProductName('');
    setSurplusNotes('');
  };

  const handlePublishCer = (event: React.FormEvent) => {
    event.preventDefault();
    if (!materialLabel.trim() || !partnerName.trim()) return;
    const created = addCircularWasteEntry({
      agriturismoId: baseStructure.id,
      streamType,
      materialLabel: materialLabel.trim(),
      cerCode,
      quantityKg,
      destination,
      partnerName: partnerName.trim(),
    });
    setFeedback(
      `Sottoprodotto ${created.id} registrato: +${created.iso21401ContributionPoints} pt ISO 21401 (${created.co2SavedKg} kg CO₂e risparmiata).`
    );
    setMaterialLabel('');
  };

  const handleCreateExchange = (event: React.FormEvent) => {
    event.preventDefault();
    if (!exchangeProduct.trim()) return;
    const created = createExchange({
      fromAgriturismo,
      toAgriturismo,
      product: exchangeProduct.trim(),
      quantity: exchangeQty,
      unit: exchangeUnit,
      estimatedValueEur,
    });
    setFeedback(`Ordine filiera ${created.id} inserito nei movimenti di rete.`);
    setExchangeProduct('');
  };

  const handleDownloadCerCsv = () => {
    const header = [
      'ID',
      'Struttura',
      'Flusso',
      'CER',
      'Descrizione Materiale',
      'Quantita (kg)',
      'Destinazione',
      'Partner / Destinatario',
      'CO2 Risparmiata (kg)',
      'Punti ISO 21401',
      'Stato',
    ].join(';');

    const rows = appState.circularEntries.map((item) =>
      [
        item.id,
        item.agriturismoName,
        STREAM_METADATA[item.streamType].label,
        item.cerCode,
        item.materialLabel.replaceAll(';', ','),
        item.quantityKg,
        DESTINATION_LABELS[item.destination],
        item.partnerName.replaceAll(';', ','),
        item.co2SavedKg,
        item.iso21401ContributionPoints,
        item.status,
      ].join(';')
    );

    const blob = new Blob([`\uFEFF${header}\n${rows.join('\n')}`], {
      type: 'text/csv;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'filiera-cer-iso21401-LAR.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-8">
      {/* Header Unificato */}
      <div className="flex flex-col justify-between gap-4 border-b border-[#e4dfd5] pb-5 lg:flex-row lg:items-end">
        <div>
          <p className="text-xs font-medium text-[#b85d3b]">
            Modulo Unificato · Filiera Corta, Magazzino Eccedenze &amp; Registro CER ISO 21401
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-[#1f261e]">
            Scambi, Magazzino &amp; Filiera Dare / Avere
          </h1>
          <p className="mt-1 text-sm text-[#596157]">
            Un unico spazio operativo per pubblicare cosa offri alla rete (Dare), prenotare eccedenze o sottoprodotti dagli altri soci (Avere) e tracciare ordini e bilancio ISO 21401.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!isMemberLocked && !isStaffReadOnly && (
            <select
              aria-label="Struttura attiva bacheca Dare Avere"
              value={baseStructure.id}
              onChange={(e) => setBaseStructureId(e.target.value)}
              className="rounded-lg border border-[#e4dfd5] bg-white px-3 py-2 text-xs font-medium text-[#1f261e]"
            >
              {appState.agriturismi.map((agri) => (
                <option key={agri.id} value={agri.id}>
                  Vista struttura: {agri.name} ({agri.province})
                </option>
              ))}
            </select>
          )}

          {canPlanRoutes && (
            <Link
              to="/percorsi-quantum"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#2e5a27] px-3.5 py-2 text-xs font-medium text-[#faf8f5] hover:bg-[#22441c] whitespace-nowrap shrink-0"
            >
              <Route className="h-3.5 w-3.5" />
              Pianifica Giro Ritiri
            </Link>
          )}

          <button
            type="button"
            onClick={handleDownloadCerCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#e4dfd5] bg-white px-3 py-2 text-xs font-medium text-[#1f261e] hover:bg-[#f3efe8] whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5 text-[#2e5a27]" />
            Esporta CER (.csv)
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-[#e4dfd5] bg-white p-5">
          <p className="text-xs font-medium text-[#596157]">Scambi Filiera in Corso</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#1f261e]">
            {kpis.activeExchanges}
          </p>
          <p className="mt-1 text-xs text-[#596157]">Ordini richiesti o in transito</p>
        </div>

        <div className="rounded-2xl border border-[#e4dfd5] bg-white p-5">
          <p className="text-xs font-medium text-[#596157]">Annunci Aperti in Bacheca</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#b85d3b]">
            {kpis.openSurplus}
          </p>
          <p className="mt-1 text-xs text-[#596157]">Eccedenze e urgenze a km zero</p>
        </div>

        <div className="rounded-2xl border border-[#e4dfd5] bg-white p-5">
          <p className="text-xs font-medium text-[#596157]">Materiali Recuperati &amp; CO₂</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#2e5a27]">
            {kpis.totalKg.toLocaleString('it-IT')} kg
          </p>
          <p className="mt-1 font-mono text-xs tabular-nums text-[#596157]">
            -{kpis.totalCo2Kg.toLocaleString('it-IT')} kg CO₂e risparmiata
          </p>
        </div>

        <div className="rounded-2xl border border-[#2e5a27]/40 bg-[#eef3ec] p-5">
          <p className="text-xs font-medium text-[#2e5a27]">Bilancio Circolare ISO 21401</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#1f261e]">
            {kpis.iso21401Score} / 100 pt
          </p>
          <Link
            to="/iso-qualita"
            className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-[#2e5a27] hover:underline"
          >
            <Leaf className="h-3 w-3" />
            Collegato ad Audit ISO
          </Link>
        </div>
      </div>

      {feedback && (
        <div className="flex items-center gap-2 rounded-xl border border-[#2e5a27]/30 bg-[#eef3ec] p-3.5 text-xs text-[#2e5a27]">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {/* Vista Staff L.A.R. in Sola Lettura (2 Tabelle Cronologiche Dare / Avere) vs Vista Operativa Soci */}
      {isStaffReadOnly ? (
        <div className="space-y-6">
          <div className="flex flex-col gap-3 rounded-2xl border border-[#e4dfd5] bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-1 items-center gap-2 rounded-xl border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2">
              <Search className="h-4 w-4 text-[#596157]" />
              <input
                type="text"
                value={staffSearchQuery}
                onChange={(e) => setStaffSearchQuery(e.target.value)}
                placeholder="Cerca prodotto, codice CER o agriturismo..."
                className="w-full bg-transparent text-xs text-[#1f261e] focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Filtra per agriturismo"
                value={staffStructureFilter}
                onChange={(e) => setStaffStructureFilter(e.target.value)}
                className="rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-xs text-[#1f261e]"
              >
                <option value="ALL">Tutti gli agriturismi</option>
                {appState.agriturismi.map((a) => (
                  <option key={a.id} value={a.name}>
                    {a.name} ({a.province})
                  </option>
                ))}
              </select>

              <select
                aria-label="Filtra tipologia movimento"
                value={staffKindFilter}
                onChange={(e) =>
                  setStaffKindFilter(
                    e.target.value as 'tutti' | 'eccedenza' | 'urgenza' | 'ordini' | 'cer'
                  )
                }
                className="rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-xs text-[#1f261e]"
              >
                <option value="tutti">Tutte le tipologie</option>
                <option value="eccedenza">Solo Eccedenze offerte</option>
                <option value="urgenza">Solo Richieste urgenti</option>
                <option value="ordini">Solo Ordini filiera</option>
                <option value="cer">Solo Sottoprodotti CER</option>
              </select>
            </div>
          </div>

          {/* Tabella 1: DARE */}
          <section className="rounded-2xl border border-[#e4dfd5] bg-white">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e4dfd5] px-6 py-4">
              <div>
                <p className="text-xs font-semibold text-[#2e5a27]">SOLA LETTURA · ORDINE CRONOLOGICO</p>
                <h2 className="font-serif text-xl font-semibold text-[#1f261e]">
                  Tabella DARE · Cosa Offrono gli Agriturismi ({staffChronologicalTables.dareRows.length})
                </h2>
              </div>
              <span className="text-xs text-[#596157]">Dal più recente al meno recente</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#e4dfd5] bg-[#faf8f5] text-[#596157]">
                  <tr>
                    <th className="px-5 py-3 font-medium">Data</th>
                    <th className="px-5 py-3 font-medium">Tipologia</th>
                    <th className="px-5 py-3 font-medium">Chi Dà (Agriturismo)</th>
                    <th className="px-5 py-3 font-medium">Prodotto / Materiale</th>
                    <th className="px-5 py-3 font-medium">Quantità</th>
                    <th className="px-5 py-3 font-medium">Destinatario / Stato</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e4dfd5]">
                  {staffChronologicalTables.dareRows.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-5 py-6 text-center text-[#596157]">
                        Nessuna voce DARE trovata con i filtri selezionati.
                      </td>
                    </tr>
                  ) : (
                    staffChronologicalTables.dareRows.map((row) => (
                      <tr key={row.id} className="hover:bg-[#faf8f5]">
                        <td className="px-5 py-3 font-mono tabular-nums text-[#596157] whitespace-nowrap">
                          {new Date(row.dateIso).toLocaleDateString('it-IT')}
                        </td>
                        <td className="px-5 py-3 font-medium text-[#2e5a27] whitespace-nowrap">
                          {row.kindLabel}
                        </td>
                        <td className="px-5 py-3 font-medium text-[#1f261e]">{row.agriturismo}</td>
                        <td className="px-5 py-3 text-[#1f261e]">{row.item}</td>
                        <td className="px-5 py-3 font-mono font-semibold tabular-nums text-[#1f261e] whitespace-nowrap">
                          {row.qtyLabel}
                        </td>
                        <td className="px-5 py-3 text-[#596157]">
                          <span className="font-medium text-[#1f261e]">{row.counterparty}</span> ·{' '}
                          <span>{row.statusLabel}</span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {/* Tabella 2: AVERE / RICHIESTE */}
          <section className="rounded-2xl border border-[#e4dfd5] bg-white">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e4dfd5] px-6 py-4">
              <div>
                <p className="text-xs font-semibold text-[#b85d3b]">SOLA LETTURA · ORDINE CRONOLOGICO</p>
                <h2 className="font-serif text-xl font-semibold text-[#1f261e]">
                  Tabella AVERE · Richieste &amp; Forniture Ricevute ({staffChronologicalTables.avereRows.length})
                </h2>
              </div>
              <span className="text-xs text-[#596157]">Dal più recente al meno recente</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#e4dfd5] bg-[#faf8f5] text-[#596157]">
                  <tr>
                    <th className="px-5 py-3 font-medium">Data</th>
                    <th className="px-5 py-3 font-medium">Tipologia</th>
                    <th className="px-5 py-3 font-medium">Chi Riceve / Cerca</th>
                    <th className="px-5 py-3 font-medium">Prodotto Richiesto / Ricevuto</th>
                    <th className="px-5 py-3 font-medium">Quantità</th>
                    <th className="px-5 py-3 font-medium">Provenienza / Stato</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e4dfd5]">
                  {staffChronologicalTables.avereRows.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-5 py-6 text-center text-[#596157]">
                        Nessuna voce AVERE trovata con i filtri selezionati.
                      </td>
                    </tr>
                  ) : (
                    staffChronologicalTables.avereRows.map((row) => (
                      <tr key={row.id} className="hover:bg-[#faf8f5]">
                        <td className="px-5 py-3 font-mono tabular-nums text-[#596157] whitespace-nowrap">
                          {new Date(row.dateIso).toLocaleDateString('it-IT')}
                        </td>
                        <td className="px-5 py-3 font-medium text-[#b85d3b] whitespace-nowrap">
                          {row.kindLabel}
                        </td>
                        <td className="px-5 py-3 font-medium text-[#1f261e]">{row.agriturismo}</td>
                        <td className="px-5 py-3 text-[#1f261e]">{row.item}</td>
                        <td className="px-5 py-3 font-mono font-semibold tabular-nums text-[#1f261e] whitespace-nowrap">
                          {row.qtyLabel}
                        </td>
                        <td className="px-5 py-3 text-[#596157]">
                          <span className="font-medium text-[#1f261e]">{row.counterparty}</span> ·{' '}
                          <span>{row.statusLabel}</span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      ) : (
      <div className="grid gap-8 lg:grid-cols-12">
        {/* COLONNA SINISTRA: DARE (Cosa Offro Io) & Pubblicazione Richieste Urgenti */}
        <section className="space-y-5 rounded-2xl border border-[#e4dfd5] bg-white p-6 lg:col-span-5">
          <div className="border-b border-[#e4dfd5] pb-3">
            <p className="text-xs font-semibold text-[#2e5a27]">
              DARE &amp; PUBBLICAZIONE · {baseStructure.name} ({baseStructure.province})
            </p>
            <h2 className="mt-0.5 font-serif text-xl font-semibold text-[#1f261e]">
              Pubblica Offerta (Dare) o Urgenza (Avere)
            </h2>
          </div>

          {/* Selettore Rapido Pubblicazione (Eccedenza/Urgenza vs Sottoprodotto CER) */}
          <div className="flex rounded-lg border border-[#e4dfd5] bg-[#faf8f5] p-1 text-xs">
            <button
              type="button"
              onClick={() => setPublishMode('surplus')}
              className={`flex-1 rounded-md py-1.5 font-medium whitespace-nowrap ${
                publishMode === 'surplus' ? 'bg-[#2e5a27] text-[#faf8f5]' : 'text-[#596157]'
              }`}
            >
              Eccedenza / Urgenza
            </button>
            <button
              type="button"
              onClick={() => setPublishMode('cer')}
              className={`flex-1 rounded-md py-1.5 font-medium whitespace-nowrap ${
                publishMode === 'cer' ? 'bg-[#2e5a27] text-[#faf8f5]' : 'text-[#596157]'
              }`}
            >
              Sottoprodotto CER
            </button>
          </div>

          {publishMode === 'surplus' ? (
            <form onSubmit={handlePublishSurplus} className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setListingType('eccedenza')}
                  className={`rounded-lg border py-1.5 text-xs font-medium ${
                    listingType === 'eccedenza'
                      ? 'border-[#2e5a27] bg-[#eef3ec] text-[#2e5a27]'
                      : 'border-[#e4dfd5] bg-[#faf8f5] text-[#596157]'
                  }`}
                >
                  Offro Eccedenza
                </button>
                <button
                  type="button"
                  onClick={() => setListingType('urgenza')}
                  className={`rounded-lg border py-1.5 text-xs font-medium ${
                    listingType === 'urgenza'
                      ? 'border-[#b85d3b] bg-[#f9efe9] text-[#b85d3b]'
                      : 'border-[#e4dfd5] bg-[#faf8f5] text-[#596157]'
                  }`}
                >
                  Cerco / Urgenza (Avere)
                </button>
              </div>
              <p className="text-[11px] leading-relaxed text-[#596157]">
                {listingType === 'eccedenza'
                  ? 'Offro Eccedenza pubblica la merce nella tua colonna Dare affinché gli altri soci possano prenotarla.'
                  : 'Cerco / Urgenza pubblica la richiesta nella bacheca Avere della rete così un socio vicino può fornirtela.'}
              </p>

              <input
                type="text"
                required
                placeholder="Prodotto (es. Zucca violina o Formaggio fresco)"
                value={productName}
                onChange={(e) => setProductName(e.target.value)}
                className="w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-xs"
              />

              <div className="grid grid-cols-3 gap-2">
                <input
                  type="number"
                  min={1}
                  required
                  aria-label="Quantità"
                  value={quantity}
                  onChange={(e) => setQuantity(Number(e.target.value) || 0)}
                  className="rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-2.5 py-2 font-mono text-xs tabular-nums"
                />
                <input
                  type="text"
                  required
                  aria-label="Unità"
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  className="rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-2.5 py-2 text-xs"
                />
                <input
                  type="date"
                  required
                  aria-label="Scadenza"
                  value={expiryDate}
                  onChange={(e) => setExpiryDate(e.target.value)}
                  className="rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-2 py-2 text-xs tabular-nums"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as SurplusCategory)}
                  className="rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-2.5 py-2 text-xs"
                >
                  <option value="Ortofrutta">Ortofrutta</option>
                  <option value="Latticini & Freschi">Latticini &amp; Freschi</option>
                  <option value="Farine & Dispensa">Farine &amp; Dispensa</option>
                  <option value="Cantina & Imballi">Cantina &amp; Imballi</option>
                </select>
                <input
                  type="text"
                  required
                  value={pickupWindow}
                  onChange={(e) => setPickupWindow(e.target.value)}
                  placeholder="Finestra ritiro"
                  className="rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-2.5 py-2 text-xs"
                />
              </div>

              <input
                type="text"
                value={surplusNotes}
                onChange={(e) => setSurplusNotes(e.target.value)}
                placeholder="Note conservazione o ritiro..."
                className="w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-xs"
              />

              <button
                type="submit"
                className={`inline-flex w-full items-center justify-center gap-1.5 rounded-lg px-4 py-2 text-xs font-medium text-[#faf8f5] ${
                  listingType === 'urgenza'
                    ? 'bg-[#b85d3b] hover:bg-[#94482c]'
                    : 'bg-[#2e5a27] hover:bg-[#22441c]'
                }`}
              >
                <PlusCircle className="h-3.5 w-3.5" />
                {listingType === 'urgenza'
                  ? 'Pubblica Richiesta Urgente (Cerco / Avere)'
                  : 'Pubblica Offerta (Colonna Dare)'}
              </button>
            </form>
          ) : (
            <form onSubmit={handlePublishCer} className="space-y-3">
              <div className="grid grid-cols-3 gap-2">
                <select
                  value={streamType}
                  onChange={(e) => {
                    const next = e.target.value as CircularStreamType;
                    setStreamType(next);
                    setCerCode(STREAM_METADATA[next].defaultCer);
                  }}
                  className="col-span-2 rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-2.5 py-2 text-xs"
                >
                  {(Object.keys(STREAM_METADATA) as CircularStreamType[]).map((key) => (
                    <option key={key} value={key}>
                      {STREAM_METADATA[key].label}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  required
                  aria-label="Codice CER"
                  value={cerCode}
                  onChange={(e) => setCerCode(e.target.value)}
                  className="rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-2.5 py-2 font-mono text-xs"
                />
              </div>

              <input
                type="text"
                required
                placeholder={STREAM_METADATA[streamType].defaultExample}
                value={materialLabel}
                onChange={(e) => setMaterialLabel(e.target.value)}
                className="w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-xs"
              />

              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  min={1}
                  required
                  aria-label="Quantità kg"
                  value={quantityKg}
                  onChange={(e) => setQuantityKg(Number(e.target.value) || 0)}
                  className="rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-2.5 py-2 font-mono text-xs tabular-nums"
                />
                <select
                  value={destination}
                  onChange={(e) => {
                    const next = e.target.value as CircularDestination;
                    setDestination(next);
                    if (next === 'scambio_socio_lar') {
                      setPartnerName('Disponibile in bacheca soci L.A.R. Emilia-Romagna');
                    } else if (next === 'compostaggio_interno') {
                      setPartnerName(`Compostiera aziendale ${baseStructure.name}`);
                    } else {
                      setPartnerName('Consorzio Recupero Emilia Autorizzato');
                    }
                  }}
                  className="rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-2.5 py-2 text-xs"
                >
                  <option value="scambio_socio_lar">Scambio tra soci L.A.R.</option>
                  <option value="compostaggio_interno">Compostaggio interno</option>
                  <option value="consorzio_recupero">Consorzio autorizzato</option>
                </select>
              </div>

              <input
                type="text"
                required
                value={partnerName}
                onChange={(e) => setPartnerName(e.target.value)}
                placeholder="Destinatario o note ritiro"
                className="w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-xs"
              />

              <button
                type="submit"
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#2e5a27] px-4 py-2 text-xs font-medium text-[#faf8f5] hover:bg-[#22441c]"
              >
                <Recycle className="h-3.5 w-3.5" />
                Registra CER &amp; Pubblica
              </button>
            </form>
          )}

          {/* Offerte già pubblicate dalla struttura attiva (Dare) */}
          <div className="space-y-2.5 border-t border-[#e4dfd5] pt-4">
            <h3 className="text-xs font-semibold text-[#2e5a27]">
              Le tue offerte attive · Colonna DARE ({myDareSurplus.length + myDareCer.length})
            </h3>
            {myDareSurplus.length === 0 && myDareCer.length === 0 ? (
              <p className="text-xs text-[#596157]">
                Nessuna offerta attiva pubblicata da {baseStructure.name}.
              </p>
            ) : (
              <div className="space-y-2">
                {myDareSurplus.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-[#e4dfd5] bg-[#faf8f5] p-3 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <strong className="text-[#1f261e]">{item.productName}</strong>
                      <span className="font-mono font-semibold tabular-nums text-[#2e5a27]">
                        {item.quantity} {item.unit}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-[#596157]">
                      Eccedenza offerta · Scad. {item.expiryDate} ·{' '}
                      {item.status === 'aperto'
                        ? 'In bacheca'
                        : item.status === 'prenotato'
                          ? `Prenotato da ${item.claimedByStructure}`
                          : 'Completato'}
                    </p>
                    {item.status === 'prenotato' && (
                      <button
                        type="button"
                        onClick={() => updateSurplusStatus(item.id, 'completato')}
                        className="mt-2 inline-flex items-center gap-1 rounded-md border border-[#2e5a27] bg-white px-2.5 py-1 text-[11px] font-medium text-[#2e5a27]"
                      >
                        <PackageCheck className="h-3 w-3" />
                        Conferma consegna
                      </button>
                    )}
                  </div>
                ))}

                {myDareCer.map((entry) => (
                  <div
                    key={entry.id}
                    className="rounded-xl border border-[#e4dfd5] bg-[#faf8f5] p-3 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <strong className="text-[#1f261e]">{entry.materialLabel}</strong>
                      <span className="font-mono font-semibold tabular-nums text-[#2e5a27]">
                        {entry.quantityKg} kg
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-[#596157]">
                      CER {entry.cerCode} · +{entry.iso21401ContributionPoints} pt ISO ·{' '}
                      {entry.status === 'disponibile'
                        ? 'Disponibile'
                        : entry.status === 'prenotato_socio'
                          ? 'Prenotato'
                          : 'Conferito'}
                    </p>
                    {entry.status === 'prenotato_socio' && (
                      <button
                        type="button"
                        onClick={() => updateCircularEntryStatus(entry.id, 'conferito')}
                        className="mt-2 inline-flex items-center gap-1 rounded-md border border-[#2e5a27] bg-white px-2.5 py-1 text-[11px] font-medium text-[#2e5a27]"
                      >
                        <CheckCircle2 className="h-3 w-3" />
                        Conferma conferimento
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Richieste urgenti pubblicate dalla struttura attiva (Cerco / Avere) */}
          {myUrgentRequests.length > 0 && (
            <div className="space-y-2.5 border-t border-[#e4dfd5] pt-4">
              <h3 className="text-xs font-semibold text-[#b85d3b]">
                Le tue richieste urgenti · Cerco / AVERE ({myUrgentRequests.length})
              </h3>
              <div className="space-y-2">
                {myUrgentRequests.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-[#b85d3b]/30 bg-[#f9efe9]/50 p-3 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <strong className="text-[#1f261e]">{item.productName}</strong>
                      <span className="font-mono font-semibold tabular-nums text-[#b85d3b]">
                        {item.quantity} {item.unit}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-[#596157]">
                      Urgenza richiesta · Entro {item.expiryDate} ·{' '}
                      {item.status === 'aperto'
                        ? 'In attesa fornitore di rete'
                        : item.status === 'prenotato'
                          ? `In arrivo da ${item.claimedByStructure}`
                          : 'Ricevuta'}
                    </p>
                    {item.status === 'prenotato' && (
                      <button
                        type="button"
                        onClick={() => updateSurplusStatus(item.id, 'completato')}
                        className="mt-2 inline-flex items-center gap-1 rounded-md border border-[#b85d3b] bg-white px-2.5 py-1 text-[11px] font-medium text-[#b85d3b]"
                      >
                        <PackageCheck className="h-3 w-3" />
                        Conferma ricezione
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* COLONNA DESTRA: AVERE (Cosa Offrono gli Altri / Richieste in Rete) */}
        <section className="space-y-4 rounded-2xl border border-[#e4dfd5] bg-white p-6 lg:col-span-7">
          <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#e4dfd5] pb-3">
            <div>
              <p className="text-xs font-semibold text-[#b85d3b]">
                AVERE · Disponibilità &amp; Richieste degli Altri Associati
              </p>
              <h2 className="mt-0.5 font-serif text-xl font-semibold text-[#1f261e]">
                Cosa Puoi Ritirare o Fornire Ora
              </h2>
            </div>

            <div className="flex flex-wrap gap-2 text-xs">
              <select
                aria-label="Filtra categoria Avere"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value as 'tutte' | SurplusCategory)}
                className="rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-2.5 py-1.5"
              >
                <option value="tutte">Tutte le categorie</option>
                <option value="Ortofrutta">Ortofrutta</option>
                <option value="Latticini & Freschi">Latticini &amp; Freschi</option>
                <option value="Farine & Dispensa">Farine &amp; Dispensa</option>
                <option value="Cantina & Imballi">Cantina &amp; Imballi</option>
              </select>

              <select
                aria-label="Filtra raggio distanza"
                value={maxDistanceKm}
                onChange={(e) => setMaxDistanceKm(Number(e.target.value))}
                className="rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-2.5 py-1.5"
              >
                <option value={999}>Tutta l’Emilia-Romagna</option>
                <option value={45}>Entro 45 km</option>
                <option value={90}>Entro 90 km</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5 text-xs">
            {(
              [
                { id: 'tutti', label: 'Tutto (Eccedenze + CER)' },
                { id: 'eccedenza', label: 'Solo Eccedenze' },
                { id: 'urgenza', label: 'Solo Urgenze' },
                { id: 'cer', label: 'Sottoprodotti CER' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setAvereTypeFilter(tab.id)}
                className={`rounded-lg px-3 py-1.5 font-medium whitespace-nowrap shrink-0 ${
                  avereTypeFilter === tab.id
                    ? 'bg-[#2e5a27] text-[#faf8f5]'
                    : 'border border-[#e4dfd5] bg-[#faf8f5] text-[#596157]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="space-y-3">
            {othersAvereSurplus.length === 0 && othersAvereCer.length === 0 ? (
              <div className="rounded-xl border border-[#e4dfd5] bg-[#faf8f5] p-6 text-center text-sm text-[#596157]">
                Nessuna disponibilità di altri agriturismi con i filtri selezionati.
              </div>
            ) : (
              <>
                {othersAvereSurplus.map((item) => (
                  <article
                    key={item.id}
                    className="rounded-xl border border-[#e4dfd5] bg-[#faf8f5] p-4 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[#596157]">
                          <span
                            className={`font-semibold ${
                              item.listingType === 'urgenza' ? 'text-[#b85d3b]' : 'text-[#2e5a27]'
                            }`}
                          >
                            {item.listingType === 'urgenza' ? 'Urgenza richiesta' : 'Eccedenza'}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{item.category}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-medium text-[#1f261e]">
                            {item.agriturismoName} ({item.province})
                          </span>
                        </div>
                        <h3 className="mt-1 font-serif text-base font-semibold text-[#1f261e]">
                          {item.productName}
                        </h3>
                      </div>

                      <div className="text-right font-mono">
                        <p className="text-sm font-semibold tabular-nums text-[#2e5a27]">
                          {item.quantity} {item.unit}
                        </p>
                        <p className="inline-flex items-center gap-1 text-xs tabular-nums text-[#596157]">
                          <MapPin className="h-3 w-3 text-[#b85d3b]" />
                          {item.distanceKm} km
                        </p>
                      </div>
                    </div>

                    {item.notes && <p className="text-xs text-[#596157]">{item.notes}</p>}

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#e4dfd5] pt-2.5 text-xs">
                      <div className="flex flex-wrap items-center gap-3">
                        <span
                          className={`inline-flex items-center gap-1 font-medium ${
                            item.daysLeft <= 2 ? 'text-[#b85d3b]' : 'text-[#596157]'
                          }`}
                        >
                          {item.daysLeft <= 2 ? (
                            <AlertTriangle className="h-3.5 w-3.5" />
                          ) : (
                            <Clock className="h-3.5 w-3.5" />
                          )}
                          Scad. {item.expiryDate} ({item.daysLeft} gg)
                        </span>
                        <span className="text-[#596157]">Ritiro: {item.pickupWindow}</span>
                      </div>

                      {item.status === 'aperto' ? (
                        <button
                          type="button"
                          onClick={() =>
                            updateSurplusStatus(item.id, 'prenotato', baseStructure.name)
                          }
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#2e5a27] px-3 py-1.5 font-medium text-[#faf8f5] hover:bg-[#22441c] whitespace-nowrap shrink-0"
                        >
                          <ArrowRightLeft className="h-3.5 w-3.5" />
                          {item.listingType === 'urgenza' ? 'Fornisci partita' : 'Prenota ritiro'}
                        </button>
                      ) : item.status === 'prenotato' ? (
                        <button
                          type="button"
                          onClick={() => updateSurplusStatus(item.id, 'completato')}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[#2e5a27] bg-white px-3 py-1.5 font-medium text-[#2e5a27] whitespace-nowrap shrink-0"
                        >
                          <PackageCheck className="h-3.5 w-3.5" />
                          Conferma ({item.claimedByStructure})
                        </button>
                      ) : (
                        <span className="font-medium text-[#2e5a27]">Scambio completato</span>
                      )}
                    </div>
                  </article>
                ))}

                {othersAvereCer.map((entry) => (
                  <article
                    key={entry.id}
                    className="rounded-xl border border-[#e4dfd5] bg-[#faf8f5] p-4 space-y-2"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[#596157]">
                          <span className="font-mono font-semibold text-[#b85d3b]">
                            CER {entry.cerCode}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{entry.agriturismoName}</span>
                        </div>
                        <h3 className="mt-1 font-serif text-base font-semibold text-[#1f261e]">
                          {entry.materialLabel}
                        </h3>
                      </div>
                      <div className="text-right font-mono text-xs">
                        <p className="text-sm font-semibold tabular-nums text-[#2e5a27]">
                          {entry.quantityKg} kg
                        </p>
                        <p className="text-[#596157]">-{entry.co2SavedKg} kg CO₂e</p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#e4dfd5] pt-2.5 text-xs">
                      <span className="text-[#596157]">
                        {entry.status === 'disponibile'
                          ? 'Sottoprodotto disponibile tra soci'
                          : `Prenotato (${entry.partnerName})`}
                      </span>
                      {entry.status === 'disponibile' ? (
                        <button
                          type="button"
                          onClick={() =>
                            updateCircularEntryStatus(
                              entry.id,
                              'prenotato_socio',
                              `${baseStructure.name} (ritiro diretto)`
                            )
                          }
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#2e5a27] px-3 py-1.5 font-medium text-[#faf8f5] hover:bg-[#22441c] whitespace-nowrap shrink-0"
                        >
                          <Recycle className="h-3.5 w-3.5" />
                          Prenota sottoprodotto
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => updateCircularEntryStatus(entry.id, 'conferito')}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[#2e5a27] bg-white px-3 py-1.5 font-medium text-[#2e5a27] whitespace-nowrap shrink-0"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Conferma ritiro CER
                        </button>
                      )}
                    </div>
                  </article>
                ))}
              </>
            )}
          </div>
        </section>
      </div>
      )}

      {/* Sezione Inferiore a Tab: Movimenti & Ordini Rete | Registro CER & Bilancio ISO 21401 */}
      <section className="rounded-2xl border border-[#e4dfd5] bg-white p-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e4dfd5] pb-4">
          <div className="flex flex-wrap gap-1.5 rounded-xl border border-[#e4dfd5] bg-[#faf8f5] p-1 text-xs">
            <button
              type="button"
              onClick={() => setBottomTab('ordini')}
              className={`rounded-lg px-3.5 py-2 font-medium whitespace-nowrap shrink-0 ${
                bottomTab === 'ordini' ? 'bg-[#2e5a27] text-[#faf8f5]' : 'text-[#596157]'
              }`}
            >
              Movimenti &amp; Ordini Rete ({appState.exchanges.length})
            </button>
            <button
              type="button"
              onClick={() => setBottomTab('cer')}
              className={`rounded-lg px-3.5 py-2 font-medium whitespace-nowrap shrink-0 ${
                bottomTab === 'cer' ? 'bg-[#2e5a27] text-[#faf8f5]' : 'text-[#596157]'
              }`}
            >
              Registro CER &amp; Bilancio ISO 21401 ({appState.circularEntries.length})
            </button>
          </div>

          {bottomTab === 'cer' && (
            <div className="flex rounded-lg border border-[#e4dfd5] bg-[#faf8f5] p-0.5 text-xs">
              {(
                [
                  { id: 'tutti', label: 'Tutti' },
                  { id: 'scambi', label: 'Scambi Soci' },
                  { id: 'conferimenti', label: 'Conferimenti' },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setCerFilterTab(t.id)}
                  className={`rounded-md px-2.5 py-1 font-medium whitespace-nowrap ${
                    cerFilterTab === t.id ? 'bg-[#2e5a27] text-[#faf8f5]' : 'text-[#596157]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {bottomTab === 'ordini' ? (
          <div className="grid gap-6 lg:grid-cols-12">
            {!isStaffReadOnly && (
              <form
                onSubmit={handleCreateExchange}
                className="space-y-3 rounded-xl border border-[#e4dfd5] bg-[#faf8f5] p-5 lg:col-span-4"
              >
                <div className="flex items-center gap-2 border-b border-[#e4dfd5] pb-2.5">
                  <Truck className="h-4 w-4 text-[#2e5a27]" />
                  <h3 className="font-serif text-base font-semibold text-[#1f261e]">
                    Nuovo ordine interno filiera
                  </h3>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#1f261e]">
                    Azienda fornitrice
                  </label>
                  <select
                    value={fromAgriturismo}
                    onChange={(e) => setFromAgriturismo(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-white px-3 py-2 text-xs"
                  >
                    {appState.agriturismi.map((a) => (
                      <option key={a.id} value={a.name}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#1f261e]">
                    Struttura destinataria
                  </label>
                  <select
                    value={toAgriturismo}
                    onChange={(e) => setToAgriturismo(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-white px-3 py-2 text-xs"
                  >
                    {appState.agriturismi.map((a) => (
                      <option key={a.id} value={a.name}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#1f261e]">Prodotto</label>
                  <input
                    required
                    type="text"
                    value={exchangeProduct}
                    onChange={(e) => setExchangeProduct(e.target.value)}
                    placeholder="Es. Miele di tiglio bio o Albana Secco"
                    className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-white px-3 py-2 text-xs"
                  />
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block text-xs font-medium text-[#1f261e]">Qtà</label>
                    <input
                      required
                      type="number"
                      min={1}
                      value={exchangeQty}
                      onChange={(e) => setExchangeQty(Number(e.target.value))}
                      className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-white px-2.5 py-2 font-mono text-xs tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#1f261e]">Unità</label>
                    <select
                      value={exchangeUnit}
                      onChange={(e) => setExchangeUnit(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-white px-2 py-2 text-xs"
                    >
                      <option value="kg">kg</option>
                      <option value="bottiglie">bottiglie</option>
                      <option value="litri">litri</option>
                      <option value="cassette">cassette</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#1f261e]">Valore (€)</label>
                    <input
                      required
                      type="number"
                      min={1}
                      value={estimatedValueEur}
                      onChange={(e) => setEstimatedValueEur(Number(e.target.value))}
                      className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-white px-2.5 py-2 font-mono text-xs tabular-nums"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#2e5a27] px-4 py-2 text-xs font-medium text-[#faf8f5] hover:bg-[#22441c]"
                >
                  <Plus className="h-4 w-4" />
                  {isOnline ? 'Invia richiesta scambio' : 'Accoda scambio offline'}
                </button>
              </form>
            )}

            <div className={`overflow-x-auto ${isStaffReadOnly ? 'lg:col-span-12' : 'lg:col-span-8'}`}>
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#e4dfd5] bg-[#faf8f5] text-xs text-[#596157]">
                  <tr>
                    <th className="px-4 py-3 font-medium">ID</th>
                    <th className="px-4 py-3 font-medium">Tratta</th>
                    <th className="px-4 py-3 font-medium">Fornitura</th>
                    <th className="px-4 py-3 text-right font-medium">Valore</th>
                    <th className="px-4 py-3 font-medium">Stato</th>
                    {!isStaffReadOnly && (
                      <th className="px-4 py-3 text-right font-medium">Azione</th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e4dfd5]">
                  {appState.exchanges.map((ex) => (
                    <tr key={ex.id} className="hover:bg-[#faf8f5]">
                      <td className="px-4 py-3 font-mono text-xs text-[#1f261e]">{ex.id}</td>
                      <td className="px-4 py-3 text-xs text-[#596157]">
                        <span className="font-medium text-[#1f261e]">{ex.fromAgriturismo}</span>
                        <span className="mx-1.5 inline-block text-[#b85d3b]">→</span>
                        <span>{ex.toAgriturismo}</span>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-[#1f261e]">{ex.product}</p>
                        <p className="font-mono text-xs tabular-nums text-[#596157]">
                          {ex.quantity} {ex.unit} · {ex.synced ? 'Sincronizzato' : 'In coda'}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-[#1f261e]">
                        € {ex.estimatedValueEur}
                      </td>
                      <td className="px-4 py-3 text-xs font-semibold">
                        <span
                          className={
                            ex.status === 'consegnato'
                              ? 'text-[#2e5a27]'
                              : ex.status === 'in_transito'
                                ? 'text-[#b85d3b]'
                                : 'text-[#596157]'
                          }
                        >
                          {ex.status === 'consegnato'
                            ? 'Consegnato'
                            : ex.status === 'in_transito'
                              ? 'In transito'
                              : 'Richiesto'}
                        </span>
                      </td>
                      {!isStaffReadOnly && (
                        <td className="px-4 py-3 text-right">
                          {ex.status === 'richiesto' && (
                            <button
                              type="button"
                              onClick={() => advanceExchangeStatus(ex.id, 'in_transito')}
                              className="inline-flex items-center gap-1 rounded-lg bg-[#2e5a27] px-3 py-1.5 text-xs font-medium text-[#faf8f5] whitespace-nowrap"
                            >
                              Spedisci
                              <ArrowRight className="h-3 w-3" />
                            </button>
                          )}
                          {ex.status === 'in_transito' && (
                            <button
                              type="button"
                              onClick={() => advanceExchangeStatus(ex.id, 'consegnato')}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#e4dfd5] bg-white px-3 py-1.5 text-xs font-medium text-[#1f261e] whitespace-nowrap"
                            >
                              Conferma ricezione
                            </button>
                          )}
                          {ex.status === 'consegnato' && (
                            <span className="text-xs text-[#596157]">Completato</span>
                          )}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredCerEntries.map((entry) => (
              <article
                key={entry.id}
                className="flex flex-col justify-between gap-3 rounded-xl border border-[#e4dfd5] bg-[#faf8f5] p-4 sm:flex-row sm:items-center"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#596157]">
                    <span className="font-mono font-semibold text-[#b85d3b]">
                      CER {entry.cerCode}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{entry.agriturismoName}</span>
                    {!entry.synced && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-medium text-[#b85d3b]">In coda sync</span>
                      </>
                    )}
                  </div>
                  <h3 className="mt-1 font-medium text-[#1f261e]">{entry.materialLabel}</h3>
                  <p className="mt-0.5 text-xs text-[#596157]">
                    {DESTINATION_LABELS[entry.destination]} →{' '}
                    <strong className="text-[#1f261e]">{entry.partnerName}</strong>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-4">
                  <div className="text-right font-mono text-xs tabular-nums">
                    <p className="text-sm font-semibold text-[#1f261e]">{entry.quantityKg} kg</p>
                    <p className="text-[#2e5a27]">
                      -{entry.co2SavedKg} kg CO₂e · +{entry.iso21401ContributionPoints} pt ISO
                    </p>
                  </div>

                  {!isStaffReadOnly && entry.status === 'disponibile' && (
                    <button
                      type="button"
                      onClick={() =>
                        updateCircularEntryStatus(
                          entry.id,
                          'prenotato_socio',
                          `${baseStructure.name} (ritiro diretto)`
                        )
                      }
                      className="rounded-lg bg-[#2e5a27] px-3 py-1.5 text-xs font-medium text-[#faf8f5] hover:bg-[#22441c] whitespace-nowrap shrink-0"
                    >
                      Prenota ritiro ({baseStructure.province})
                    </button>
                  )}
                  {!isStaffReadOnly && entry.status === 'prenotato_socio' && (
                    <button
                      type="button"
                      onClick={() => updateCircularEntryStatus(entry.id, 'conferito')}
                      className="rounded-lg border border-[#2e5a27] bg-white px-3 py-1.5 text-xs font-medium text-[#2e5a27] hover:bg-[#eef3ec] whitespace-nowrap shrink-0"
                    >
                      Conferma conferimento
                    </button>
                  )}
                  {(isStaffReadOnly || entry.status === 'conferito') && (
                    <span className="text-xs font-semibold text-[#2e5a27]">
                      {entry.status === 'conferito'
                        ? 'Valorizzato'
                        : entry.status === 'prenotato_socio'
                          ? 'Prenotato'
                          : 'Disponibile'}
                    </span>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
