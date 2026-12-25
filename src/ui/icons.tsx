const P = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

export const FeedIcon = () => (
  <svg viewBox="0 0 24 24" width="22" height="22" {...P}>
    <path d="M7 4h10l-1 4H8z" />
    <path d="M8 8l1 12h6l1-12" />
    <circle cx="11" cy="14" r=".8" fill="currentColor" />
    <circle cx="13.5" cy="16.5" r=".8" fill="currentColor" />
  </svg>
);

export const CleanIcon = () => (
  <svg viewBox="0 0 24 24" width="22" height="22" {...P}>
    <path d="M12 3c3 4 6 7.5 6 11a6 6 0 0 1-12 0c0-3.5 3-7 6-11z" />
    <path d="M9.5 15a2.5 2.5 0 0 0 2.5 2.5" />
  </svg>
);

export const ShopIcon = () => (
  <svg viewBox="0 0 24 24" width="22" height="22" {...P}>
    <path d="M5 8h14l-1.2 11H6.2z" />
    <path d="M9 8V6a3 3 0 0 1 6 0v2" />
  </svg>
);

export const SellIcon = () => (
  <svg viewBox="0 0 24 24" width="22" height="22" {...P}>
    <circle cx="12" cy="12" r="8" />
    <path d="M14.5 9.2c-.5-.8-1.4-1.2-2.5-1.2-1.4 0-2.5.8-2.5 1.9 0 2.6 5 1.4 5 4.1 0 1.1-1.1 2-2.5 2-1.2 0-2.1-.5-2.6-1.3M12 6.5v1.5M12 16v1.5" />
  </svg>
);

export const GearIcon = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" {...P}>
    <circle cx="12" cy="12" r="3" />
    <path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1" />
  </svg>
);

export const CoinIcon = () => (
  <svg viewBox="0 0 24 24" width="18" height="18">
    <circle cx="12" cy="12" r="9" fill="#f2c94c" stroke="#b8860b" strokeWidth="1.5" />
    <circle cx="12" cy="12" r="5.5" fill="none" stroke="#b8860b" strokeWidth="1.2" />
  </svg>
);

export const TankIcon = () => (
  <svg viewBox="0 0 24 24" width="22" height="22" {...P}>
    <rect x="3.5" y="6" width="17" height="13" rx="1.5" />
    <path d="M3.5 9.5c2 1 4 1 6 0s4-1 6 0 3.5 1 5 0" />
    <path d="M9 15.5c1-1.2 2.6-1.2 3.6 0-1 1.2-2.6 1.2-3.6 0zM12.6 15.5l1.6-1v2z" />
  </svg>
);
