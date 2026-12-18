import type { KpIconSet } from '@ketpsi-net/ui-core';

/** Line icons on a 24×24 grid, 2px strokes with round ends. */
const line = (shapes: string) =>
  `<g fill="none" stroke="#000" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${shapes}</g>`;

/**
 * A small set of everyday icons, drawn for KetPsi.UI: `KetPsiUI.icons(basicIcons)`. Register your own set (for
 * example Material Symbols or Lucide SVGs) after it to replace or add names.
 *
 * Names: `search`, `close`, `check`, `plus`, `minus`, `chevron-start`, `chevron-end`, `chevron-up`, `chevron-down`,
 * `arrow-start`, `arrow-end`, `more-horizontal`, `more-vertical`, `menu`, `calendar`, `eye`, `eye-off`, `edit`,
 * `delete`, `filter`, `download`, `upload`, `print`, `info`, `warning`, `error`. The `-start` and `-end` icons point to the
 * start or end of the line, so they are mirrored in right-to-left text.
 */
export const basicIcons: KpIconSet = {
  search: line('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>'),
  close: line('<path d="M6 6l12 12M18 6 6 18"/>'),
  check: line('<path d="m5 12.5 4.5 4.5L19 7"/>'),
  plus: line('<path d="M12 5v14M5 12h14"/>'),
  minus: line('<path d="M5 12h14"/>'),
  'chevron-start': { svg: line('<path d="m15 6-6 6 6 6"/>'), mirror: true },
  'chevron-end': { svg: line('<path d="m9 6 6 6-6 6"/>'), mirror: true },
  'chevron-up': line('<path d="m6 15 6-6 6 6"/>'),
  'chevron-down': line('<path d="m6 9 6 6 6-6"/>'),
  'arrow-start': { svg: line('<path d="M19 12H5M11 6l-6 6 6 6"/>'), mirror: true },
  'arrow-end': { svg: line('<path d="M5 12h14M13 6l6 6-6 6"/>'), mirror: true },
  'more-horizontal': '<circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/>',
  'more-vertical': '<circle cx="12" cy="5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="19" r="2"/>',
  menu: line('<path d="M4 6h16M4 12h16M4 18h16"/>'),
  calendar: line('<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M8 3v4M16 3v4"/>'),
  eye: line('<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'),
  'eye-off': line('<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/><path d="M3 3l18 18"/>'),
  edit: line('<path d="M4 20h4L19 9l-4-4L4 16v4z"/><path d="m13.5 6.5 4 4"/>'),
  delete: line('<path d="M4 7h16M10 11v6M14 11v6M9 7V4h6v3M6 7l1 13h10l1-13"/>'),
  filter: line('<path d="M4 5h16l-6 8v6l-4-2v-4L4 5z"/>'),
  download: line('<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>'),
  upload: line('<path d="M12 16V5M7 10l5-5 5 5M5 20h14"/>'),
  print: line('<path d="M7 9V3h10v6M7 17H5a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2"/><path d="M7 14h10v7H7z"/>'),
  info: line('<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>'),
  warning: line('<path d="M12 3 2 21h20L12 3z"/><path d="M12 10v4M12 17.5h.01"/>'),
  error: line('<circle cx="12" cy="12" r="9"/><path d="M12 7v6M12 16.5h.01"/>'),
};
