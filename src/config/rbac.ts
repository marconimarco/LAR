import type { UserRole } from '../types/lar';

export interface NavRouteConfig {
  path: string;
  label: string;
  shortDesc: string;
  allowedRoles: UserRole[];
  section: 'amministrazione' | 'gestione' | 'rete' | 'ospiti';
}

export const RBAC_ROUTES: NavRouteConfig[] = [
  {
    path: '/admin/console',
    label: 'Regia Consorzio',
    shortDesc: 'KPI globali, finanza e sync rete',
    allowedRoles: ['admin'],
    section: 'amministrazione',
  },
  {
    path: '/admin/strutture',
    label: 'Soci & Quote L.A.R.',
    shortDesc: 'Anagrafica agriturismi e quote',
    allowedRoles: ['admin'],
    section: 'amministrazione',
  },
  {
    path: '/admin/sicurezza',
    label: 'Sicurezza, 2FA & NIS2',
    shortDesc: 'Utenti Firebase, 2FA TOTP, AI Act log e NIS2',
    allowedRoles: ['admin'],
    section: 'amministrazione',
  },
  {
    path: '/dashboard',
    label: 'La Mia Struttura',
    shortDesc: 'Occupazione, ricavi e prenotazioni',
    allowedRoles: ['admin', 'member'],
    section: 'gestione',
  },
  {
    path: '/operazioni',
    label: 'Agenda Operativa',
    shortDesc: 'Accoglienza, monitoraggio PIN e arrivi di rete',
    allowedRoles: ['admin', 'member', 'staff'],
    section: 'gestione',
  },
  {
    path: '/registro-campagna',
    label: 'Campagna & Cantina',
    shortDesc: 'Lotti, raccolti e controlli HACCP',
    allowedRoles: ['admin', 'member'],
    section: 'gestione',
  },
  {
    path: '/copilot-gestore',
    label: 'AI Copilot Gestore',
    shortDesc: 'Documenti AI, test Concierge e prezzi',
    allowedRoles: ['admin', 'member', 'staff'],
    section: 'gestione',
  },
  {
    path: '/checkin-istituzionale',
    label: 'Check-in Questura/ISTAT',
    shortDesc: 'Alloggiati Web e ISTAT Ross 1000',
    allowedRoles: ['admin', 'member'],
    section: 'gestione',
  },
  {
    path: '/turni-staff',
    label: 'Turni Staff',
    shortDesc: 'Planner operativo offline e coda sync',
    allowedRoles: ['admin', 'member'],
    section: 'gestione',
  },
  {
    path: '/academy',
    label: 'Academy Interna',
    shortDesc: 'Manuali operativi e quiz AI per lo staff',
    allowedRoles: ['admin', 'member'],
    section: 'gestione',
  },
  {
    path: '/rete-associati',
    label: 'Scambi, Magazzino & Filiera',
    shortDesc: 'Dare/Avere soci, eccedenze e bilanci CER',
    allowedRoles: ['admin', 'member', 'staff'],
    section: 'rete',
  },
  {
    path: '/prevalenza-regionale',
    label: 'Prevalenza L.R. 4/2009',
    shortDesc: 'Materie prime proprie, L.A.R. DOP/IGP e terzi',
    allowedRoles: ['admin', 'member'],
    section: 'gestione',
  },
  {
    path: '/iso-qualita',
    label: 'Audit ISO & Manuali',
    shortDesc: 'ISO 21401, ISO 22000/HACCP e ISO 9001 JSON',
    allowedRoles: ['admin', 'member', 'staff'],
    section: 'rete',
  },
  {
    path: '/nis2-supply-chain',
    label: 'NIS2 & Supply Chain',
    shortDesc: 'Art. 21, fornitori ICT e timer CSIRT 24h/72h',
    allowedRoles: ['admin', 'member', 'staff'],
    section: 'rete',
  },
  {
    path: '/conformita-legale',
    label: 'Conformità & AI Act',
    shortDesc: 'GDPR, Reg. UE 2024/1689 e NIS2',
    allowedRoles: ['admin', 'member', 'staff'],
    section: 'rete',
  },
  {
    path: '/smart-energy',
    label: 'Smart Energy & CER',
    shortDesc: 'Consumi, bollette e gruppi d’acquisto energia',
    allowedRoles: ['admin', 'member', 'staff'],
    section: 'gestione',
  },
  {
    path: '/bandi-finanza',
    label: 'Bandi & Finanza',
    shortDesc: 'Elenco aggiornato bandi nazionali e regionali',
    allowedRoles: ['admin', 'member', 'staff'],
    section: 'rete',
  },
  {
    path: '/meteo-arpae',
    label: 'Meteo ARPAE & Danni',
    shortDesc: 'Allerte meteo locali e foto danni geolocalizzate',
    allowedRoles: ['admin', 'member'],
    section: 'gestione',
  },
  {
    path: '/percorsi-quantum',
    label: 'Percorsi Logistici L.A.R.',
    shortDesc: 'Giri prestabiliti ritiri/consegne inter-cantina',
    allowedRoles: ['admin', 'staff'],
    section: 'rete',
  },
  {
    path: '/attrezzature-manutenzioni',
    label: 'Mezzi & Manutenzioni',
    shortDesc: 'Scadenze impianti e sharing attrezzature tra soci',
    allowedRoles: ['admin', 'member', 'staff'],
    section: 'gestione',
  },
  {
    path: '/crittografia-e2e',
    label: 'Crittografia E2E & PQC',
    shortDesc: 'AES-GCM 256 Web Crypto e handshake PQC mock',
    allowedRoles: ['admin'],
    section: 'rete',
  },
  {
    path: '/secure-vault',
    label: 'L.A.R. Secure Vault',
    shortDesc: 'Chat effimera anti-screenshot per Direttivo & Admin',
    allowedRoles: ['admin'],
    section: 'rete',
  },
  {
    path: '/scopri',
    label: 'Esplora & Workation',
    shortDesc: 'Strutture, camere e tavoli 0% OTA',
    allowedRoles: ['admin', 'member', 'staff', 'guest'],
    section: 'ospiti',
  },
  {
    path: '/concierge',
    label: 'AI Concierge 24/7',
    shortDesc: 'Consigli multilingua su misura',
    allowedRoles: ['admin', 'member', 'staff', 'guest'],
    section: 'ospiti',
  },
  {
    path: '/checkin-ospite',
    label: 'Self Check-in PIN',
    shortDesc: 'Invio documento e PIN dal titolare',
    allowedRoles: ['admin', 'guest'],
    section: 'ospiti',
  },
  {
    path: '/menu-qr',
    label: 'Menù QR & Passaporti',
    shortDesc: 'Piatti, allergeni, vini e Bottega',
    allowedRoles: ['admin', 'guest'],
    section: 'ospiti',
  },
  {
    path: '/esperienze-ciclo',
    label: 'Adozioni & Cicloturismo',
    shortDesc: 'Filari, eventi e mappa e-bike',
    allowedRoles: ['admin', 'member', 'staff', 'guest'],
    section: 'ospiti',
  },
  {
    path: '/fidelity-gift',
    label: 'Gift Card & Fidelity',
    shortDesc: 'Passaporto cashback in tutta la rete',
    allowedRoles: ['admin', 'member', 'staff', 'guest'],
    section: 'ospiti',
  },
  {
    path: '/prenotazioni-ospite',
    label: 'Le Mie Richieste',
    shortDesc: 'Soggiorni, check-in, adozioni e bottega',
    allowedRoles: ['guest'],
    section: 'ospiti',
  },
];

export function getDefaultRouteForRole(role: UserRole): string {
  switch (role) {
    case 'admin':
      return '/admin/console';
    case 'member':
      return '/dashboard';
    case 'staff':
      return '/operazioni';
    case 'guest':
      return '/scopri';
  }
}
