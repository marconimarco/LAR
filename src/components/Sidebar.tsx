import React from 'react';
import {
  Bike,
  Boxes,
  Building2,
  CalendarClock,
  ClipboardList,
  CloudRainWind,
  Compass,
  EyeOff,
  FileText,
  Gift,
  GraduationCap,
  KeyRound,
  Landmark,
  LayoutDashboard,
  Lock,
  LogIn,
  MessageSquare,
  PieChart,
  QrCode,
  Recycle,
  Route,
  Scale,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Sprout,
  Truck,
  Users,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import { NavLink, useNavigate } from 'react-router-dom';
import { RBAC_ROUTES } from '../config/rbac';
import { useLar } from '../context/LarContext';

interface SidebarProps {
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const ROUTE_ICONS: Record<string, React.ReactNode> = {
  '/admin/console': <LayoutDashboard className="h-4 w-4 shrink-0" />,
  '/admin/strutture': <Users className="h-4 w-4 shrink-0" />,
  '/admin/sicurezza': <ShieldCheck className="h-4 w-4 shrink-0" />,
  '/dashboard': <Building2 className="h-4 w-4 shrink-0" />,
  '/operazioni': <ClipboardList className="h-4 w-4 shrink-0" />,
  '/registro-campagna': <Sprout className="h-4 w-4 shrink-0" />,
  '/copilot-gestore': <Sparkles className="h-4 w-4 shrink-0" />,
  '/checkin-istituzionale': <FileText className="h-4 w-4 shrink-0" />,
  '/turni-staff': <CalendarClock className="h-4 w-4 shrink-0" />,
  '/academy': <GraduationCap className="h-4 w-4 shrink-0" />,
  '/rete-associati': <Truck className="h-4 w-4 shrink-0" />,
  '/prevalenza-regionale': <PieChart className="h-4 w-4 shrink-0" />,
  '/iso-qualita': <ShieldCheck className="h-4 w-4 shrink-0" />,
  '/economia-circolare': <Recycle className="h-4 w-4 shrink-0" />,
  '/smart-energy': <Zap className="h-4 w-4 shrink-0" />,
  '/bandi-finanza': <Landmark className="h-4 w-4 shrink-0" />,
  '/meteo-arpae': <CloudRainWind className="h-4 w-4 shrink-0" />,
  '/magazzino-condiviso': <Boxes className="h-4 w-4 shrink-0" />,
  '/percorsi-quantum': <Route className="h-4 w-4 shrink-0" />,
  '/attrezzature-manutenzioni': <Wrench className="h-4 w-4 shrink-0" />,
  '/nis2-supply-chain': <ShieldAlert className="h-4 w-4 shrink-0" />,
  '/crittografia-e2e': <Lock className="h-4 w-4 shrink-0" />,
  '/secure-vault': <EyeOff className="h-4 w-4 shrink-0" />,
  '/scopri': <Compass className="h-4 w-4 shrink-0" />,
  '/concierge': <MessageSquare className="h-4 w-4 shrink-0" />,
  '/checkin-ospite': <KeyRound className="h-4 w-4 shrink-0" />,
  '/menu-qr': <QrCode className="h-4 w-4 shrink-0" />,
  '/esperienze-ciclo': <Bike className="h-4 w-4 shrink-0" />,
  '/fidelity-gift': <Gift className="h-4 w-4 shrink-0" />,
  '/prenotazioni-ospite': <ClipboardList className="h-4 w-4 shrink-0" />,
  '/conformita-legale': <Scale className="h-4 w-4 shrink-0" />,
};

export const Sidebar: React.FC<SidebarProps> = ({ mobileOpen, onCloseMobile }) => {
  const { activeProfile } = useLar();
  const navigate = useNavigate();

  const visibleRoutes = RBAC_ROUTES.filter((route) =>
    route.allowedRoles.includes(activeProfile.role)
  );

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-[#faf8f5] px-4 py-6">
      <div className="space-y-6">
        {/* Profilo Attivo */}
        <div className="rounded-xl border border-[#e4dfd5] bg-white p-4">
          <p className="text-xs font-medium text-[#b85d3b]">Profilo attivo</p>
          <p className="mt-1 font-serif text-base font-semibold text-[#1f261e]">
            {activeProfile.fullName}
          </p>
          <p className="mt-0.5 text-xs text-[#596157]">{activeProfile.roleTitle}</p>
          <button
            type="button"
            onClick={() => {
              onCloseMobile();
              navigate('/login');
            }}
            className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-xs font-medium text-[#1f261e] transition-colors hover:bg-[#f3efe8]"
          >
            <LogIn className="h-3.5 w-3.5 text-[#2e5a27]" />
            <span>Cambia profilo demo</span>
          </button>
        </div>

        {/* Menu RBAC filtrato */}
        <nav aria-label="Navigazione principale" className="space-y-1">
          {visibleRoutes.map((route) => (
            <NavLink
              key={route.path}
              to={route.path}
              onClick={onCloseMobile}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-[#2e5a27] text-[#faf8f5]'
                    : 'text-[#1f261e] hover:bg-[#f3efe8]'
                }`
              }
            >
              {ROUTE_ICONS[route.path]}
              <span className="truncate">{route.label}</span>
            </NavLink>
          ))}
        </nav>
      </div>

      {/* Info Territoriale */}
      <div className="border-t border-[#e4dfd5] pt-4 text-xs text-[#596157]">
        <p className="font-semibold text-[#1f261e]">L.A.R. Emilia-Romagna</p>
        <p className="mt-0.5">Sede: San Giorgio di Piano (BO)</p>
      </div>
    </div>
  );

  return (
    <>
      {/* Sidebar Desktop fissa */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:top-16 lg:flex lg:w-64 lg:flex-col lg:overflow-y-auto lg:border-r lg:border-[#e4dfd5] lg:bg-[#faf8f5]">
        {sidebarContent}
      </aside>

      {/* Drawer Mobile */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true">
          <div
            className="fixed inset-0 bg-[#1f261e]/40 backdrop-blur-xs"
            onClick={onCloseMobile}
          />
          <aside className="relative z-10 flex w-72 max-w-[85vw] flex-col border-r border-[#e4dfd5] bg-[#faf8f5]">
            <div className="flex h-16 items-center justify-between border-b border-[#e4dfd5] px-4">
              <span className="font-serif text-base font-semibold text-[#2e5a27]">
                Menu L.A.R.
              </span>
              <button
                type="button"
                onClick={onCloseMobile}
                aria-label="Chiudi menu"
                className="rounded-lg p-2 text-[#596157] hover:bg-[#f3efe8]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">{sidebarContent}</div>
          </aside>
        </div>
      )}
    </>
  );
};
