import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/**
 * Line icons drawn here (24×24, stroke), so the app loads nothing from an icon service.
 * Each entry is one or more SVG path `d` strings.
 */
const ICONS: Record<string, string[]> = {
  home: ['M3 11l9-8 9 8', 'M5 10v10h5v-6h4v6h5V10'],
  box: ['M3 7l9-4 9 4-9 4-9-4z', 'M3 7v10l9 4 9-4V7', 'M12 11v10'],
  bag: ['M5 8h14l1 13H4L5 8z', 'M9 11V7a3 3 0 016 0v4'],
  map: ['M9 4L3 6v14l6-2 6 2 6-2V4l-6 2-6-2z', 'M9 4v14', 'M15 6v14'],
  user: ['M12 12a4 4 0 100-8 4 4 0 000 8z', 'M4 21c0-4 4-6 8-6s8 2 8 6'],
  calendar: ['M4 6h16v15H4z', 'M4 10h16', 'M8 3v4', 'M16 3v4'],
  truck: ['M2 6h12v10H2z', 'M14 10h4l3 3v3h-7', 'M6 19a2 2 0 100-4 2 2 0 000 4z', 'M17 19a2 2 0 100-4 2 2 0 000 4z'],
  star: ['M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9L12 3z'],
  chat: ['M4 5h16v11H8l-4 4V5z'],
  bell: ['M6 16V11a6 6 0 1112 0v5l2 2H4l2-2z', 'M10 20a2 2 0 004 0'],
  wallet: ['M3 7h18v13H3z', 'M3 7l3-4h12l3 4', 'M16 13h3'],
  leaf: ['M5 19c0-9 6-14 15-14 0 9-5 15-14 15', 'M5 19l7-7'],
  clock: ['M12 21a9 9 0 100-18 9 9 0 000 18z', 'M12 7v5l3 2'],
  plus: ['M12 5v14', 'M5 12h14'],
  trash: ['M4 7h16', 'M9 7V4h6v3', 'M6 7l1 13h10l1-13'],
  logout: ['M10 4H4v16h6', 'M15 8l4 4-4 4', 'M19 12H9'],
  menu: ['M4 6h16', 'M4 12h16', 'M4 18h16'],
  close: ['M6 6l12 12', 'M18 6L6 18'],
  check: ['M5 12l5 5 9-10'],
  arrowLeft: ['M15 5l-7 7 7 7'],
  chevron: ['M6 9l6 6 6-6'],
  arrowUp: ['M12 19V5', 'M5 12l7-7 7 7'],
  arrowDown: ['M12 5v14', 'M5 12l7 7 7-7'],
  image: ['M3 5h18v14H3z', 'M3 16l5-5 4 4 3-3 6 6', 'M15 9a1.5 1.5 0 100-3 1.5 1.5 0 000 3z'],
  support: ['M12 21a9 9 0 100-18 9 9 0 000 18z', 'M9.5 9a2.5 2.5 0 115 .5c0 1.5-2.5 2-2.5 3.5', 'M12 17h.01'],
  external: ['M14 4h6v6', 'M20 4l-9 9', 'M18 14v6H4V6h6'],
  print: ['M7 8V3h10v5', 'M5 8h14v8h-2', 'M7 16H5', 'M7 13h10v8H7z'],
  users: ['M9 11a4 4 0 100-8 4 4 0 000 8z', 'M2 21c0-4 3-6 7-6s7 2 7 6', 'M16 3.5a4 4 0 010 7', 'M18 15c2.5.5 4 2.5 4 6'],
  shield: ['M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3z', 'M9 12l2 2 4-4'],
  inbox: ['M3 13l3-8h12l3 8v6H3z', 'M3 13h5l1 3h6l1-3h5'],
  card: ['M3 6h18v12H3z', 'M3 10h18', 'M7 15h4'],
  coins: ['M8 10a5 3 0 100-.01', 'M3 10v4c0 1.7 2.2 3 5 3s5-1.3 5-3v-4', 'M11 6.5c.9-.3 1.9-.5 3-.5 2.8 0 5 1.3 5 3v6c0 1.7-2.2 3-5 3'],
  send: ['M4 12l16-8-6 16-3-7-7-1z'],
  flag: ['M5 21V4', 'M5 4h12l-2 4 2 4H5'],
  landmark: ['M3 21h18', 'M5 21V10', 'M19 21V10', 'M9 21v-7h6v7', 'M2 10l10-6 10 6'],
  building: ['M4 21V5l8-2v18', 'M12 8h8v13', 'M7 8h2', 'M7 12h2', 'M7 16h2', 'M15 12h2', 'M15 16h2', 'M2 21h20'],
  chart: ['M4 4v16h16', 'M8 16v-5', 'M12 16V8', 'M16 16v-3'],
  list: ['M8 6h13', 'M8 12h13', 'M8 18h13', 'M3 6h.01', 'M3 12h.01', 'M3 18h.01'],
  search: ['M11 18a7 7 0 100-14 7 7 0 000 14z', 'M21 21l-5-5'],
  upload: ['M12 16V4', 'M7 9l5-5 5 5', 'M4 20h16'],
  refresh: ['M20 11a8 8 0 00-14.7-4.3L4 8', 'M4 4v4h4', 'M4 13a8 8 0 0014.7 4.3L20 16', 'M20 20v-4h-4'],
  pencil: ['M4 20h4L19 9l-4-4L4 16v4z', 'M14 6l4 4'],
  merge: ['M6 4v5a6 6 0 006 6h6', 'M15 12l3 3-3 3', 'M6 20v-4'],
  copy: ['M9 9h11v12H9z', 'M5 15H4V3h11v2'],
  key: ['M14 10a4 4 0 10-.01 0', 'M11 13l-8 8', 'M6 18l2 2', 'M8 16l2 2'],
  heart: ['M12 20s-8-5-8-11a4.5 4.5 0 018-2.8A4.5 4.5 0 0120 9c0 6-8 11-8 11z'],
  globe: ['M12 21a9 9 0 100-18 9 9 0 000 18z', 'M3 12h18', 'M12 3c3 3 3 15 0 18', 'M12 3c-3 3-3 15 0 18'],
};

@Component({
  selector: 'app-icon',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'inline-block shrink-0', '[style.width.px]': 'size()', '[style.height.px]': 'size()', 'aria-hidden': 'true' },
  template: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="h-full w-full">
      @for (d of paths(); track $index) {
        <path [attr.d]="d" />
      }
    </svg>
  `,
})
export class Icon {
  readonly name = input.required<string>();
  readonly size = input(20);
  protected readonly paths = computed(() => ICONS[this.name()] ?? []);
}
