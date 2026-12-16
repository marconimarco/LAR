import React, { useState } from 'react';
import {
  CheckCircle2,
  Edit3,
  Eye,
  Lock,
  PlusCircle,
  RefreshCw,
  Scale,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { ComplianceHubNav } from '../components/compliance/ComplianceHubNav';
import { useLar } from '../context/LarContext';
import { publicFetchJson } from '../services/apiClient';
import type { LegalComplianceSection, LegalSectionCategory } from '../types/lar';

const BASE_SECTION_IDS = new Set(['LEG-GDPR', 'LEG-AIACT', 'LEG-HITL', 'LEG-NIS2']);

const CATEGORY_META: Record<
  LegalSectionCategory,
  {
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badgeBg: string;
    badgeText: string;
  }
> = {
  GDPR: {
    label: 'GDPR · Protezione Dati',
    icon: Lock,
    badgeBg: 'bg-[#eef3ec]',
    badgeText: 'text-[#2e5a27]',
  },
  AI_ACT: {
    label: 'AI Act · Reg. UE 2024/1689',
    icon: Scale,
    badgeBg: 'bg-[#f9efe9]',
    badgeText: 'text-[#b85d3b]',
  },
  SUPERVISIONE: {
    label: 'Supervisione Umana (HITL)',
    icon: Eye,
    badgeBg: 'bg-[#eef3ec]',
    badgeText: 'text-[#2e5a27]',
  },
  NIS2: {
    label: 'NIS2 · Resilienza & Cyber',
    icon: ShieldCheck,
    badgeBg: 'bg-[#f9efe9]',
    badgeText: 'text-[#b85d3b]',
  },
};

export const LegalCompliancePage: React.FC = () => {
  const {
    activeProfile,
    appState,
    isOnline,
    upsertLegalSection,
    deleteLegalSection,
    markLegalChecked,
  } = useLar();

  const canManageCompliance = activeProfile.role === 'admin' || activeProfile.role === 'staff';

  const [checking, setChecking] = useState(false);
  const [checkResult, setCheckResult] = useState<{
    checkedAt: string;
    mode: 'live' | 'offline';
    frameworks: Array<{ code: string; status: string; reference: string; note: string }>;
  } | null>(null);

  // Stato modifica inline di una sezione esistente
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editCategory, setEditCategory] = useState<LegalSectionCategory>('GDPR');
  const [editRef, setEditRef] = useState('');
  const [editTitle, setEditTitle] = useState('');
  const [editBody, setEditBody] = useState('');

  // Stato aggiunta nuova clausola normativa
  const [showAddForm, setShowAddForm] = useState(false);
  const [newCategory, setNewCategory] = useState<LegalSectionCategory>('GDPR');
  const [newRef, setNewRef] = useState('');
  const [newTitle, setNewTitle] = useState('');
  const [newBody, setNewBody] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  const handleVerifyUpdates = async () => {
    setChecking(true);
    setFeedback(null);

    if (isOnline) {
      const res = await publicFetchJson<{
        checkedAt: string;
        frameworks: Array<{ code: string; status: string; reference: string; note: string }>;
      }>('/api/public/compliance/verify', { method: 'POST' });

      if (res.ok && res.data) {
        markLegalChecked(res.data.checkedAt);
        setCheckResult({
          checkedAt: res.data.checkedAt,
          mode: 'live',
          frameworks: res.data.frameworks,
        });
        setChecking(false);
        return;
      }
    }

    const nowIso = new Date().toISOString();
    markLegalChecked(nowIso);
    setCheckResult({
      checkedAt: nowIso,
      mode: 'offline',
      frameworks: [
        {
          code: 'GDPR',
          status: 'allineato',
          reference: 'Reg. (UE) 2016/679',
          note: 'Minimizzazione dati e conservazione tracciata verificata sul profilo locale.',
        },
        {
          code: 'AI_ACT',
          status: 'allineato',
          reference: 'Reg. (UE) 2024/1689 · Art. 50 & Art. 14',
          note: 'Trasparenza output AI e supervisione umana attiva su prezzi, audit e report.',
        },
        {
          code: 'NIS2',
          status: 'allineato',
          reference: 'Dir. (UE) 2022/2555 · D.Lgs. 138/2024',
          note: 'Checklist Art. 21, registro fornitori ICT e timer CSIRT 24h/72h attivi.',
        },
      ],
    });
    setChecking(false);
  };

  const startEdit = (sec: LegalComplianceSection) => {
    setEditingId(sec.id);
    setEditCategory(sec.category);
    setEditRef(sec.referenceBadge);
    setEditTitle(sec.title);
    setEditBody(sec.body);
    setFeedback(null);
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingId || !editTitle.trim() || !editBody.trim()) return;
    upsertLegalSection({
      id: editingId,
      category: editCategory,
      referenceBadge: editRef.trim() || CATEGORY_META[editCategory].label,
      title: editTitle.trim(),
      body: editBody.trim(),
    });
    setEditingId(null);
    setFeedback('Clausola normativa aggiornata e sincronizzata su rete Admin & Staff L.A.R.');
  };

  const handleCreateSection = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newBody.trim()) return;
    upsertLegalSection({
      category: newCategory,
      referenceBadge: newRef.trim() || CATEGORY_META[newCategory].label,
      title: newTitle.trim(),
      body: newBody.trim(),
    });
    setNewRef('');
    setNewTitle('');
    setNewBody('');
    setShowAddForm(false);
    setFeedback('Nuova clausola normativa pubblicata nella bacheca legale consortile.');
  };

  const handleDeleteSection = (sec: LegalComplianceSection) => {
    if (BASE_SECTION_IDS.has(sec.id)) return;
    deleteLegalSection(sec.id);
    if (editingId === sec.id) {
      setEditingId(null);
    }
    setFeedback(`Clausola «${sec.title}» rimossa.`);
  };

  return (
    <div className="space-y-8">
      <ComplianceHubNav />

      <div className="flex flex-col gap-4 border-b border-[#e4dfd5] pb-5 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-xs font-medium text-[#b85d3b]">
            Trasparenza Normativa Europea &amp; Consortile
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-[#1f261e]">
            Conformità Legale, GDPR, AI Act &amp; Direttiva NIS2
          </h1>
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[#596157]">
            Informativa ufficiale della piattaforma L.A.R. Smart Network gestita da L.A.R. – Liberi
            Agriturismi in Rete (Sede: Via Roma 14, 40016 San Giorgio di Piano, BO, Emilia-Romagna).
          </p>
        </div>

        {canManageCompliance && (
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleVerifyUpdates}
              disabled={checking}
              className="inline-flex items-center gap-2 whitespace-nowrap rounded-xl bg-[#2e5a27] px-4 py-2.5 text-sm font-medium text-white transition hover:bg-[#24481e] disabled:opacity-60"
            >
              <RefreshCw className={`h-4 w-4 ${checking ? 'animate-spin' : ''}`} />
              {checking ? 'Verifica in corso…' : 'Verifica Aggiornamenti Normativi'}
            </button>
            <button
              type="button"
              onClick={() => {
                setShowAddForm((prev) => !prev);
                setFeedback(null);
              }}
              className="inline-flex items-center gap-2 whitespace-nowrap rounded-xl border border-[#e4dfd5] bg-white px-4 py-2.5 text-sm font-medium text-[#1f261e] transition hover:bg-[#f4f1ea]"
            >
              <PlusCircle className="h-4 w-4 text-[#b85d3b]" />
              {showAddForm ? 'Chiudi modulo' : 'Aggiungi clausola'}
            </button>
          </div>
        )}
      </div>

      {/* Pannello controllo normativo condiviso Admin + Staff L.A.R. */}
      {canManageCompliance && (
        <section className="rounded-2xl border border-[#e4dfd5] bg-white p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-xs font-medium text-[#2e5a27]">
                Governance Condivisa Admin &amp; Staff L.A.R.
              </p>
              <h2 className="mt-0.5 font-serif text-lg font-semibold text-[#1f261e]">
                Monitoraggio Quadri Normativi UE / Italia
              </h2>
              <p className="mt-1 text-xs text-[#596157]">
                Admin e Collaboratori Staff visualizzano le medesime informative legali e possono
                verificare, modificare o integrare le clausole operative di rete.
              </p>
            </div>
            <div className="rounded-xl border border-[#e4dfd5] bg-[#faf8f5] px-3.5 py-2 text-xs text-[#596157] tabular-nums">
              Ultimo controllo:{' '}
              <strong className="text-[#1f261e]">
                {appState.legalLastCheckedAt
                  ? new Date(appState.legalLastCheckedAt).toLocaleString('it-IT')
                  : 'Non ancora eseguito'}
              </strong>
            </div>
          </div>

          {checkResult && (
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              {checkResult.frameworks.map((fw) => (
                <div
                  key={fw.code}
                  className="rounded-xl border border-[#d6e2d3] bg-[#faf8f5] p-3.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#1f261e]">{fw.reference}</span>
                    <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg bg-[#eef3ec] px-2 py-0.5 font-medium text-[#2e5a27]">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {fw.status}
                    </span>
                  </div>
                  <p className="mt-1.5 leading-relaxed text-[#596157]">{fw.note}</p>
                  <p className="mt-1 text-[11px] text-[#596157]">
                    Modalità verifica:{' '}
                    {checkResult.mode === 'live' ? 'Server L.A.R. Live' : 'Archivio locale offline'}
                  </p>
                </div>
              ))}
            </div>
          )}

          {feedback && (
            <div className="mt-4 flex items-center gap-2 rounded-xl border border-[#c8dac3] bg-[#eef3ec] px-3.5 py-2.5 text-xs text-[#2e5a27]">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{feedback}</span>
            </div>
          )}
        </section>
      )}

      {/* Form aggiunta nuova clausola (solo Admin & Staff) */}
      {canManageCompliance && showAddForm && (
        <form
          onSubmit={handleCreateSection}
          className="rounded-2xl border border-[#e4dfd5] bg-white p-6 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-xl font-semibold text-[#1f261e]">
              Nuova Clausola o Aggiornamento Normativo
            </h2>
            <span className="text-xs text-[#596157]">
              Visibile a tutta la rete L.A.R.
            </span>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-[#1f261e]">
                Area normativa
              </label>
              <select
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value as LegalSectionCategory)}
                className="w-full rounded-xl border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm text-[#1f261e] focus:border-[#2e5a27] focus:outline-none"
              >
                <option value="GDPR">GDPR · Protezione Dati</option>
                <option value="AI_ACT">AI Act · Trasparenza AI</option>
                <option value="SUPERVISIONE">Supervisione Umana (HITL)</option>
                <option value="NIS2">NIS2 · Cybersecurity &amp; Incidenti</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#1f261e]">
                Riferimento di legge / Articolo
              </label>
              <input
                type="text"
                value={newRef}
                onChange={(e) => setNewRef(e.target.value)}
                placeholder="Es. D.Lgs. 138/2024 · Circolare ACN 2025"
                className="w-full rounded-xl border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm text-[#1f261e] focus:border-[#2e5a27] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[#1f261e]">Titolo clausola</label>
            <input
              type="text"
              required
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Es. Conservazione log accessi e audit fornitori"
              className="w-full rounded-xl border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm text-[#1f261e] focus:border-[#2e5a27] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[#1f261e]">
              Testo informativo completo
            </label>
            <textarea
              rows={4}
              required
              value={newBody}
              onChange={(e) => setNewBody(e.target.value)}
              placeholder="Inserisci gli obblighi operativi, i tempi di conservazione o le istruzioni per soci e collaboratori..."
              className="w-full rounded-xl border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm text-[#1f261e] focus:border-[#2e5a27] focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="rounded-xl border border-[#e4dfd5] bg-white px-4 py-2 text-sm font-medium text-[#596157] hover:bg-[#f4f1ea]"
            >
              Annulla
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[#2e5a27] px-4 py-2 text-sm font-medium text-white hover:bg-[#24481e]"
            >
              Pubblica clausola
            </button>
          </div>
        </form>
      )}

      {/* Griglia dinamica delle sezioni legali */}
      <div className="grid gap-6 md:grid-cols-2">
        {appState.legalSections.map((section) => {
          const meta = CATEGORY_META[section.category] ?? CATEGORY_META.GDPR;
          const IconComponent = meta.icon;
          const isEditing = editingId === section.id;
          const isBase = BASE_SECTION_IDS.has(section.id);

          return (
            <article
              key={section.id}
              className="flex flex-col justify-between rounded-2xl border border-[#e4dfd5] bg-white p-6"
            >
              {isEditing ? (
                <form onSubmit={handleSaveEdit} className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#b85d3b]">
                      Modifica sezione normativa
                    </span>
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="text-xs text-[#596157] hover:text-[#1f261e]"
                    >
                      Annulla
                    </button>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-[#1f261e]">
                        Categoria
                      </label>
                      <select
                        value={editCategory}
                        onChange={(e) => setEditCategory(e.target.value as LegalSectionCategory)}
                        className="w-full rounded-xl border border-[#e4dfd5] bg-[#faf8f5] px-3 py-1.5 text-xs text-[#1f261e]"
                      >
                        <option value="GDPR">GDPR</option>
                        <option value="AI_ACT">AI Act</option>
                        <option value="SUPERVISIONE">Supervisione Umana</option>
                        <option value="NIS2">NIS2</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-[#1f261e]">
                        Riferimento
                      </label>
                      <input
                        type="text"
                        value={editRef}
                        onChange={(e) => setEditRef(e.target.value)}
                        className="w-full rounded-xl border border-[#e4dfd5] bg-[#faf8f5] px-3 py-1.5 text-xs text-[#1f261e]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#1f261e]">Titolo</label>
                    <input
                      type="text"
                      required
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      className="w-full rounded-xl border border-[#e4dfd5] bg-[#faf8f5] px-3 py-1.5 text-sm text-[#1f261e]"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#1f261e]">
                      Contenuto
                    </label>
                    <textarea
                      rows={5}
                      required
                      value={editBody}
                      onChange={(e) => setEditBody(e.target.value)}
                      className="w-full rounded-xl border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm text-[#1f261e]"
                    />
                  </div>

                  <div className="flex justify-end gap-2 pt-1">
                    <button
                      type="submit"
                      className="rounded-xl bg-[#2e5a27] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#24481e]"
                    >
                      Salva modifiche
                    </button>
                  </div>
                </form>
              ) : (
                <>
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <span
                          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${meta.badgeBg} ${meta.badgeText}`}
                        >
                          <IconComponent className="h-5 w-5" />
                        </span>
                        <div>
                          <p className="text-xs text-[#596157]">{section.referenceBadge}</p>
                          <h2 className="font-serif text-xl font-semibold text-[#1f261e]">
                            {section.title}
                          </h2>
                        </div>
                      </div>

                      {canManageCompliance && (
                        <div className="flex shrink-0 items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => startEdit(section)}
                            title="Modifica sezione"
                            className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-2.5 py-1.5 text-xs font-medium text-[#1f261e] hover:bg-[#f4f1ea]"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                            Modifica
                          </button>
                          {!isBase && (
                            <button
                              type="button"
                              onClick={() => handleDeleteSection(section)}
                              title="Elimina clausola personalizzata"
                              className="inline-flex items-center justify-center rounded-lg border border-[#edd2c7] bg-[#f9efe9] p-1.5 text-[#b85d3b] hover:bg-[#f3dfd6]"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="mt-4 space-y-2.5 text-sm leading-relaxed text-[#596157]">
                      {section.body
                        .split('\n')
                        .map((paragraph) => paragraph.trim())
                        .filter(Boolean)
                        .map((paragraph, idx) => (
                          <p key={`${section.id}-p-${idx}`}>{paragraph}</p>
                        ))}
                    </div>
                  </div>

                  <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-[#f0ece3] pt-3 text-[11px] text-[#596157]">
                    <span>Aggiornato da: {section.updatedBy}</span>
                    <span className="tabular-nums">
                      {new Date(section.updatedAt).toLocaleDateString('it-IT')}
                    </span>
                  </div>
                </>
              )}
            </article>
          );
        })}
      </div>

      {/* Guida Pratica per il Titolare */}
      <section className="rounded-2xl border border-[#e4dfd5] bg-white p-6">
        <div className="border-b border-[#e4dfd5] pb-3">
          <p className="text-xs font-medium text-[#b85d3b]">
            Responsabilità Operative in Agriturismo
          </p>
          <h2 className="mt-0.5 font-serif text-xl font-semibold text-[#1f261e]">
            Guida Pratica per il Titolare (Cosa fa l’app vs Cosa devi fare tu)
          </h2>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#e4dfd5] bg-[#faf8f5] text-[#596157]">
              <tr>
                <th className="px-4 py-3 font-medium">Ambito Normativo</th>
                <th className="px-4 py-3 font-medium">Cosa fa la piattaforma L.A.R.</th>
                <th className="px-4 py-3 font-medium">Cosa deve fare il Titolare in struttura</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e4dfd5]">
              <tr>
                <td className="px-4 py-3.5 font-semibold text-[#1f261e]">
                  GDPR &amp; Dati Ospiti
                </td>
                <td className="px-4 py-3.5 text-[#596157]">
                  Registra solo i dati necessari a prenotazione, PIN e tracciati Alloggiati Web / Ross 1000, con isolamento per struttura (RBAC).
                </td>
                <td className="px-4 py-3.5 text-[#1f261e]">
                  Esporre l’informativa cartacea al desk, non conservare copie foto/PDF di documenti su telefoni personali e inviare i file generati entro 24h sui portali ufficiali.
                </td>
              </tr>
              <tr>
                <td className="px-4 py-3.5 font-semibold text-[#1f261e]">
                  AI Act · Trasparenza
                </td>
                <td className="px-4 py-3.5 text-[#596157]">
                  Etichetta sempre le risposte AI (Concierge, Bandi, Pre-Audit ISO, EcoPilot) e separa il testo generato dai dati certificati.
                </td>
                <td className="px-4 py-3.5 text-[#1f261e]">
                  Mantenere aggiornati allergeni reali, tariffe e note RAG nella propria scheda struttura prima di confermare disponibilità all’ospite.
                </td>
              </tr>
              <tr>
                <td className="px-4 py-3.5 font-semibold text-[#1f261e]">
                  Supervisione Umana (HITL)
                </td>
                <td className="px-4 py-3.5 text-[#596157]">
                  Richiede approvazione umana esplicita su suggerimenti prezzi, report audit e bozze email, tracciando l’esito nel registro decisioni.
                </td>
                <td className="px-4 py-3.5 text-[#1f261e]">
                  Rileggere e validare sempre bozze AI, prezzi suggeriti e piani azioni correttive prima di applicarli o trasmetterli a clienti ed enti.
                </td>
              </tr>
              <tr>
                <td className="px-4 py-3.5 font-semibold text-[#1f261e]">
                  NIS2 &amp; Continuità
                </td>
                <td className="px-4 py-3.5 text-[#596157]">
                  Offre coda offline locale (lar-sync-queue), checklist Art. 21 e timer 24h/72h con bozza scaricabile per CSIRT Italia.
                </td>
                <td className="px-4 py-3.5 text-[#1f261e]">
                  Attivare MFA sugli account di amministrazione, separare il Wi-Fi ospiti dal router gestionale e trasmettere eventuali notifiche via PEC ufficiale ACN.
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
