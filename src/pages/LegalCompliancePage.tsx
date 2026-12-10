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
              <p className="text-xs text-[#596157]">Regolamento (UE) 2024/1689</p>
              <h2 className="font-serif text-xl font-semibold text-[#1f261e]">
                Trasparenza Intelligenza Artificiale (AI Act)
              </h2>
            </div>
          </div>
          <div className="mt-4 space-y-2.5 text-sm leading-relaxed text-[#596157]">
            <p>
              <strong className="text-[#1f261e]">Classificazione e obblighi di trasparenza:</strong> La piattaforma L.A.R. Smart Network adotta regole deterministiche per la gestione delle disponibilità, dei registri HACCP e delle code di sincronizzazione offline. Non utilizza sistemi di intelligenza artificiale ad alto rischio ai sensi dell’Allegato III del Reg. UE 2024/1689.
            </p>
            <p>
              <strong className="text-[#1f261e]">Assenza di profilazione automatizzata:</strong> Nessuna decisione su tariffe, ammissione soci, assegnazione turni o accettazione ospiti viene presa da algoritmi opachi o processi interamente automatizzati.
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
                Supervisione Umana Effettiva
              </h2>
            </div>
          </div>
          <div className="mt-4 space-y-2.5 text-sm leading-relaxed text-[#596157]">
            <p>
              Ogni operazione critica nella rete L.A.R. prevede un controllo esplicito da parte del personale umano autorizzato:
            </p>
            <ul className="list-disc space-y-1.5 pl-5">
              <li>La conferma o chiusura dei soggiorni spetta al titolare associato o allo staff in accoglienza.</li>
              <li>Le rilevazioni di cantina, campagna e HACCP riportano sempre l’identità dell’operatore che le ha validate.</li>
              <li>L’approvazione e la sospensione delle strutture associate competono esclusivamente all’Amministratore Piattaforma.</li>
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
              <p className="text-xs text-[#596157]">Direttiva (UE) 2022/2555</p>
              <h2 className="font-serif text-xl font-semibold text-[#1f261e]">
                Nota di Resilienza Operativa NIS2
              </h2>
            </div>
          </div>
          <div className="mt-4 space-y-2.5 text-sm leading-relaxed text-[#596157]">
            <p>
              <strong className="text-[#1f261e]">Continuità operativa offline:</strong> In coerenza con i principi di continuità del servizio e gestione delle interruzioni di rete della Direttiva NIS2, il Service Worker mantiene disponibili le risorse applicative in cache locale e preserva ogni operazione sul campo nella coda <code className="font-mono text-xs">lar-sync-queue</code>.
            </p>
            <p>
              <strong className="text-[#1f261e]">Controllo degli accessi (RBAC):</strong> La segregazione dei ruoli impedisce al profilo ospite e al personale operativo di accedere a dati finanziari, quote associative o pannelli amministrativi della rete.
            </p>
          </div>
        </article>
      </div>
    </div>
  );
};
