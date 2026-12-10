import React, { useState } from 'react';
import { ArrowRight, Plus, Truck } from 'lucide-react';
import { useLar } from '../context/LarContext';

export const NetworkExchangesPage: React.FC = () => {
  const { appState, createExchange, advanceExchangeStatus, isOnline } = useLar();
  const [fromAgriturismo, setFromAgriturismo] = useState(
    appState.agriturismi[0]?.name ?? 'Podere San Giorgio'
  );
  const [toAgriturismo, setToAgriturismo] = useState(
    appState.agriturismi[1]?.name ?? 'Cantina & Corte delle Querce'
  );
  const [product, setProduct] = useState('');
  const [quantity, setQuantity] = useState(25);
  const [unit, setUnit] = useState('kg');
  const [estimatedValueEur, setEstimatedValueEur] = useState(120);

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!product.trim()) return;
    createExchange({
      fromAgriturismo,
      toAgriturismo,
      product: product.trim(),
      quantity,
      unit,
      estimatedValueEur,
    });
    setProduct('');
  };

  return (
    <div className="space-y-8">
      <div className="border-b border-[#e4dfd5] pb-5">
        <p className="text-xs font-medium text-[#b85d3b]">
          Economia Circolare &amp; Filiera Corta L.A.R.
        </p>
        <h1 className="mt-1 font-serif text-3xl font-semibold text-[#1f261e]">
          Scambi di Filiera tra Associati
        </h1>
        <p className="mt-1 text-sm text-[#596157]">
          Coordinamento forniture interne di vini, farine, olio e prodotti freschi tra gli agriturismi dell’Emilia-Romagna.
        </p>
      </div>

      <div className="grid gap-8 lg:grid-cols-12">
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-2xl border border-[#e4dfd5] bg-white p-6 lg:col-span-4"
        >
          <div className="flex items-center gap-2 border-b border-[#e4dfd5] pb-3">
            <Truck className="h-4 w-4 text-[#2e5a27]" />
            <h2 className="font-serif text-lg font-semibold text-[#1f261e]">
              Nuovo ordine interno
            </h2>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#1f261e]">Azienda fornitrice</label>
            <select
              value={fromAgriturismo}
              onChange={(e) => setFromAgriturismo(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm"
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
              className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm"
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
              value={product}
              onChange={(e) => setProduct(e.target.value)}
              placeholder="Es. Miele di tiglio bio o Albana Secco"
              className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm"
            />
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block text-xs font-medium text-[#1f261e]">Qtà</label>
              <input
                required
                type="number"
                min={1}
                value={quantity}
                onChange={(e) => setQuantity(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-2.5 py-2 text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1f261e]">Unità</label>
              <select
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-2 py-2 text-sm"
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
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-2.5 py-2 text-sm tabular-nums"
              />
            </div>
          </div>

          <button
            type="submit"
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#2e5a27] px-4 py-2.5 text-xs font-medium text-[#faf8f5] hover:bg-[#22441c]"
          >
            <Plus className="h-4 w-4" />
            {isOnline ? 'Invia richiesta scambio' : 'Accoda scambio offline'}
          </button>
        </form>

        <div className="rounded-2xl border border-[#e4dfd5] bg-white lg:col-span-8">
          <div className="border-b border-[#e4dfd5] px-6 py-4">
            <h2 className="font-serif text-xl font-semibold text-[#1f261e]">
              Movimenti attivi in rete
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#e4dfd5] bg-[#faf8f5] text-xs text-[#596157]">
                <tr>
                  <th className="px-5 py-3 font-medium">ID</th>
                  <th className="px-5 py-3 font-medium">Tratta</th>
                  <th className="px-5 py-3 font-medium">Fornitura</th>
                  <th className="px-5 py-3 text-right font-medium">Valore</th>
                  <th className="px-5 py-3 font-medium">Stato</th>
                  <th className="px-5 py-3 text-right font-medium">Azione</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e4dfd5]">
                {appState.exchanges.map((ex) => (
                  <tr key={ex.id} className="hover:bg-[#faf8f5]">
                    <td className="px-5 py-3.5 font-mono text-xs text-[#1f261e]">{ex.id}</td>
                    <td className="px-5 py-3.5 text-xs text-[#596157]">
                      <span className="font-medium text-[#1f261e]">{ex.fromAgriturismo}</span>
                      <span className="mx-1.5 inline-block text-[#b85d3b]">→</span>
                      <span>{ex.toAgriturismo}</span>
                    </td>
                    <td className="px-5 py-3.5">
                      <p className="font-medium text-[#1f261e]">{ex.product}</p>
                      <p className="font-mono text-xs tabular-nums text-[#596157]">
                        {ex.quantity} {ex.unit} · {ex.synced ? 'Sincronizzato' : 'In coda'}
                      </p>
                    </td>
                    <td className="px-5 py-3.5 text-right font-mono tabular-nums text-[#1f261e]">
                      € {ex.estimatedValueEur}
                    </td>
                    <td className="px-5 py-3.5 text-xs font-semibold">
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
                    <td className="px-5 py-3.5 text-right">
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
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
