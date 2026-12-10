// A Mech drawn as an SVG rig: hard edges, a heavy gait, no borrowed artwork.
// The gait is pure CSS (see .walker in styles.css), so a screen can hold a
// dozen walkers without a single JavaScript timer.

export type WalkerVariant = 'heavy' | 'light' | 'quad';

/** Picks a silhouette from the Mech's name, the way the sheet picks a pattern. */
export const walkerVariantFor = (name: string): WalkerVariant => {
  if (/jackhammer|quad|spider/i.test(name)) return 'quad';
  if (/gopher|mantis|scout|runner/i.test(name)) return 'light';
  return 'heavy';
};

const Legs = ({ variant }: { variant: WalkerVariant }) => {
  if (variant === 'quad') {
    return (
      <g className="w-legs">
        <g className="w-leg w-leg-b">
          <polygon points="70,96 84,94 66,140 58,138" />
          <polygon points="58,136 68,134 52,170 44,168" />
          <polygon points="38,166 60,164 62,176 36,176" />
        </g>
        <g className="w-leg w-leg-a">
          <polygon points="124,92 138,92 142,138 128,138" />
          <polygon points="128,136 142,134 150,168 136,170" />
          <polygon points="132,166 156,164 160,176 132,176" />
        </g>
        <g className="w-leg w-leg-d">
          <polygon points="86,100 100,98 96,142 82,142" />
          <polygon points="82,140 96,138 100,170 86,172" />
          <polygon points="78,168 102,166 106,178 76,178" />
        </g>
        <g className="w-leg w-leg-c">
          <polygon points="108,98 122,100 132,142 118,144" />
          <polygon points="118,142 132,140 140,170 126,172" />
          <polygon points="122,168 148,166 152,178 122,178" />
        </g>
      </g>
    );
  }

  const light = variant === 'light';
  const thighB = light ? '86,102 102,102 99,140 87,140' : '82,104 104,104 100,140 86,140';
  const shinB = light ? '88,138 99,138 101,170 89,170' : '86,138 100,138 103,168 88,168';
  const footB = light ? '82,168 102,168 106,177 80,177' : '80,166 106,166 110,176 76,176';
  const thighA = light ? '108,102 124,102 121,142 107,142' : '106,104 128,104 124,142 110,142';
  const shinA = light ? '108,140 121,140 124,172 111,172' : '110,140 124,140 128,170 113,170';
  const footA = light ? '106,170 128,170 132,178 104,178' : '105,168 133,168 137,178 101,178';

  return (
    <g className="w-legs">
      <g className="w-leg w-leg-b">
        <polygon points={thighB} />
        <polygon points={shinB} />
        <polygon points={footB} />
      </g>
      <g className="w-leg w-leg-a">
        <polygon points={thighA} />
        <polygon points={shinA} />
        <polygon points={footA} />
      </g>
    </g>
  );
};

