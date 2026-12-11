import React from 'react';
import { Eye, Lock, Scale, ShieldCheck } from 'lucide-react';

export const LegalCompliancePage: React.FC = () => {
  return (
    <div className="space-y-8">
      <div className="border-b border-[#e4dfd5] pb-5">
        <p className="text-xs font-medium text-[#b85d3b]">
          Trasparenza Normativa Europea &amp; Consortile
        </p>
        <h1 className="mt-1 font-serif text-3xl font-semibold text-[#1f261e]">
          Conformità Legale, GDPR, AI Act &amp; Direttiva NIS2
        </h1>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[#596157]">
          Informativa ufficiale della piattaforma L.A.R. Smart Network gestita da L.A.R. – Liberi Agriturismi in Rete (Sede: Via Roma 14, 40016 San Giorgio di Piano, BO, Emilia-Romagna).
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {/* GDPR */}
        <article className="rounded-2xl border border-[#e4dfd5] bg-white p-6">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#eef3ec] text-[#2e5a27]">
              <Lock className="h-5 w-5" />
            </span>
            <div>
              <p className="text-xs text-[#596157]">Regolamento (UE) 2016/679</p>
              <h2 className="font-serif text-xl font-semibold text-[#1f261e]">
                Informativa sul Trattamento Dati (GDPR)
              </h2>
            </div>
          </div>
          <div className="mt-4 space-y-2.5 text-sm leading-relaxed text-[#596157]">
            <p>
              <strong className="text-[#1f261e]">Titolare del trattamento:</strong> Consorzio L.A.R. – Liberi Agriturismi in Rete, con sede legale in Via Roma 14, San Giorgio di Piano (BO).
            </p>
            <p>
              <strong className="text-[#1f261e]">Minimizzazione e archiviazione locale:</strong> In questa configurazione dimostrativa PWA senza server remoti, tutti i dati operativi, le prenotazioni e i registri sono salvati esclusivamente nella memoria locale del browser (<code className="font-mono text-xs">localStorage</code> e <code className="font-mono text-xs">IndexedDB</code>), senza trasmissione verso terze parti.
            </p>
            <p>
              <strong className="text-[#1f261e]">Diritti dell’interessato:</strong> Accesso, rettifica e cancellazione immediata tramite il comando «Ripristina dati demo» presente nel piè di pagina.
            </p>
          </div>
        </article>

        {/* AI Act */}
        <article className="rounded-2xl border border-[#e4dfd5] bg-white p-6">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#f9efe9] text-[#b85d3b]">
              <Scale className="h-5 w-5" />
            </span>
            <div>
              <p className="text-xs text-[#596157]">Regolamento (UE) 2024/1689 · Art. 50</p>
              <h2 className="font-serif text-xl font-semibold text-[#1f261e]">
                Trasparenza Intelligenza Artificiale (AI Act)
              </h2>
            </div>
          </div>
          <div className="mt-4 space-y-2.5 text-sm leading-relaxed text-[#596157]">
            <p>
              <strong className="text-[#1f261e]">Classificazione e obblighi Art. 50:</strong> La rete L.A.R. utilizza moduli di Intelligenza Artificiale generativa (tramite proxy server <code className="font-mono text-xs">/api/ai</code> su SDK <code className="font-mono text-xs">@google/genai</code>, o fallback deterministico locale in assenza di rete/chiave API) per funzioni di supporto non ad alto rischio: Concierge turistico multilingua, Copilot testi/Dynamic Pricing, OCR assistito documenti, audit ISO, analisi bollette/bandi/meteo e bozze CSIRT.
            </p>
            <p>
              <strong className="text-[#1f261e]">Nessuna decisione vincolante automatizzata:</strong> Tutti gli output AI sono etichettati come suggerimenti o bozze e non producono profilazioni legali né variazioni tariffarie autonome senza approvazione dell’operatore.
            </p>
          </div>
        </article>

        {/* Supervisione Umana */}
        <article className="rounded-2xl border border-[#e4dfd5] bg-white p-6">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#eef3ec] text-[#2e5a27]">
              <Eye className="h-5 w-5" />
            </span>
            <div>
              <p className="text-xs text-[#596157]">Art. 14 AI Act · Principio Human-in-the-Loop</p>
              <h2 className="font-serif text-xl font-semibold text-[#1f261e]">
                Supervisione Umana &amp; Limiti Demo Frontend
              </h2>
            </div>
          </div>
          <div className="mt-4 space-y-2.5 text-sm leading-relaxed text-[#596157]">
            <p>
              Ogni operazione critica nella rete L.A.R. richiede validazione esplicita dell’operatore umano prima dell’applicazione:
            </p>
            <ul className="list-disc space-y-1.5 pl-5">
              <li>Tariffe Dynamic Pricing, risposte a recensioni, audit ISO e bozze di notifica CSIRT restano editabili prima della conferma o esportazione.</li>
              <li>I dati anagrafici estratti dai documenti ospite richiedono revisione manuale prima dell’esportazione dei tracciati Questura/ISTAT.</li>
              <li><strong className="text-[#1f261e]">Trasparenza Mock Frontend:</strong> Gateway IoT Smart-Lock, speed-test Wi-Fi, feed meteo ARPAE, telemetria CER/GSE, catalogo bandi e firme Post-Quantum (ML-KEM/ML-DSA) sono simulazioni lato client chiaramente etichettate nei rispettivi moduli.</li>
            </ul>
          </div>
        </article>

        {/* NIS2 */}
        <article className="rounded-2xl border border-[#e4dfd5] bg-white p-6">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#f9efe9] text-[#b85d3b]">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <div>
              <p className="text-xs text-[#596157]">Direttiva (UE) 2022/2555 · D.Lgs. 138/2024</p>
              <h2 className="font-serif text-xl font-semibold text-[#1f261e]">
                Resilienza Operativa, Crittografia &amp; NIS2
              </h2>
            </div>
          </div>
          <div className="mt-4 space-y-2.5 text-sm leading-relaxed text-[#596157]">
            <p>
              <strong className="text-[#1f261e]">Continuità offline &amp; Incident Response:</strong> Il Service Worker preserva l’operatività in cache e accoda le mutazioni in <code className="font-mono text-xs">lar-sync-queue</code>. Il modulo NIS2 include checklist Art. 21, registro fornitori ICT e timer 24h/72h per bozze CSIRT da trasmettere manualmente via PEC/portale ACN.
            </p>
            <p>
              <strong className="text-[#1f261e]">Controllo accessi (RBAC) &amp; Secure Vault:</strong> La segregazione dei ruoli protegge dati finanziari e tariffari; la cifratura AES-GCM 256-bit usa Web Crypto API native mentre il Secure Vault applica deterrenti anti-esfiltrazione client-side (non sostitutivi del blocco OS).
            </p>
          </div>
        </article>
      </div>
    </div>
  );
};
