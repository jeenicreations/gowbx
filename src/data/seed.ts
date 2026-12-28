import { AppState } from '../types';

export function avatarDataUrl(initials: string, bg: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">
    <rect width="96" height="96" rx="48" fill="${bg}"/>
    <text x="48" y="57" text-anchor="middle" font-family="Plus Jakarta Sans, Arial, sans-serif" font-size="32" font-weight="700" fill="#FFFFFF">${initials}</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

/** Clean, empty initial state — zero mock/dummy data. ID sequence starts at WB001. */
export function createSeedState(): AppState {
  return {
    nextStaffNumber: 1, // First employee registered gets WB001
    staff: [],
    payments: [],
    editorWork: [],
    devProjects: [],
    attendance: [],
    liveLocations: [],
    leadBatches: [],
    businessListings: [],
    salarySlips: [],
    emergencyEntries: [],
    messages: [],
    leadership: [],
    trash: [],
    auditLog: [],
    settings: {
      companyName: 'WORLD BUILDING',
      gstNumber: '37HFOPD7870B1Z6',
      companyEmail: 'WORLDBUILDINGFOUNDER@GMAIL.COM',
      registeredAddress: 'Ongole, Prakasam District, Andhra Pradesh — 523001',
      founderName: 'WORLD BUILDING Founder',
      ownerName: 'Founder & Proprietor',
      ownerPhone: '',
      ownerEmail: 'WORLDBUILDINGFOUNDER@GMAIL.COM',
      theme: 'wb-light',
      minFullDayHours: 0,
      branches: [
        {
          id: 'ongole-branch-1',
          name: 'Ongole Branch 1',
          lat: 15.513118,
          lng: 80.03592,
          radiusMeters: 100,
        },
        {
          id: 'ongole-branch-2',
          name: 'Ongole Branch 2',
          lat: 15.492351,
          lng: 80.039241,
          radiusMeters: 100,
        },
      ],
      googleMapsApiKeyConfigured: false,
      failedPasswordAttempts: 0,
    },
  };
}
