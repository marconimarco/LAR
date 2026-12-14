import React, { useMemo, useState } from 'react';
import { Check, Database, Plus, X } from 'lucide-react';
import { useLar } from '../context/LarContext';
import { ITALIAN_REGIONS, getProvinceInfo } from '../data/italyRegionsMap';
import type { Agriturismo, AgriturismoStatus } from '../types/lar';

export const AdminStructuresPage: React.FC = () => {
  const { appState, updateAgriturismoStatus, updateAgriturismoRag, addAgriturismo } = useLar();
  const [showAddForm, setShowAddForm] = useState(false);
  const [name, setName] = useState('');
  const [selectedRegionId, setSelectedRegionId] = useState<string>('emilia-romagna');
  const [province, setProvince] = useState<string>('BO');
  const [municipality, setMunicipality] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [roomsTotal, setRoomsTotal] = useState(6);
  const [annualFeeEur, setAnnualFeeEur] = useState(650);
  const [pricePerNightEur, setPricePerNightEur] = useState(115);
  const [description, setDescription] = useState('');

  const availableProvinces = useMemo(() => {
    return ITALIAN_REGIONS.find((r) => r.id === selectedRegionId)?.provinces ?? [];
  }, [selectedRegionId]);

  // Editor RAG per singola struttura
  const [editingRagTarget, setEditingRagTarget] = useState<Agriturismo | null>(null);
  const [editDescription, setEditDescription] = useState('');
  const [editRagNotes, setEditRagNotes] = useState('');
  const [editSpecialties, setEditSpecialties] = useState('');
  const [editAllergens, setEditAllergens] = useState('');
  const [editPrice, setEditPrice] = useState(110);
  const [ragFeedback, setRagFeedback] = useState<string | null>(null);

  const openRagEditor = (item: Agriturismo) => {
    setEditingRagTarget(item);
    setEditDescription(item.description);
    setEditRagNotes(item.ragNotes ?? '');
    setEditSpecialties(item.specialties.join(', '));
    setEditAllergens(item.allergenOptions.join(', '));
    setEditPrice(item.pricePerNightEur);
    setRagFeedback(null);
  };

  const handleSaveRag = (event: React.FormEvent) => {
    event.preventDefault();
    if (!editingRagTarget) return;
    updateAgriturismoRag(editingRagTarget.id, {
      description: editDescription.trim(),
      ragNotes: editRagNotes.trim(),
      specialties: editSpecialties
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      allergenOptions: editAllergens
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      pricePerNightEur: Math.max(40, Number(editPrice) || editingRagTarget.pricePerNightEur),
    });
    setRagFeedback(`Scheda e base conoscenza RAG salvate per ${editingRagTarget.name}.`);
    setEditingRagTarget(null);
  };

  const handleCreate = (event: React.FormEvent) => {
    event.preventDefault();
    if (!name.trim() || !municipality.trim() || !ownerName.trim()) return;
    const regionObj = ITALIAN_REGIONS.find((r) => r.id === selectedRegionId);
    const provInfo = getProvinceInfo(province);
    const regionName = provInfo?.regionName ?? regionObj?.name ?? 'Italia';
    addAgriturismo({
      name: name.trim(),
      region: regionName,
      province,
      municipality: `${municipality.trim()} (${province})`,
      ownerName: ownerName.trim(),
      roomsTotal,
      annualFeeEur,
      pricePerNightEur,
      description:
        description.trim() ||
        `Nuova struttura agrituristica in ${regionName} aderente alla rete nazionale L.A.R.`,
    });
    setName('');
    setMunicipality('');
    setOwnerName('');
    setDescription('');
    setShowAddForm(false);
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 border-b border-[#e4dfd5] pb-5 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-medium text-[#b85d3b]">Anagrafica Associati L.A.R.</p>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-[#1f261e]">
            Gestione Strutture &amp; Quote Consortili
          </h1>
          <p className="mt-1 text-sm text-[#596157]">
            Amministrazione soci, stato di abilitazione nella rete pubblica, dati RAG per AI Concierge e regolarità dei versamenti annuali.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAddForm(true)}
          className="inline-flex items-center gap-2 rounded-lg bg-[#2e5a27] px-4 py-2 text-xs font-medium text-[#faf8f5] hover:bg-[#22441c] whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          Aggiungi associato
        </button>
      </div>

      {ragFeedback && (
        <div className="rounded-xl border border-[#2e5a27]/30 bg-[#eef3ec] p-4 text-xs text-[#2e5a27]">
          {ragFeedback}
        </div>
      )}

      {showAddForm && (
        <form
          onSubmit={handleCreate}
          className="space-y-4 rounded-2xl border border-[#e4dfd5] bg-white p-6"
        >
          <div className="flex items-center justify-between border-b border-[#e4dfd5] pb-3">
            <h2 className="font-serif text-lg font-semibold text-[#1f261e]">
              Nuovo Agriturismo Associato
            </h2>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              aria-label="Chiudi modulo"
              className="rounded-lg p-1 text-[#596157] hover:bg-[#f3efe8]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="block text-xs font-medium text-[#1f261e]">Nome struttura</label>
              <input
                required
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Es. Corte del Navile"
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1f261e]">Regione</label>
              <select
                value={selectedRegionId}
                onChange={(e) => {
                  const nextRegionId = e.target.value;
                  setSelectedRegionId(nextRegionId);
                  const firstProv = ITALIAN_REGIONS.find((r) => r.id === nextRegionId)?.provinces[0];
                  if (firstProv) setProvince(firstProv.code);
                }}
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm"
              >
                {ITALIAN_REGIONS.map((reg) => (
                  <option key={reg.id} value={reg.id}>
                    {reg.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1f261e]">Provincia</label>
              <select
                value={province}
                onChange={(e) => setProvince(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm"
              >
                {availableProvinces.map((prov) => (
                  <option key={prov.code} value={prov.code}>
                    {prov.name} ({prov.code})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1f261e]">Comune</label>
              <input
                required
                type="text"
                value={municipality}
                onChange={(e) => setMunicipality(e.target.value)}
                placeholder="Es. Bentivoglio"
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-4">
            <div>
              <label className="block text-xs font-medium text-[#1f261e]">Titolare</label>
              <input
                required
                type="text"
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1f261e]">Camere</label>
              <input
                required
                type="number"
                min={1}
                value={roomsTotal}
                onChange={(e) => setRoomsTotal(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1f261e]">Quota annua (€)</label>
              <input
                required
                type="number"
                min={100}
                value={annualFeeEur}
                onChange={(e) => setAnnualFeeEur(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1f261e]">Tariffa notte (€)</label>
              <input
                required
                type="number"
                min={40}
                value={pricePerNightEur}
                onChange={(e) => setPricePerNightEur(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm tabular-nums"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#1f261e]">
              Descrizione iniziale (usata anche da AI Concierge RAG)
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="rounded-lg border border-[#e4dfd5] bg-white px-4 py-2 text-xs font-medium"
            >
              Annulla
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#2e5a27] px-5 py-2 text-xs font-medium text-[#faf8f5]"
            >
              Salva associato
            </button>
          </div>
        </form>
      )}

      {editingRagTarget && (
        <form
          onSubmit={handleSaveRag}
          className="space-y-4 rounded-2xl border border-[#2e5a27]/40 bg-white p-6"
        >
          <div className="flex items-center justify-between border-b border-[#e4dfd5] pb-3">
            <div className="flex items-center gap-2">
              <Database className="h-4 w-4 text-[#2e5a27]" />
              <h2 className="font-serif text-lg font-semibold text-[#1f261e]">
                Aggiorna Contenuti &amp; RAG AI Concierge — {editingRagTarget.name}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setEditingRagTarget(null)}
              aria-label="Chiudi editor RAG"
              className="rounded-lg p-1 text-[#596157] hover:bg-[#f3efe8]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-[#1f261e]">Tariffa notte (€)</label>
              <input
                type="number"
                min={40}
                value={editPrice}
                onChange={(e) => setEditPrice(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1f261e]">
                Specialità (separate da virgola)
              </label>
              <input
                type="text"
                value={editSpecialties}
                onChange={(e) => setEditSpecialties(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1f261e]">
                Allergeni / Diete (separate da virgola)
              </label>
              <input
                type="text"
                value={editAllergens}
                onChange={(e) => setEditAllergens(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#1f261e]">Descrizione pubblica</label>
            <textarea
              rows={2}
              value={editDescription}
              onChange={(e) => setEditDescription(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#1f261e]">
              Note RAG per AI Concierge (orari cantina, eventi, info ospiti)
            </label>
            <textarea
              rows={2}
              value={editRagNotes}
              onChange={(e) => setEditRagNotes(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm"
            />
          </div>

          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setEditingRagTarget(null)}
              className="rounded-lg border border-[#e4dfd5] bg-white px-4 py-2 text-xs font-medium"
            >
              Annulla
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#2e5a27] px-5 py-2 text-xs font-medium text-[#faf8f5]"
            >
              Salva dati RAG
            </button>
          </div>
        </form>
      )}

      <section className="rounded-2xl border border-[#e4dfd5] bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#e4dfd5] bg-[#faf8f5] text-xs text-[#596157]">
              <tr>
                <th className="px-6 py-3 font-medium">Struttura</th>
                <th className="px-6 py-3 font-medium">Titolare</th>
                <th className="px-6 py-3 text-right font-medium">Camere</th>
                <th className="px-6 py-3 text-right font-medium">Ricavi mese</th>
                <th className="px-6 py-3 font-medium">Quota annua</th>
                <th className="px-6 py-3 font-medium">Stato rete</th>
                <th className="px-6 py-3 text-right font-medium">Azioni</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e4dfd5]">
              {appState.agriturismi.map((item) => (
                <tr key={item.id} className="hover:bg-[#faf8f5]">
                  <td className="px-6 py-3.5">
                    <p className="font-medium text-[#1f261e]">{item.name}</p>
                    <p className="text-xs text-[#596157]">{item.municipality}</p>
                  </td>
                  <td className="px-6 py-3.5 text-xs text-[#596157]">{item.ownerName}</td>
                  <td className="px-6 py-3.5 text-right font-mono text-xs tabular-nums text-[#1f261e]">
                    {item.roomsOccupied}/{item.roomsTotal}
                  </td>
                  <td className="px-6 py-3.5 text-right font-mono tabular-nums text-[#1f261e]">
                    € {item.monthlyRevenueEur.toLocaleString('it-IT')}
                  </td>
                  <td className="px-6 py-3.5 text-xs">
                    <span className="font-mono tabular-nums text-[#1f261e]">
                      € {item.annualFeeEur}
                    </span>
                    <span aria-hidden="true"> · </span>
                    <span className={item.feePaid ? 'font-semibold text-[#2e5a27]' : 'font-semibold text-[#b85d3b]'}>
                      {item.feePaid ? 'Pagata' : 'In sospeso'}
                    </span>
                  </td>
                  <td className="px-6 py-3.5 text-xs">
                    <select
                      aria-label={`Stato ${item.name}`}
                      value={item.status}
                      onChange={(e) =>
                        updateAgriturismoStatus(item.id, e.target.value as AgriturismoStatus)
                      }
                      className="rounded-lg border border-[#e4dfd5] bg-white px-2.5 py-1 text-xs"
                    >
                      <option value="attivo">Attivo</option>
                      <option value="revisione">In revisione</option>
                      <option value="sospeso">Sospeso</option>
                    </select>
                  </td>
                  <td className="px-6 py-3.5 text-right">
                    <div className="flex flex-wrap justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => openRagEditor(item)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#2e5a27]/30 bg-[#eef3ec] px-2.5 py-1.5 text-xs font-medium text-[#2e5a27] hover:bg-[#e0ebe0] whitespace-nowrap"
                      >
                        <Database className="h-3.5 w-3.5" />
                        RAG AI
                      </button>
                      {!item.feePaid ? (
                        <button
                          type="button"
                          onClick={() => updateAgriturismoStatus(item.id, item.status, true)}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#2e5a27] px-3 py-1.5 text-xs font-medium text-[#faf8f5] whitespace-nowrap"
                        >
                          <Check className="h-3.5 w-3.5" />
                          Registra saldo
                        </button>
                      ) : (
                        <span className="self-center text-xs text-[#596157]">In regola</span>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
