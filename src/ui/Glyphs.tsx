// A small glyph per piece of gear, so a rack of mounts can be read at a glance.
// Shapes only; nothing traced from the book.

import type { ReactElement } from 'react';

export type GearIconName =
  | 'laser'
  | 'cannon'
  | 'mortar'
  | 'melee'
  | 'flame'
  | 'armour'
  | 'legs'
  | 'antenna'
  | 'cargo'
  | 'repair'
  | 'hack'
  | 'scan'
  | 'reactor'
  | 'shield'
  | 'eject'
  | 'light'
  | 'scrap'
  | 'heart'
  | 'eye'
  | 'cog';

const RULES: [RegExp, GearIconName][] = [
  [/laser/i, 'laser'],
  [/flame|burn|inciner|pyro/i, 'flame'],
  [/mortar|missile|rocket|pod|artillery|shell/i, 'mortar'],
  [/cannon|caliber|calibre|machine|rifle|gun|slug|autocannon/i, 'cannon'],
  [/saw|rig\b|rigging|melee|fist|ram|blade|drill|mining|club/i, 'melee'],
  [/hatch|eject|escape|contour|vtu/i, 'eject'],
  [/shield|dome|projector|barrier|screen/i, 'shield'],
  [/armour|armor|plating|plated|reinforced/i, 'armour'],
  [/locomotion|spider|legs|tracks|walker/i, 'legs'],
  [/antenna|comms|radio|loudspeaker|speaker|uplink/i, 'antenna'],
  [/cargo|hold|transport|haul|storage|crate/i, 'cargo'],
  [/repair|weld|patch|medbay|maintenance|salvage/i, 'repair'],
  [/hack|database|decrypt|system/i, 'hack'],
  [/track|scan|sensor|target|radar|chaff|counter/i, 'scan'],
  [/reactor|power|engine|core|battery|generator/i, 'reactor'],
  [/light|search|flood|flare|illum|lamp/i, 'light'],
];

export const gearIcon = (name: string): GearIconName => RULES.find(([re]) => re.test(name))?.[1] ?? 'cog';

const PATHS: Record<GearIconName, ReactElement> = {
  laser: (
    <>
      <path d="M3 20 L14 9" />
      <path d="M12 4 L20 4 L20 12" />
      <path d="M9 15 L15 21" />
      <circle cx="5" cy="19" r="1.6" />
    </>
  ),
  cannon: (
    <>
      <rect x="3" y="10" width="13" height="6" rx="1.5" />
      <path d="M16 8 L21 8 L21 18 L16 18" />
      <path d="M3 19 L7 19" />
    </>
  ),
  mortar: (
    <>
      <path d="M4 19 L9 7 L14 19" />
      <path d="M6 15 H12" />
      <circle cx="18" cy="6" r="1.8" />
      <path d="M18 9 L18 12" />
    </>
  ),
  melee: (
    <>
      <path d="M5 19 L9 11 L13 15 L19 5" />
      <path d="M16 5 H19 V8" />
      <circle cx="5" cy="19" r="1.6" />
    </>
  ),
  flame: (
    <>
      <path d="M12 3 C15 8 18 10 18 14 A6 6 0 0 1 6 14 C6 11 8 9 10 8 C10 11 11 12 12 12 C13 9 12 6 12 3 Z" />
    </>
  ),
  armour: (
    <>
      <path d="M12 3 L20 6 V12 C20 17 16 20 12 21 C8 20 4 17 4 12 V6 Z" />
      <path d="M8 12 H16 M12 8 V16" />
    </>
  ),
  legs: (
    <>
      <path d="M8 3 L8 10 L5 14 L5 21" />
      <path d="M16 3 L16 10 L19 14 L19 21" />
      <path d="M8 10 H16" />
    </>
  ),
  antenna: (
    <>
      <path d="M12 21 V8" />
      <path d="M9 21 H15" />
      <path d="M8 6 A7 7 0 0 1 16 6" />
      <path d="M6 3 A11 11 0 0 1 18 3" />
      <circle cx="12" cy="7" r="1.4" />
    </>
  ),
  cargo: (
    <>
      <rect x="3" y="7" width="18" height="13" rx="1.5" />
      <path d="M3 12 H21 M12 7 V20" />
      <path d="M6 4 H18" />
    </>
  ),
  repair: (
    <>
      <path d="M14 4 A5 5 0 0 0 9 11 L4 17 A2 2 0 0 0 7 20 L13 14 A5 5 0 0 0 19 8 L16 11 L13 8 Z" />
    </>
  ),
  hack: (
    <>
      <rect x="6" y="6" width="12" height="12" rx="1.5" />
      <path d="M10 3 V6 M14 3 V6 M10 18 V21 M14 18 V21 M3 10 H6 M3 14 H6 M18 10 H21 M18 14 H21" />
    </>
  ),
  scan: (
    <>
      <circle cx="12" cy="12" r="8" />
      <path d="M12 12 L18 7" />
      <circle cx="12" cy="12" r="1.6" />
    </>
  ),
  reactor: (
    <>
      <circle cx="12" cy="12" r="7" />
      <path d="M12 5 V2 M12 19 V22 M5 12 H2 M19 12 H22" />
      <circle cx="12" cy="12" r="2.4" />
    </>
  ),
  shield: (
    <>
      <path d="M12 3 L19 6 V12 C19 17 15 20 12 21 C9 20 5 17 5 12 V6 Z" />
    </>
  ),
  eject: (
    <>
      <path d="M5 14 A7 7 0 0 1 19 14" />
      <path d="M12 4 V13" />
      <path d="M9 7 L12 4 L15 7" />
      <path d="M5 18 H19" />
    </>
  ),
  light: (
    <>
      <path d="M8 4 H16 L18 11 H6 Z" />
      <path d="M12 11 V15" />
      <path d="M7 20 L12 15 L17 20" />
      <path d="M4 8 L2 7 M20 8 L22 7" />
    </>
  ),
  scrap: (
    <>
      <path d="M4 9 L9 5 L16 6 L20 12 L16 18 L8 19 L4 14 Z" />
      <path d="M9 5 L8 19 M16 6 L20 12 L4 14" />
    </>
  ),
  heart: (
    <path d="M12 20 C5 15 3 11 3 8 A4.5 4.5 0 0 1 12 6 A4.5 4.5 0 0 1 21 8 C21 11 19 15 12 20 Z" />
  ),
  eye: (
    <>
      <path d="M2 12 C5 7 8 5 12 5 C16 5 19 7 22 12 C19 17 16 19 12 19 C8 19 5 17 2 12 Z" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  cog: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 3 V6 M12 18 V21 M3 12 H6 M18 12 H21 M6 6 L8 8 M16 16 L18 18 M18 6 L16 8 M8 16 L6 18" />
    </>
  ),
};

/** The glyph as a compass; `filled` gives it a plate to sit on. */
export function GearIcon({
  name,
  size = 16,
  className = '',
  filled = false,
}: {
  name: GearIconName;
  size?: number;
  className?: string;
  filled?: boolean;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      className={`glyph ${filled ? 'filled' : ''} ${className}`}
      role="presentation"
      aria-hidden="true"
      focusable="false"
    >
      {PATHS[name]}
    </svg>
  );
}
