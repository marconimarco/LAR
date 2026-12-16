import React from 'react';
import { ClipboardCheck, Scale, ShieldAlert } from 'lucide-react';
import { NavLink } from 'react-router-dom';

const HUB_ITEMS = [
  {
    to: '/iso-qualita',
    label: 'Audit ISO & Manuali',
    sub: 'ISO 21401 · 22000 · 9001',
    icon: ClipboardCheck,
  },
  {
    to: '/nis2-supply-chain',
    label: 'NIS2 & Supply Chain',
    sub: 'Art. 21 · CSIRT 24h/72h',
    icon: ShieldAlert,
  },
  {
    to: '/conformita-legale',
    label: 'Conformità & AI Act',
    sub: 'GDPR · Reg. UE 2024/1689',
    icon: Scale,
  },
];

export const ComplianceHubNav: React.FC = () => {
  return (
    <nav
      aria-label="Hub Normativo L.A.R."
      className="flex flex-wrap items-center gap-2 rounded-2xl border border-[#e4dfd5] bg-white p-2"
    >
      {HUB_ITEMS.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) =>
              `flex flex-1 min-w-[200px] items-center gap-3 rounded-xl px-4 py-2.5 text-left transition-colors ${
                isActive
                  ? 'bg-[#2e5a27] text-[#faf8f5]'
                  : 'bg-[#faf8f5] text-[#1f261e] hover:bg-[#eef3ec]'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    isActive ? 'text-[#faf8f5]' : 'text-[#2e5a27]'
                  }`}
                />
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold">{item.label}</p>
                  <p
                    className={`truncate text-[11px] ${
                      isActive ? 'text-[#faf8f5]/80' : 'text-[#596157]'
                    }`}
                  >
                    {item.sub}
                  </p>
                </div>
              </>
            )}
          </NavLink>
        );
      })}
    </nav>
  );
};
