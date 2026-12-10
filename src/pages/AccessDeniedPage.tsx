import React from 'react';
import { ShieldAlert } from 'lucide-react';
import { Link } from 'react-router-dom';
import { getDefaultRouteForRole } from '../config/rbac';
import { useLar } from '../context/LarContext';

export const AccessDeniedPage: React.FC = () => {
  const { activeProfile } = useLar();
  const fallbackRoute = getDefaultRouteForRole(activeProfile.role);

  return (
    <div className="mx-auto max-w-lg rounded-2xl border border-[#e4dfd5] bg-white p-8 text-center">
      <ShieldAlert className="mx-auto h-10 w-10 text-[#b85d3b]" />
      <h1 className="mt-3 font-serif text-2xl font-semibold text-[#1f261e]">
        Accesso non consentito al profilo attivo
      </h1>
      <p className="mt-2 text-sm leading-relaxed text-[#596157]">
        Il ruolo <strong>{activeProfile.roleTitle}</strong> non dispone dei permessi RBAC per visualizzare questa sezione.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link
          to={fallbackRoute}
          className="rounded-lg bg-[#2e5a27] px-4 py-2 text-xs font-medium text-[#faf8f5]"
        >
          Torna alla tua area
        </Link>
        <Link
          to="/login"
          className="rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-4 py-2 text-xs font-medium text-[#1f261e]"
        >
          Cambia profilo demo
        </Link>
      </div>
    </div>
  );
};
