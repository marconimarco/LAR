import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/AppShell';
import { getDefaultRouteForRole } from './config/rbac';
import { AuthProvider } from './context/AuthContext';
import { LarProvider, useLar } from './context/LarContext';
import { AcademyPage } from './pages/AcademyPage';
import { AccessDeniedPage } from './pages/AccessDeniedPage';
import { AdminConsolePage } from './pages/AdminConsolePage';
import { AdminSecurityPage } from './pages/AdminSecurityPage';
import { AdminStructuresPage } from './pages/AdminStructuresPage';
import { CircularEconomyPage } from './pages/CircularEconomyPage';
import { ConciergePage } from './pages/ConciergePage';
import { CopilotGestorePage } from './pages/CopilotGestorePage';
import { CryptoVaultPage } from './pages/CryptoVaultPage';
import { EquipmentMaintenancePage } from './pages/EquipmentMaintenancePage';
import { ExperiencesCyclingPage } from './pages/ExperiencesCyclingPage';
import { ExploreB2CPage } from './pages/ExploreB2CPage';
import { FidelityGiftPage } from './pages/FidelityGiftPage';
import { FieldCellarLogPage } from './pages/FieldCellarLogPage';
import { GrantsMatchingPage } from './pages/GrantsMatchingPage';
import { GuestBookingsPage } from './pages/GuestBookingsPage';
import { InstitutionalCheckInPage } from './pages/InstitutionalCheckInPage';
import { IsoQualityPage } from './pages/IsoQualityPage';
import { LegalCompliancePage } from './pages/LegalCompliancePage';
import { LoginPage } from './pages/LoginPage';
import { MemberDashboardPage } from './pages/MemberDashboardPage';
import { MenuQrPassportsPage } from './pages/MenuQrPassportsPage';
import { MeteoArpaePage } from './pages/MeteoArpaePage';
import { NetworkExchangesPage } from './pages/NetworkExchangesPage';
import { Nis2SupplyChainPage } from './pages/Nis2SupplyChainPage';
import { OperationsPage } from './pages/OperationsPage';
import { QuantumRoutingPage } from './pages/QuantumRoutingPage';
import { RegionalPrevalencePage } from './pages/RegionalPrevalencePage';
import { SecureVaultChatPage } from './pages/SecureVaultChatPage';
import { SelfCheckInPage } from './pages/SelfCheckInPage';
import { SharedWarehousePage } from './pages/SharedWarehousePage';
import { SmartEnergyPage } from './pages/SmartEnergyPage';
import { StaffShiftsPage } from './pages/StaffShiftsPage';
import type { UserRole } from './types/lar';

const RequireRole: React.FC<{ allowed: UserRole[]; children: React.ReactNode }> = ({
  allowed,
  children,
}) => {
  const { activeProfile } = useLar();
  if (!allowed.includes(activeProfile.role)) {
    return <AccessDeniedPage />;
  }
  return <>{children}</>;
};

const RoleHomeRedirect: React.FC = () => {
  const { activeProfile } = useLar();
  const search = typeof window !== 'undefined' ? window.location.search : '';
  if (search.includes('qr=menu') || search.includes('qr=product')) {
    return <Navigate to={`/menu-qr${search}`} replace />;
  }
  if (search.includes('qr=checkin')) {
    return <Navigate to={`/checkin-ospite${search}`} replace />;
  }
  if (search.includes('cert=')) {
    return <Navigate to={`/esperienze-ciclo${search}`} replace />;
  }
  if (search.includes('code=')) {
    return <Navigate to={`/fidelity-gift${search}`} replace />;
  }
  return <Navigate to={getDefaultRouteForRole(activeProfile.role)} replace />;
};

