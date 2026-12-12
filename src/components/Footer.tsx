import React from 'react';
import { Link } from 'react-router-dom';
import { useLar } from '../context/LarContext';

export const Footer: React.FC = () => {
  const { activeProfile, resetDemoData } = useLar();
  const isGuest = activeProfile.role === 'guest';

  return (
    <footer className="mt-16 border-t border-[#e4dfd5] bg-[#faf8f5] py-6 text-xs text-[#596157]">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="font-medium text-[#1f261e]">
            L.A.R. – Liberi Agriturismi in Rete · Emilia-Romagna
          </p>
          <p className="mt-0.5">
            Sede Consortile: Via Roma 14, 40016 San Giorgio di Piano (BO) · Rete ospitalità rurale e filiera corta
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          {!isGuest && (
            <>
              <Link
                to="/conformita-legale"
                className="font-medium text-[#2e5a27] underline decoration-[#2e5a27]/40 underline-offset-4 transition-colors hover:text-[#22441c] whitespace-nowrap"
              >
                Conformità Legale &amp; AI Act
              </Link>
              <span aria-hidden="true">·</span>
            </>
          )}
          <button
            type="button"
            onClick={resetDemoData}
            className="text-[#596157] transition-colors hover:text-[#b85d3b] whitespace-nowrap"
          >
            Ripristina dati demo
          </button>
        </div>
      </div>
    </footer>
  );
};
