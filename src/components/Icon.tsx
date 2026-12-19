// One authored icon set: 24px grid, 2px round stroke, currentColor.
const P: Record<string, preact.JSX.Element> = {
  today: (
    <>
      <circle cx="12" cy="12" r="8" />
      <circle cx="12" cy="12" r="2.6" fill="currentColor" stroke="none" />
    </>
  ),
  week: (
    <>
      <rect x="3.5" y="5" width="17" height="15" rx="2" />
      <path d="M3.5 10h17M9 5v15M15 5v15" />
    </>
  ),
  tasks: (
    <>
      <rect x="4" y="4" width="16" height="16" rx="3.5" />
      <path d="M8.5 12.2l2.6 2.6 4.6-5.6" />
    </>
  ),
  shop: (
    <>
      <path d="M5 8h14l-1.4 11.2a1 1 0 01-1 .8H7.4a1 1 0 01-1-.8z" />
      <path d="M9 8V7a3 3 0 016 0v1" />
    </>
  ),
  decide: (
    <>
      <path d="M12 4v16M8 20h8M5 7h14" />
      <path d="M7 7l-2.6 6.2a2.8 2.8 0 005.2 0zM17 7l-2.6 6.2a2.8 2.8 0 005.2 0z" />
    </>
  ),
  xmas: (
    <>
      <path d="M12 3.5l5.5 7.5h-2.8l3.8 5.5H5.5l3.8-5.5H6.5z" />
      <path d="M12 16.5V20" />
    </>
  ),
  notes: (
    <>
      <path d="M6.5 3.5h8l4 4v13h-12z" />
      <path d="M14.5 3.5v4h4M9.5 12h6M9.5 15.5h4.5" />
    </>
  ),
  check: <path d="M5.5 12.5l4.2 4.2 8.8-9.4" />,
  cart: (
    <>
      <path d="M3.5 5h2.2l2 10h10l1.8-7.2H7" />
      <circle cx="9.5" cy="19" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="16.5" cy="19" r="1.2" fill="currentColor" stroke="none" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  note: (
    <>
      <path d="M5 5.5h14v10H11l-4 3.5v-3.5H5z" />
    </>
  ),
  trash: (
    <>
      <path d="M5 7h14M10 7V5h4v2M7 7l1 12.5h8L17 7" />
    </>
  ),
  edit: (
    <>
      <path d="M15.5 5.5l3 3L9 18H6v-3z" />
    </>
  ),
  chevL: <path d="M14.5 6l-6 6 6 6" />,
  chevR: <path d="M9.5 6l6 6-6 6" />,
  chevD: <path d="M6 9.5l6 6 6-6" />,
  plane: (
    <>
      <path d="M3 13.5l7-1.5 3.5-7.2c.4-.8 1.7-.6 1.7.4L14 12l5.6-1.2c1-.2 1.6 1.1.8 1.7L14 15.8 12.4 20l-1.6-.4.6-3.6-6.2 1.4z" />
    </>
  ),
  offline: (
    <>
      <path d="M4 9.5a12 12 0 0116 0M7 12.8a7.6 7.6 0 0110 0M10 16a3 3 0 014 0" />
      <path d="M4 4l16 16" />
    </>
  ),
  sync: (
    <>
      <path d="M19 12a7 7 0 01-12.2 4.7M5 12a7 7 0 0112.2-4.7" />
      <path d="M17.5 3.5v4h-4M6.5 20.5v-4h4" />
    </>
  ),
  close: <path d="M6.5 6.5l11 11M17.5 6.5l-11 11" />,
  undo: (
    <>
      <path d="M9 7L5 11l4 4" />
      <path d="M5 11h9a5 5 0 010 10h-3" />
    </>
  ),
  out: (
    <>
      <path d="M14 5h4.5v14H14M10 8l-4 4 4 4M6 12h9" />
    </>
  ),
}

export function Icon({ name, size = 22, class: cls }: { name: keyof typeof P | string; size?: number; class?: string }) {
  return (
    <svg
      class={cls ? `icon ${cls}` : 'icon'}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {P[name]}
    </svg>
  )
}