const Frame = ({ variant }: { variant: WalkerVariant }) => {
  if (variant === 'quad') {
    return (
      <g className="w-torso">
        <polygon className="w-hull" points="52,66 142,60 158,92 148,116 62,120 44,92" />
        <polygon className="w-plate" points="58,72 136,66 146,86 62,94" />
        <polygon className="w-head" points="136,54 166,50 178,70 170,88 138,88" />
        <polygon className="w-glass" points="142,60 162,57 170,69 164,80 144,80" />
        <circle className="w-eye" cx="160" cy="70" r="3" />
        <rect className="w-gun" x="168" y="84" width="26" height="9" rx="2" />
        <rect className="w-gun-dark" x="190" y="81" width="7" height="15" rx="2" />
        <path className="w-mast" d="M144 52 L138 30" />
        <circle className="w-beacon" cx="138" cy="29" r="4" />
        <path className="w-vent" d="M66 100 L82 100 M66 106 L82 106" />
      </g>
    );
  }

  const light = variant === 'light';
  return (
    <g className="w-torso">
      <polygon
        className="w-hull"
        points={light ? '70,60 124,50 140,74 134,110 80,116 62,88' : '60,56 130,44 154,70 146,112 74,118 52,84'}
      />
      <polygon
        className="w-plate"
        points={light ? '74,66 120,56 132,72 92,82' : '66,62 126,50 142,68 96,80'}
      />
      <polygon className="w-neck" points={light ? '110,44 132,40 136,52 114,56' : '120,44 150,40 154,54 124,58'} />
      <polygon
        className="w-head"
        points={light ? '112,22 148,18 160,36 154,54 116,56' : '118,18 160,12 176,32 170,52 122,56'}
      />
      <polygon
        className="w-glass"
        points={light ? '120,28 147,25 154,36 149,47 124,49' : '128,24 158,20 166,32 160,44 132,47'}
      />
      <circle className="w-eye" cx={light ? 148 : 154} cy={light ? 37 : 35} r="3" />
      <polygon
        className="w-pauldron"
        points={light ? '96,46 134,38 144,58 102,68' : '100,44 142,36 152,58 108,68'}
      />
      <polygon className="w-hull" points={light ? '58,66 72,60 76,92 62,98' : '56,64 72,58 78,92 60,98'} />
      <circle className="w-joint" cx="116" cy="74" r={light ? 7 : 9} />
      <g className="w-arm">
        <polygon className="w-hull" points={light ? '106,72 120,68 126,102 110,106' : '106,72 122,68 128,104 110,108'} />
        <polygon className="w-plate" points={light ? '112,96 128,92 132,112 114,116' : '112,98 132,94 136,114 116,118'} />
        <rect className="w-gun" x="128" y="88" width={light ? 52 : 60} height="11" rx="2" />
        <rect className="w-gun-dark" x={light ? 164 : 172} y="84" width="9" height="19" rx="2" />
        <circle className="w-joint" cx="146" cy="94" r="6" />
      </g>
      <path className="w-mast" d={light ? 'M126 16 L116 3' : 'M132 14 L124 3'} />
      <circle className="w-beacon" cx={light ? 116 : 124} cy="3" r="4" />
      <path className="w-vent" d="M70 92 L86 92 M70 98 L86 98" />
      <circle className="w-bolt" cx="84" cy="76" r="2.5" />
      <circle className="w-bolt" cx="98" cy="72" r="2.5" />
    </g>
  );
};

/** Sparks and a lazy gait when the chassis is running low. */
const Sparks = () => (
  <g className="w-sparks">
    <path d="M148 62 l10 -14 M156 66 l16 -8 M140 70 l6 -10" />
    <circle cx="126" cy="86" r="2" />
    <circle cx="96" cy="96" r="1.6" />
  </g>
);

export function Walker({
  variant = 'heavy',
  tone = 'union',
  size = 180,
  damaged = false,
  still = false,
  className = '',
}: {
  variant?: WalkerVariant;
  tone?: 'union' | 'npc';
  size?: number;
  damaged?: boolean;
  still?: boolean;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 200 190"
      width={size}
      height={Math.round(size * 0.95)}
      className={`walker ${variant} ${tone} ${still ? 'still' : ''} ${damaged ? 'damaged' : ''} ${className}`}
      role="presentation"
      aria-hidden="true"
      focusable="false"
    >
      <ellipse className="walker-shadow" cx="100" cy="180" rx={variant === 'quad' ? 66 : 50} ry="7" />
      <Legs variant={variant} />
      <Frame variant={variant} />
      {damaged && <Sparks />}
    </svg>
  );
}

/** A dismounted Pilot: no Mech, so no armour worth drawing. */
export function Pilot({ size = 44, tone = 'union' }: { size?: number; tone?: 'union' | 'npc' }) {
  return (
    <svg
      viewBox="0 0 60 92"
      width={size}
      height={Math.round(size * 1.53)}
      className={`pilot-figure ${tone}`}
      role="presentation"
      aria-hidden="true"
      focusable="false"
    >
      <ellipse className="walker-shadow" cx="30" cy="86" rx="15" ry="3.5" />
      <polygon className="p-leg" points="22,56 28,56 27,78 20,78" />
      <polygon className="p-leg" points="32,56 38,56 41,78 34,78" />
      <polygon className="p-boot" points="18,76 28,76 29,85 16,85" />
      <polygon className="p-boot" points="33,76 43,76 45,85 32,85" />
      <polygon className="p-body" points="19,24 41,24 44,50 36,58 24,58 16,50" />
      <rect className="p-pack" x="12" y="26" width="8" height="20" rx="2" />
      <circle className="p-head" cx="30" cy="14" r="8" />
      <rect className="p-visor" x="25" y="11" width="12" height="5" rx="2" />
      <polygon className="p-arm" points="40,28 48,30 46,48 39,46" />
      <path className="p-sling" d="M22 28 L38 44" />
    </svg>
  );
}