const AppRoutes: React.FC = () => {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route path="/" element={<RoleHomeRedirect />} />
        <Route path="/login" element={<LoginPage />} />

        <Route
          path="/admin/console"
          element={
            <RequireRole allowed={['admin']}>
              <AdminConsolePage />
            </RequireRole>
          }
        />
        <Route
          path="/admin/strutture"
          element={
            <RequireRole allowed={['admin']}>
              <AdminStructuresPage />
            </RequireRole>
          }
        />
        <Route
          path="/admin/sicurezza"
          element={
            <RequireRole allowed={['admin']}>
              <AdminSecurityPage />
            </RequireRole>
          }
        />
        <Route
          path="/dashboard"
          element={
            <RequireRole allowed={['admin', 'member']}>
              <MemberDashboardPage />
            </RequireRole>
          }
        />
        <Route
          path="/operazioni"
          element={
            <RequireRole allowed={['admin', 'member', 'staff']}>
              <OperationsPage />
            </RequireRole>
          }
        />
        <Route
          path="/registro-campagna"
          element={
            <RequireRole allowed={['admin', 'member', 'staff']}>
              <FieldCellarLogPage />
            </RequireRole>
          }
        />
        <Route
          path="/copilot-gestore"
          element={
            <RequireRole allowed={['admin', 'member', 'staff']}>
              <CopilotGestorePage />
            </RequireRole>
          }
        />
        <Route
          path="/checkin-istituzionale"
          element={
            <RequireRole allowed={['admin', 'member']}>
              <InstitutionalCheckInPage />
            </RequireRole>
          }
        />
        <Route
          path="/turni-staff"
          element={
            <RequireRole allowed={['admin', 'member']}>
              <StaffShiftsPage />
            </RequireRole>
          }
        />
        <Route
          path="/academy"
          element={
            <RequireRole allowed={['admin', 'member', 'staff']}>
              <AcademyPage />
            </RequireRole>
          }
        />
        <Route
          path="/rete-associati"
          element={
            <RequireRole allowed={['admin', 'member', 'staff']}>
              <NetworkExchangesPage />
            </RequireRole>
          }
        />
        <Route
          path="/prevalenza-regionale"
          element={
            <RequireRole allowed={['admin', 'member']}>
              <RegionalPrevalencePage />
            </RequireRole>
          }
        />
        <Route
          path="/iso-qualita"
          element={
            <RequireRole allowed={['admin', 'member', 'staff']}>
              <IsoQualityPage />
            </RequireRole>
          }
        />
        <Route
          path="/economia-circolare"
          element={
            <RequireRole allowed={['admin', 'member', 'staff']}>
              <CircularEconomyPage />
            </RequireRole>
          }
        />
        <Route
          path="/smart-energy"
          element={
            <RequireRole allowed={['admin', 'member', 'staff']}>
              <SmartEnergyPage />
            </RequireRole>
          }
        />
        <Route
          path="/bandi-finanza"
          element={
            <RequireRole allowed={['admin', 'member', 'staff']}>
              <GrantsMatchingPage />
            </RequireRole>
          }
        />
        <Route
          path="/meteo-arpae"
          element={
            <RequireRole allowed={['admin', 'member', 'staff']}>
              <MeteoArpaePage />
            </RequireRole>
          }
        />
        <Route
          path="/magazzino-condiviso"
          element={
            <RequireRole allowed={['admin', 'member', 'staff']}>
              <SharedWarehousePage />
            </RequireRole>
          }
        />
        <Route
          path="/percorsi-quantum"
          element={
            <RequireRole allowed={['admin', 'member', 'staff']}>
              <QuantumRoutingPage />
            </RequireRole>
          }
        />
        <Route
          path="/attrezzature-manutenzioni"
          element={
            <RequireRole allowed={['admin', 'member', 'staff']}>
              <EquipmentMaintenancePage />
            </RequireRole>
          }
        />
        <Route
          path="/nis2-supply-chain"
          element={
            <RequireRole allowed={['admin', 'member', 'staff']}>
              <Nis2SupplyChainPage />
            </RequireRole>
          }
        />
        <Route
          path="/crittografia-e2e"
          element={
            <RequireRole allowed={['admin', 'member', 'staff']}>
              <CryptoVaultPage />
            </RequireRole>
          }
        />
        <Route
          path="/secure-vault"
          element={
            <RequireRole allowed={['admin', 'member', 'staff']}>
              <SecureVaultChatPage />
            </RequireRole>
          }
        />
        <Route
          path="/scopri"
          element={
            <RequireRole allowed={['admin', 'member', 'staff', 'guest']}>
              <ExploreB2CPage />
            </RequireRole>
          }
        />
        <Route
          path="/concierge"
          element={
            <RequireRole allowed={['admin', 'member', 'staff', 'guest']}>
              <ConciergePage />
            </RequireRole>
          }
        />
        <Route
          path="/checkin-ospite"
          element={
            <RequireRole allowed={['admin', 'member', 'guest']}>
              <SelfCheckInPage />
            </RequireRole>
          }
        />
        <Route
          path="/menu-qr"
          element={
            <RequireRole allowed={['admin', 'member', 'staff', 'guest']}>
              <MenuQrPassportsPage />
            </RequireRole>
          }
        />
        <Route
          path="/esperienze-ciclo"
          element={
            <RequireRole allowed={['admin', 'member', 'staff', 'guest']}>
              <ExperiencesCyclingPage />
            </RequireRole>
          }
        />
        <Route
          path="/fidelity-gift"
          element={
            <RequireRole allowed={['admin', 'member', 'staff', 'guest']}>
              <FidelityGiftPage />
            </RequireRole>
          }
        />
        <Route
          path="/prenotazioni-ospite"
          element={
            <RequireRole allowed={['guest']}>
              <GuestBookingsPage />
            </RequireRole>
          }
        />
        <Route
          path="/conformita-legale"
          element={
            <RequireRole allowed={['admin', 'member', 'staff']}>
              <LegalCompliancePage />
            </RequireRole>
          }
        />
        <Route path="*" element={<RoleHomeRedirect />} />
      </Route>
    </Routes>
  );
};

export default function App() {
  return (
    <AuthProvider>
      <LarProvider>
        <BrowserRouter basename={import.meta.env.BASE_URL}>
          <AppRoutes />
        </BrowserRouter>
      </LarProvider>
    </AuthProvider>
  );
}
