// Primary navigation, shared by the inline header nav and the drawer.
export const NAV_ITEMS = [
  { to: '/', label: 'Home', end: true },
  { to: '/reels', label: 'Evidence reels', end: false },
  { to: '/dossier/case-001', label: 'Case dossier', end: false },
  { to: '/tracker', label: 'Man Dan FC tracker', end: false },
] as const;
