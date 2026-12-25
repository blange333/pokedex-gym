/* src/js/00b-ui-icons.js — Inline SVG pod currentColor (zero kwadratów emoji) */
const UI_SVG = {
  dex:      '<path d="M3 4.5A2.5 2.5 0 0 1 5.5 2H13v12H5.5A2.5 2.5 0 0 1 3 11.5z"/><path d="M6 5h4.5M6 8h4.5"/>',
  gym:      '<path d="M8 2l5.5 3.2v5.6L8 14l-5.5-3.2V5.2z"/><circle cx="8" cy="8" r="2.2"/>',
  lab:      '<path d="M6 2h4M7 2v4l-3.5 6A1.5 1.5 0 0 0 4.8 14h6.4a1.5 1.5 0 0 0 1.3-2L9 6V2"/>',
  flow:     '<rect x="2" y="2.5" width="4.5" height="4.5" rx="1"/><rect x="9.5" y="2.5" width="4.5" height="4.5" rx="1"/><rect x="5.75" y="9.5" width="4.5" height="4.5" rx="1"/><path d="M6.5 4.75h3M8 7v2.5"/>',
  editor:   '<path d="M3 6V3h3M10 3h3v3M13 10v3h-3M6 13H3v-3"/>',
  retro:    '<rect x="2" y="4.5" width="12" height="7" rx="2"/><path d="M5.5 6.5v3M4 8h3"/><circle cx="10.5" cy="7.5" r=".7" fill="currentColor"/><circle cx="12" cy="8.8" r=".7" fill="currentColor"/>',
  menu:     '<path d="M2.5 4.5h11M2.5 8h11M2.5 11.5h11"/>',
  hand:     '<rect x="3" y="4" width="6" height="9" rx="1"/><path d="M9 5.5l3 1.2-2.2 6.8"/>',
  undo:     '<path d="M5 6H2.5V3.5"/><path d="M3 6a5.2 5.2 0 1 1 1.2 5.5"/>',
  hint:     '<path d="M6 12h4M6.5 14h3M5.2 9.8A4 4 0 1 1 10.8 9.8c-.6.6-.8 1.2-.8 2.2H6c0-1-.2-1.6-.8-2.2z"/>',
  close:    '<path d="M4 4l8 8M12 4l-8 8"/>',
  play:     '<path d="M5 3.5l7.5 4.5L5 12.5z" fill="currentColor" stroke="none"/>',
  flag:     '<path d="M4 2.5v11M4 3.5h8l-1.8 2.5L12 8.5H4"/>',
  prize:    '<circle cx="8" cy="6.5" r="3.5"/><path d="M6 9.5L4.8 14 8 12.5 11.2 14 10 9.5"/>',
  stadium:  '<path d="M2.5 12.5h11M4 12.5V6l4-3 4 3v6.5M6.5 12.5V9h3v3.5"/>',
  supporter:'<circle cx="8" cy="5.5" r="2.5"/><path d="M3.5 13.5a4.5 4.5 0 0 1 9 0"/>',
  speed:    '<path d="M9 2L4 9h4l-1 5 5-7H8z"/>',
  volOn:    '<path d="M2.5 6.2h2.8L8.8 3.2v9.6L5.3 9.8H2.5z"/><path d="M11.2 5.6a3.5 3.5 0 0 1 0 4.8M13 3.8a6 6 0 0 1 0 8.4"/>',
  volOff:   '<path d="M2.5 6.2h2.8L8.8 3.2v9.6L5.3 9.8H2.5z"/><path d="M11.2 6l3.3 4M14.5 6l-3.3 4"/>',
  eye:      '<path d="M1.8 8s2.3-4.2 6.2-4.2S14.2 8 14.2 8s-2.3 4.2-6.2 4.2S1.8 8 1.8 8z"/><circle cx="8" cy="8" r="2"/>',
  trophy:   '<path d="M5 2.5h6v3.8a3 3 0 0 1-6 0z"/><path d="M5 4H2.8v1.2A2.2 2.2 0 0 0 5 7.4M11 4h2.2v1.2A2.2 2.2 0 0 1 11 7.4M8 9.3V12M5.5 13.5h5M6.5 12h3"/>',
  book:     '<path d="M2.5 3.5h4a1.5 1.5 0 0 1 1.5 1.5v8.2a1.3 1.3 0 0 0-1.3-1H2.5zM13.5 3.5h-4A1.5 1.5 0 0 0 8 5v8.2a1.3 1.3 0 0 1 1.3-1h4.2z"/>',
  refresh:  '<path d="M13 8a5 5 0 1 1-1.5-3.5L13 6"/><path d="M13 2.5V6H9.5"/>',
  energy:   '<path d="M9 2L4 9h4l-1 5 5-7H8z"/>',
  fast:     '<path d="M2.5 4.2l5 3.8-5 3.8zM8.5 4.2l5 3.8-5 3.8z" fill="currentColor" stroke="none"/>',
  retreat:  '<path d="M6.2 4.5L2.5 8l3.7 3.5"/><path d="M3 8h8.5a2 2 0 0 1 2 2v2.5"/>',
  star:     '<path d="M8 2l1.85 3.75 4.15.6-3 2.9.7 4.1L8 11.4l-3.7 1.95.7-4.1-3-2.9 4.15-.6z"/>',
  bench:    '<path d="M2.5 8.5h11M3.5 8.5v4.5M12.5 8.5v4.5M3 5.5h10v3H3z"/>',
  lock:     '<rect x="3.5" y="7" width="9" height="6.5" rx="1.2"/><path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2"/>',
  check:    '<path d="M3.2 8.4l3.1 3.1 6.5-6.8"/>',
  ban:      '<circle cx="8" cy="8" r="5.5"/><path d="M4.2 4.2l7.6 7.6"/>',
  target:   '<circle cx="8" cy="8" r="5.5"/><circle cx="8" cy="8" r="2.2"/><path d="M8 1.5v2M8 12.5v2M1.5 8h2M12.5 8h2"/>',
  swords:   '<path d="M3 13l7.5-7.5M9.5 3l3.5.5-.5 3.5M13 13L5.5 5.5M6.5 3L3 3.5l.5 3.5M4.5 10.5l1 1M10.5 10.5l1 1"/>',
  grad:     '<path d="M8 3L1.5 6.2 8 9.4l6.5-3.2z"/><path d="M4 7.5v3.2c0 1 1.8 2 4 2s4-1 4-2V7.5M14.5 6.5v4"/>',
  users:    '<circle cx="6" cy="5.5" r="2.2"/><path d="M2 13a4 4 0 0 1 8 0"/><circle cx="11.2" cy="6.2" r="1.8"/><path d="M11 9.5a3.2 3.2 0 0 1 3 3.2"/>',
  map:      '<path d="M2.2 4.2l3.8-1.4 4 1.4 3.8-1.4v9L10 13.2l-4-1.4-3.8 1.4z"/><path d="M6 2.8v9M10 4.2v9"/>',
  scroll:   '<path d="M4 3h8a1.5 1.5 0 0 1 1.5 1.5V12a1.5 1.5 0 0 1-1.5 1.5H4A1.5 1.5 0 0 1 2.5 12V4.5A1.5 1.5 0 0 1 4 3z"/><path d="M5.5 6h5M5.5 8.5h5M5.5 11h3"/>',
  prev:     '<path d="M4 3.5v9M12.5 3.5L6.2 8l6.3 4.5z" fill="currentColor" stroke="none"/>',
  back:     '<path d="M10.5 3.5L4.5 8l6 4.5z" fill="currentColor" stroke="none"/>',
  next:     '<path d="M12 3.5v9M3.5 3.5L9.8 8l-6.3 4.5z" fill="currentColor" stroke="none"/>',
  hourglass:'<path d="M4.5 2.5h7M4.5 13.5h7M5.2 2.5c0 3 2.8 4.2 2.8 5.5s-2.8 2.5-2.8 5.5M10.8 2.5c0 3-2.8 4.2-2.8 5.5s2.8 2.5 2.8 5.5"/>',
  shield:   '<path d="M8 2l5 2v4c0 3.2-2.2 5.3-5 6-2.8-.7-5-2.8-5-6V4z"/>',
  spark:    '<path d="M8 2l1.4 4L13.5 8l-4.1 2L8 14l-1.4-4L2.5 8l4.1-2z"/>'
};

function uiIcon(name, cls = "") {
  const p = UI_SVG[name];
  if (!p) return "";
  return `<svg class="ui-ico${cls ? " " + cls : ""}" width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
}
