import React, { useEffect, useState } from 'react';
import { Check, CheckCircle2, Edit3, ExternalLink, ShieldCheck, XCircle } from 'lucide-react';
import { useLar } from '../../context/LarContext';
import type { AiDecisionAuditRecord, AiDecisionStatus } from '../../types/lar';

export interface AISupervisionPanelProps {
  module: string;
  prompt: string;
  output: string;
  outputId?: string;
  onDecisionSaved?: (record: AiDecisionAuditRecord) => void;
}

const DECISION_LABELS: Record<AiDecisionStatus, { label: string; style: string }> = {
  approved: {
    label: 'Approvato dal revisore',
    style: 'border-[#2e5a27]/30 bg-[#eef3ec] text-[#2e5a27]',
  },
  edited: {
    label: 'Modificato e validato',
    style: 'border-[#b85d3b]/35 bg-[#f9efe9] text-[#94482c]',
  },
  rejected: {
    label: 'Rifiutato dal revisore',
    style: 'border-[#8f2d1e]/35 bg-[#f9efe9] text-[#8f2d1e]',
  },
};

export const AISupervisionPanel: React.FC<AISupervisionPanelProps> = ({
  module,
  prompt,
  output,
  outputId,
  onDecisionSaved,
}) => {
  const { activeProfile, recordAiDecision, persistenceNotice } = useLar();
  const [isEditing, setIsEditing] = useState(false);
  const [editedText, setEditedText] = useState(output);
  const [savedRecord, setSavedRecord] = useState<AiDecisionAuditRecord | null>(null);
  const [showOriginal, setShowOriginal] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setEditedText(output);
    setIsEditing(false);
    setSavedRecord(null);
  }, [output, module]);

  if (!output.trim()) return null;

  const submitDecision = async (decision: AiDecisionStatus, finalOutput: string | null) => {
    setSaving(true);
    try {
      const record = await recordAiDecision({
        aiOutputId: outputId,
        module,
        prompt,
        originalOutput: output,
        decision,
        finalOutput,
      });
      setSavedRecord(record);
      setIsEditing(false);
      onDecisionSaved?.(record);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mt-4 rounded-xl border border-[#e4dfd5] bg-[#faf8f5] p-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e4dfd5] pb-2.5">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-[#2e5a27]" />
          <span className="font-semibold text-[#1f261e]">
            Supervisione Umana Obbligatoria · AI Act Art. 14 ({module})
          </span>
        </div>

        <button
          type="button"
          onClick={() => setShowOriginal((prev) => !prev)}
          className="inline-flex items-center gap-1 font-medium text-[#2e5a27] hover:underline"
        >
          <ExternalLink className="h-3.5 w-3.5" />
          <span>{showOriginal ? 'Nascondi output originale' : 'Output originale'}</span>
        </button>
      </div>

      {showOriginal && (
        <div className="mt-2.5 rounded-lg border border-[#e4dfd5] bg-white p-3 text-[11px] text-[#596157]">
          <p className="font-mono text-[10px] text-[#b85d3b]">
            ID Output: {savedRecord?.aiOutputId ?? outputId ?? 'in-attesa-registrazione'}
          </p>
          <p className="mt-1 whitespace-pre-wrap text-[#1f261e]">{output}</p>
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={saving}
          onClick={() => void submitDecision('approved', null)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#2e5a27] px-3 py-1.5 font-medium text-[#faf8f5] transition-colors hover:bg-[#22441c] disabled:opacity-50"
        >
          <Check className="h-3.5 w-3.5" />
          <span>Approva</span>
        </button>

        <button
          type="button"
          disabled={saving}
          onClick={() => setIsEditing((prev) => !prev)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#e4dfd5] bg-white px-3 py-1.5 font-medium text-[#1f261e] transition-colors hover:bg-[#f3efe8] disabled:opacity-50"
        >
          <Edit3 className="h-3.5 w-3.5 text-[#b85d3b]" />
          <span>{isEditing ? 'Annulla modifica' : 'Modifica'}</span>
        </button>

        <button
          type="button"
          disabled={saving}
          onClick={() => void submitDecision('rejected', null)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#8f2d1e]/35 bg-white px-3 py-1.5 font-medium text-[#8f2d1e] transition-colors hover:bg-[#f9efe9] disabled:opacity-50"
        >
          <XCircle className="h-3.5 w-3.5" />
          <span>Rifiuta</span>
        </button>
      </div>

      {isEditing && (
        <div className="mt-3 space-y-2">
          <label className="block font-medium text-[#1f261e]">
            Testo finale validato dal revisore ({activeProfile.fullName}):
          </label>
          <textarea
            rows={4}
            value={editedText}
            onChange={(e) => setEditedText(e.target.value)}
            className="w-full rounded-lg border border-[#e4dfd5] bg-white p-2.5 text-xs text-[#1f261e]"
          />
          <button
            type="button"
            disabled={saving || !editedText.trim()}
            onClick={() => void submitDecision('edited', editedText)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#b85d3b] px-3.5 py-1.5 font-medium text-[#faf8f5] hover:bg-[#94482c] disabled:opacity-50"
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            <span>Salva modifica e approva</span>
          </button>
        </div>
      )}

      {savedRecord && (
        <div
          className={`mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 ${
            DECISION_LABELS[savedRecord.decision].style
          }`}
        >
          <div className="flex items-center gap-2 font-medium">
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
            <span>
              {DECISION_LABELS[savedRecord.decision].label} · Revisore: {savedRecord.reviewerName}
            </span>
          </div>
          <span className="font-mono text-[10px] tabular-nums">
            {new Date(savedRecord.decidedAt).toLocaleString('it-IT')}
            {!savedRecord.synced && ' · Dati locali (offline)'}
          </span>
        </div>
      )}

      {persistenceNotice && (
        <p className="mt-2 text-[11px] text-[#94482c]">{persistenceNotice}</p>
      )}
    </div>
  );
};
