import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  MapPin,
  PlusCircle,
  Tractor,
  Wrench,
} from 'lucide-react';
import { useLar } from '../context/LarContext';
import { SHARED_EQUIPMENT_CATALOG } from '../data/seedData';
import type { MaintenanceAssetCategory } from '../types/lar';
import { getStructureCoords, roadDistanceKm } from '../utils/quboSolver';

function getDueStatus(dueIso: string): {
  label: string;
  severity: 'scaduta' | 'in_scadenza' | 'regolare';
} {
  const now = new Date('2026-12-10T12:00:00Z').getTime();
  const due = new Date(`${dueIso}T12:00:00Z`).getTime();
  const days = Math.round((due - now) / (1000 * 60 * 60 * 24));
  if (days < 0) {
    return { label: `Scaduta da ${Math.abs(days)} gg`, severity: 'scaduta' };
  }
  if (days <= 15) {
    return { label: `In scadenza tra ${days} gg`, severity: 'in_scadenza' };
  }
  return { label: `Regolare (${dueIso})`, severity: 'regolare' };
}

export const EquipmentMaintenancePage: React.FC = () => {
  const {
    activeProfile,
    appState,
    addMaintenanceItem,
    completeMaintenanceItem,
    bookSharedEquipment,
    toggleEquipmentBookingStatus,
  } = useLar();

  const myStructure =
    appState.agriturismi.find((a) => a.id === activeProfile.structureId) ?? appState.agriturismi[0];

  const isStaff = activeProfile.role === 'staff';
  const [activeTab, setActiveTab] = useState<'manutenzioni' | 'sharing'>(
    isStaff ? 'sharing' : 'manutenzioni'
  );

  // Form nuova manutenzione
  const [assetName, setAssetName] = useState<string>('');
  const [category, setCategory] = useState<MaintenanceAssetCategory>('Impianto Cantina');
  const [dueDate, setDueDate] = useState<string>('2027-01-20');
  const [intervalMonths, setIntervalMonths] = useState<number>(6);
  const [meterReading, setMeterReading] = useState<string>('Controllo periodico');
  const [maintNotes, setMaintNotes] = useState<string>('');
  const [maintFeedback, setMaintFeedback] = useState<string | null>(null);

  // Form prenotazione attrezzatura condivisa
  const [selectedEquipmentId, setSelectedEquipmentId] = useState<string>(
    SHARED_EQUIPMENT_CATALOG[1]?.id ?? 'EQP-02'
  );
  const [startDate, setStartDate] = useState<string>('2026-12-18');
  const [endDate, setEndDate] = useState<string>('2026-12-19');
  const [purpose, setPurpose] = useState<string>('');
  const [bookingFeedback, setBookingFeedback] = useState<string | null>(null);

  const visibleMaintenance = useMemo(() => {
    const items =
      activeProfile.role === 'admin'
        ? appState.maintenanceItems
        : appState.maintenanceItems.filter((m) => m.agriturismoId === myStructure.id);
    return [...items].sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  }, [activeProfile.role, appState.maintenanceItems, myStructure.id]);

  const counts = useMemo(() => {
    let overdue = 0;
    let soon = 0;
    for (const item of visibleMaintenance) {
      const st = getDueStatus(item.dueDate);
      if (st.severity === 'scaduta') overdue += 1;
      else if (st.severity === 'in_scadenza') soon += 1;
    }
    return { overdue, soon };
  }, [visibleMaintenance]);

  const equipmentWithDistance = useMemo(() => {
    const myCoord = getStructureCoords(myStructure);
    return SHARED_EQUIPMENT_CATALOG.map((eq) => {
      const ownerCoord = getStructureCoords({
        id: eq.ownerAgriturismoId,
        province: eq.province,
      });
      const distanceKm =
        eq.ownerAgriturismoId === myStructure.id ? 0 : roadDistanceKm(myCoord, ownerCoord);
      return { ...eq, distanceKm };
    }).sort((a, b) => a.distanceKm - b.distanceKm);
  }, [myStructure]);

  const handleAddMaintenance = (event: React.FormEvent) => {
    event.preventDefault();
    if (isStaff || !assetName.trim()) return;
    const created = addMaintenanceItem({
      agriturismoId: myStructure.id,
      assetName,
      category,
      dueDate,
      intervalMonths,
      meterReading,
      notes: maintNotes,
    });
    setMaintFeedback(
      `Scadenza ${created.id} (${created.assetName}) registrata nel piano manutenzioni e aggiunta automaticamente al calendario di Campagna & Cantina (${created.dueDate}).`
    );
    setAssetName('');
    setMaintNotes('');
  };

  const handleBookEquipment = (event: React.FormEvent) => {
    event.preventDefault();
    if (isStaff) return;
    const target = SHARED_EQUIPMENT_CATALOG.find((e) => e.id === selectedEquipmentId);
    if (!target || !purpose.trim()) return;
    const created = bookSharedEquipment({
      equipmentId: target.id,
      equipmentName: target.name,
      ownerAgriturismoName: target.ownerAgriturismoName,
      borrowerAgriturismoName: myStructure.name,
      startDate,
      endDate,
      purpose,
    });
    setBookingFeedback(
      `Prenotazione ${created.id} confermata per "${created.equipmentName}" (${created.startDate} → ${created.endDate}).`
    );
    setPurpose('');
  };

  const activeLoansCount = appState.equipmentBookings.filter((b) => b.status === 'prenotata').length;
  const returnedLoansCount = appState.equipmentBookings.filter((b) => b.status === 'restituita').length;
  const lentToOthers = appState.equipmentBookings.filter(
    (b) => b.ownerAgriturismoName === myStructure.name
  );
  const borrowedByUs = appState.equipmentBookings.filter(
    (b) => b.borrowerAgriturismoName === myStructure.name
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 border-b border-[#e4dfd5] pb-5 lg:flex-row lg:items-end">
        <div>
          <p className="text-xs font-medium text-[#b85d3b]">
            Modulo E · {isStaff ? 'Panoramica Parco Macchine Condiviso' : 'Continuità Impianti & Parco Macchine Condiviso'}
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-[#1f261e]">
            {isStaff
              ? 'Panoramica Scambi Attrezzature tra Agriturismi'
              : 'Sharing Attrezzature & Manutenzioni'}
          </h1>
          <p className="mt-1 text-sm text-[#596157]">
            {isStaff
              ? 'Monitoraggio in sola lettura dei mezzi condivisi tra i proprietari della rete L.A.R. e dei prestiti in corso.'
              : 'Scadenzario manutenzioni impianti e mezzi agricoli con prenotazione attrezzature condivise tra agriturismi vicini.'}
          </p>
        </div>

        {!isStaff && (
          <div className="flex rounded-xl border border-[#e4dfd5] bg-white p-1 shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('manutenzioni')}
              className={`rounded-lg px-3 py-2 text-xs font-medium whitespace-nowrap ${
                activeTab === 'manutenzioni' ? 'bg-[#2e5a27] text-[#faf8f5]' : 'text-[#596157]'
              }`}
            >
              Scadenze Manutenzioni ({visibleMaintenance.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('sharing')}
              className={`rounded-lg px-3 py-2 text-xs font-medium whitespace-nowrap ${
                activeTab === 'sharing' ? 'bg-[#2e5a27] text-[#faf8f5]' : 'text-[#596157]'
              }`}
            >
              Sharing Attrezzature ({SHARED_EQUIPMENT_CATALOG.length})
            </button>
          </div>
        )}
      </div>

      {/* KPI Riepilogo */}
      {isStaff ? (
        <div className="space-y-4">
          <div className="rounded-xl border border-[#2e5a27]/25 bg-[#eef3ec] px-4 py-3 text-xs text-[#1f261e]">
            <strong>Vista Staff L.A.R. (Sola Lettura):</strong> le scadenze interne dei singoli poderi e le prenotazioni sono gestite direttamente dai proprietari degli agriturismi. Qui controlli quali attrezzature vengono scambiate nella rete.
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-[#e4dfd5] bg-white p-5">
              <p className="text-xs font-medium text-[#596157]">Attrezzature in rete</p>
              <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#2e5a27]">
                {SHARED_EQUIPMENT_CATALOG.length}
              </p>
            </div>
            <div className="rounded-2xl border border-[#e4dfd5] bg-white p-5">
              <p className="text-xs font-medium text-[#596157]">Scambi attivi ora</p>
              <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#b85d3b]">
                {activeLoansCount}
              </p>
            </div>
            <div className="rounded-2xl border border-[#e4dfd5] bg-white p-5">
              <p className="text-xs font-medium text-[#596157]">Restituzioni completate</p>
              <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#1f261e]">
                {returnedLoansCount}
              </p>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div
            className={`rounded-2xl border p-5 ${
              counts.overdue > 0 ? 'border-[#b85d3b] bg-[#f9efe9]' : 'border-[#e4dfd5] bg-white'
            }`}
          >
            <p className="text-xs font-medium text-[#596157]">Manutenzioni Scadute</p>
            <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#b85d3b]">
              {counts.overdue}
            </p>
          </div>
          <div className="rounded-2xl border border-[#e4dfd5] bg-white p-5">
            <p className="text-xs font-medium text-[#596157]">In Scadenza (≤ 15 giorni)</p>
            <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#8d5f14]">
              {counts.soon}
            </p>
          </div>
          <div className="rounded-2xl border border-[#e4dfd5] bg-white p-5">
            <p className="text-xs font-medium text-[#596157]">Attrezzature in Sharing</p>
            <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#2e5a27]">
              {SHARED_EQUIPMENT_CATALOG.length}
            </p>
          </div>
          <div className="rounded-2xl border border-[#e4dfd5] bg-white p-5">
            <p className="text-xs font-medium text-[#596157]">Prestiti Attivi in Rete</p>
            <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#1f261e]">
              {activeLoansCount}
            </p>
          </div>
        </div>
      )}

      {/* TAB 1: Scadenze Manutenzioni (solo Proprietari e Admin) */}
      {!isStaff && activeTab === 'manutenzioni' && (
        <div className="grid gap-8 lg:grid-cols-12">
          <form
            onSubmit={handleAddMaintenance}
            className="space-y-4 rounded-2xl border border-[#e4dfd5] bg-white p-6 lg:col-span-5"
          >
            <div className="flex items-center gap-2 border-b border-[#e4dfd5] pb-3">
              <PlusCircle className="h-4 w-4 text-[#2e5a27]" />
              <h2 className="font-serif text-lg font-semibold text-[#1f261e]">
                Nuova Scadenza Impianto / Mezzo
              </h2>
            </div>

            {maintFeedback && (
              <div className="flex items-start gap-2 rounded-xl border border-[#2e5a27]/30 bg-[#eef3ec] p-3 text-xs text-[#2e5a27]">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{maintFeedback}</span>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-[#1f261e]">
                Impianto o mezzo agricolo
              </label>
              <input
                type="text"
                required
                placeholder="Es. Pompa travaso inox o Caldaia biomassa"
                value={assetName}
                onChange={(e) => setAssetName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#1f261e]">Categoria</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as MaintenanceAssetCategory)}
                  className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm"
                >
                  <option value="Impianto Cantina">Impianto Cantina</option>
                  <option value="Mezzo Agricolo">Mezzo Agricolo</option>
                  <option value="Energia & FV">Energia &amp; FV</option>
                  <option value="Ospitalità & E-Bike">Ospitalità &amp; E-Bike</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#1f261e]">Prossima scadenza</label>
                <input
                  type="date"
                  required
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#1f261e]">
                  Frequenza (mesi)
                </label>
                <input
                  type="number"
                  min={1}
                  max={36}
                  required
                  value={intervalMonths}
                  onChange={(e) => setIntervalMonths(Number(e.target.value) || 6)}
                  className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 font-mono text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#1f261e]">
                  Contatore / Parametro
                </label>
                <input
                  type="text"
                  required
                  value={meterReading}
                  onChange={(e) => setMeterReading(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#1f261e]">Note intervento</label>
              <textarea
                rows={2}
                value={maintNotes}
                onChange={(e) => setMaintNotes(e.target.value)}
                placeholder="Verifiche tecniche richieste o officina convenzionata..."
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] p-3 text-sm"
              />
            </div>

            <button
              type="submit"
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#2e5a27] px-4 py-2.5 text-xs font-medium text-[#faf8f5] hover:bg-[#22441c]"
            >
              <CalendarClock className="h-4 w-4" />
              Aggiungi a Scadenzario
            </button>
          </form>

          <section className="space-y-4 lg:col-span-7">
            {visibleMaintenance.map((item) => {
              const dueInfo = getDueStatus(item.dueDate);
              return (
                <article
                  key={item.id}
                  className="rounded-2xl border border-[#e4dfd5] bg-white p-5 space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span
                          className={`inline-flex items-center gap-1 rounded px-2 py-0.5 font-semibold ${
                            dueInfo.severity === 'scaduta'
                              ? 'bg-[#f9efe9] text-[#b85d3b]'
                              : dueInfo.severity === 'in_scadenza'
                                ? 'bg-[#fdf7ec] text-[#8d5f14]'
                                : 'bg-[#eef3ec] text-[#2e5a27]'
                          }`}
                        >
                          {dueInfo.severity !== 'regolare' && (
                            <AlertTriangle className="h-3 w-3" />
                          )}
                          {dueInfo.label}
                        </span>
                        <span className="text-[#596157]">· {item.category}</span>
                        <span className="text-[#596157]">· {item.agriturismoName}</span>
                        {!item.synced && (
                          <span className="font-medium text-[#b85d3b]">· In coda sync</span>
                        )}
                      </div>
                      <h3 className="mt-1.5 font-serif text-lg font-semibold text-[#1f261e]">
                        {item.assetName}
                      </h3>
                    </div>

                    <button
                      type="button"
                      onClick={() => completeMaintenanceItem(item.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#2e5a27] px-3 py-1.5 text-xs font-medium text-[#faf8f5] hover:bg-[#22441c] whitespace-nowrap"
                    >
                      <Wrench className="h-3.5 w-3.5" />
                      Registra eseguita
                    </button>
                  </div>

                  {item.notes && <p className="text-xs text-[#596157]">{item.notes}</p>}

                  <div className="flex flex-wrap gap-4 border-t border-[#e4dfd5] pt-2.5 font-mono text-[11px] text-[#596157]">
                    <span>Ultimo intervento: {item.lastCompletedAt}</span>
                    <span>Frequenza: ogni {item.intervalMonths} mesi</span>
                    <span>Rilievo: {item.meterReading}</span>
                  </div>
                </article>
              );
            })}
          </section>
        </div>
      )}

      {/* TAB 2 / Vista Staff: Sharing Attrezzature */}
      {(isStaff || activeTab === 'sharing') && (
        <div className="grid gap-8 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-7">
            <h2 className="font-serif text-lg font-semibold text-[#1f261e]">
              Catalogo Mezzi e Impianti Condivisi nella Rete ({equipmentWithDistance.length})
            </h2>
            {equipmentWithDistance.map((eq) => {
              const selected = !isStaff && selectedEquipmentId === eq.id;
              return (
                <article
                  key={eq.id}
                  className={`rounded-2xl border p-5 transition-colors ${
                    selected ? 'border-[#2e5a27] bg-[#eef3ec]' : 'border-[#e4dfd5] bg-white'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 text-xs">
                        <span className="font-mono font-semibold text-[#b85d3b]">{eq.id}</span>
                        <span className="text-[#596157]">· {eq.category}</span>
                        <span className="inline-flex items-center gap-1 font-mono text-[#2e5a27]">
                          <MapPin className="h-3 w-3" />
                          {eq.distanceKm === 0 ? 'Sede base' : `${eq.distanceKm} km`}
                        </span>
                      </div>
                      <h3 className="mt-1 font-serif text-lg font-semibold text-[#1f261e]">
                        {eq.name}
                      </h3>
                      <p className="mt-0.5 text-xs text-[#596157]">
                        Proprietario: <strong className="text-[#1f261e]">{eq.ownerAgriturismoName}</strong> ({eq.province})
                      </p>
                      <p className="mt-2 text-xs leading-relaxed text-[#596157]">{eq.specs}</p>
                    </div>

                    {!isStaff && (
                      <button
                        type="button"
                        onClick={() => setSelectedEquipmentId(eq.id)}
                        className={`rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
                          selected
                            ? 'bg-[#2e5a27] text-[#faf8f5]'
                            : 'border border-[#e4dfd5] bg-[#faf8f5] text-[#1f261e]'
                        }`}
                      >
                        {selected ? 'Selezionata' : 'Prenota'}
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>

          <div className="space-y-6 lg:col-span-5">
            {!isStaff && (
              <form
                onSubmit={handleBookEquipment}
                className="space-y-4 rounded-2xl border border-[#e4dfd5] bg-white p-6"
              >
                <div className="flex items-center gap-2 border-b border-[#e4dfd5] pb-3">
                  <Tractor className="h-4 w-4 text-[#2e5a27]" />
                  <h2 className="font-serif text-lg font-semibold text-[#1f261e]">
                    Prenota Attrezzatura Condivisa
                  </h2>
                </div>

                {bookingFeedback && (
                  <div className="flex items-start gap-2 rounded-xl border border-[#2e5a27]/30 bg-[#eef3ec] p-3 text-xs text-[#2e5a27]">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{bookingFeedback}</span>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-[#1f261e]">Attrezzatura</label>
                  <select
                    value={selectedEquipmentId}
                    onChange={(e) => setSelectedEquipmentId(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm"
                  >
                    {equipmentWithDistance.map((eq) => (
                      <option key={eq.id} value={eq.id}>
                        {eq.name} ({eq.ownerAgriturismoName})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[#1f261e]">Data ritiro</label>
                    <input
                      type="date"
                      required
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#1f261e]">Data rientro</label>
                    <input
                      type="date"
                      required
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#1f261e]">
                    Lavorazione prevista ({myStructure.name})
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Es. Trinciatura filari Pignoletto lato nord"
                    value={purpose}
                    onChange={(e) => setPurpose(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full rounded-lg bg-[#2e5a27] px-4 py-2.5 text-xs font-medium text-[#faf8f5] hover:bg-[#22441c]"
                >
                  Conferma prenotazione condivisa
                </button>
              </form>
            )}

            {!isStaff && (
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl border border-[#e4dfd5] bg-white p-3.5">
                  <p className="text-[#596157]">Prestate ad altri soci</p>
                  <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-[#2e5a27]">
                    {lentToOthers.length}
                  </p>
                </div>
                <div className="rounded-xl border border-[#e4dfd5] bg-white p-3.5">
                  <p className="text-[#596157]">Prenotate da te</p>
                  <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-[#b85d3b]">
                    {borrowedByUs.length}
                  </p>
                </div>
              </div>
            )}

            <section className="space-y-3 rounded-2xl border border-[#e4dfd5] bg-white p-6">
              <div className="border-b border-[#e4dfd5] pb-2.5">
                <h3 className="font-serif text-base font-semibold text-[#1f261e]">
                  Scambi Attrezzature tra Agriturismi ({appState.equipmentBookings.length})
                </h3>
                <p className="text-[11px] text-[#596157]">
                  Chi mette a disposizione il mezzo (Dà) e chi lo riceve in utilizzo (Riceve).
                </p>
              </div>
              {appState.equipmentBookings.map((bk) => (
                <div
                  key={bk.id}
                  className="rounded-xl border border-[#e4dfd5] bg-[#faf8f5] p-3.5 text-xs space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-semibold text-[#b85d3b]">{bk.id}</span>
                    <span
                      className={`font-semibold ${
                        bk.status === 'restituita' ? 'text-[#2e5a27]' : 'text-[#8d5f14]'
                      }`}
                    >
                      {bk.status === 'prenotata' ? 'In uso / prestito attivo' : 'Restituita'}
                    </span>
                  </div>
                  <p className="font-serif text-sm font-semibold text-[#1f261e]">
                    {bk.equipmentName}
                  </p>
                  <div className="grid grid-cols-2 gap-2 rounded-lg border border-[#e4dfd5] bg-white p-2.5">
                    <div>
                      <span className="block text-[10px] font-semibold uppercase tracking-wide text-[#2e5a27]">
                        Chi Dà (Proprietario)
                      </span>
                      <strong className="text-[#1f261e]">{bk.ownerAgriturismoName}</strong>
                    </div>
                    <div>
                      <span className="block text-[10px] font-semibold uppercase tracking-wide text-[#b85d3b]">
                        Chi Riceve (Richiedente)
                      </span>
                      <strong className="text-[#1f261e]">{bk.borrowerAgriturismoName}</strong>
                    </div>
                  </div>
                  <p className="font-mono text-[11px] text-[#596157]">
                    Periodo: {bk.startDate} → {bk.endDate}
                  </p>
                  {bk.purpose && <p className="text-[#596157]">Uso: {bk.purpose}</p>}
                  {!isStaff && (
                    <button
                      type="button"
                      onClick={() => toggleEquipmentBookingStatus(bk.id)}
                      className="rounded border border-[#e4dfd5] bg-white px-2.5 py-1 text-[11px] font-medium text-[#1f261e] hover:bg-[#f3efe8]"
                    >
                      {bk.status === 'prenotata' ? 'Segna restituita' : 'Riapri prenotazione'}
                    </button>
                  )}
                </div>
              ))}
            </section>
          </div>
        </div>
      )}
    </div>
  );
};
