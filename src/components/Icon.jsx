const PATHS = {
  panel: 'M4 4h7v9H4zM13 4h7v5h-7zM13 11h7v9h-7zM4 15h7v5H4z',
  team: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM2.5 20a6.5 6.5 0 0 1 13 0M16 4.3a3.5 3.5 0 0 1 0 6.4M18 14.2a6.5 6.5 0 0 1 3.5 5.8',
  offers: 'M4 8h16v11H4zM9 8V5h6v3M4 13h16',
  catalog: 'M5 4h14v16H5zM9 8h6M9 12h6M9 16h3',
  reports: 'M4 20h16M7 16v-5M12 16V6M17 16v-8',
  portal: 'M14 4h6v6M20 4l-9 9M18 14v6H4V6h6',
  add: 'M12 5v14M5 12h14',
  help: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM9.5 9.5a2.5 2.5 0 1 1 3.6 2.2c-.7.4-1.1.9-1.1 1.8M12 16.5v.1',
  logout: 'M14 4h5v16h-5M10 8l-4 4 4 4M6 12h9',
}

/** Ícono decorativo: el texto visible lo pone quien lo usa. */
export default function Icon({ name }) {
  return (
    <svg
      className="icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={PATHS[name]} />
    </svg>
  )
}
