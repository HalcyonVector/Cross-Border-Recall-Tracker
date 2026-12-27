// Products as a baggage scanner would show them, on a 200 by 200 field. Colour follows the scanner's own code:
// orange for organic matter, green for mixed and light materials, blue for metal, near black for what is dense.
export const MATERIAL = { o: '#ef7d0e', g: '#3c9a4b', b: '#1d63b5', k: '#14233f' };

const rect = (x, y, w, h, r = 4) =>
  `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${-(w - 2 * r)}a${r} ${r} 0 0 1 ${-r} ${-r}v${-(h - 2 * r)}a${r} ${r} 0 0 1 ${r} ${-r}z`;
const oval = (x, y, rx, ry = rx) =>
  `M${x - rx} ${y}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0z`;
const spokes = (x, y, r, n) =>
  Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    return `M${x} ${y}L${(x + r * Math.cos(a)).toFixed(1)} ${(y + r * Math.sin(a)).toFixed(1)}`;
  }).join('');
const coil = (x, y, w, h, n) => {
  const s = w / n;
  return `M${x} ${y}${Array.from({ length: n }, (_, i) => `q${s / 2} ${i % 2 ? h : -h} ${s} 0`).join('')}`;
};
const screws = (...at) => at.map(([x, y]) => oval(x, y, 2.6)).join('');

// Each part is [material, path] for a solid, or [material, path, width] for a wire, tube or bar.
const wheel = (x, y, r) => [
  ['g', oval(x, y, r), 5],
  ['b', oval(x, y, r - 5), 1.6],
  ['b', spokes(x, y, r - 5, 12), 0.8],
  ['k', oval(x, y, 4)],
];
const battery = (x, y, w, h) => [
  ['k', rect(x, y, w, h, 3)],
  ['b', rect(x + w * 0.3, y - 5, w * 0.4, 6, 1)],
];
const board = (x, y, w, h) => [
  ['g', rect(x, y, w, h, 2)],
  [
    'k',
    `${rect(x + 5, y + 5, w * 0.3, h * 0.35, 1)}${rect(x + w * 0.55, y + h * 0.5, w * 0.28, h * 0.3, 1)}`,
  ],
  ['b', `M${x + 6} ${y + h - 5}h${w * 0.4}M${x + w * 0.45} ${y + 7}h${w * 0.4}`, 1.4],
];

export const DRAWINGS = {
  bicycle: [
    ...wheel(48, 128, 36),
    ...wheel(152, 128, 36),
    ['b', 'M48 128L78 78L132 74L96 130L48 128M78 78L96 130M132 74L152 128', 5],
    ['b', 'M132 74L127 54L144 50M78 78L74 64', 4.5],
    ['o', 'M60 62q14 -7 30 0l-4 6h-20z'],
    ['b', oval(96, 130, 11), 3],
    ['b', 'M88 141L104 119', 3],
    ['k', oval(96, 130, 4)],
  ],
  scooter: [
    ...wheel(42, 156, 17),
    ...wheel(158, 156, 17),
    ['b', 'M150 150L128 38L106 34', 6],
    ['b', 'M44 146H128L148 128', 7],
    ...battery(62, 136, 50, 10),
    ['g', 'M100 33l16 3', 9],
    ...board(122, 48, 14, 20),
  ],
  stroller: [
    ...wheel(54, 164, 17),
    ...wheel(142, 164, 17),
    ['b', 'M54 160L138 62L168 44M142 160L78 98', 4.5],
    ['o', 'M62 74q4 -46 58 -44l-6 46z'],
    ['o', 'M62 74h52l22 44q-4 14 -22 14h-26q-22 -4 -26 -58z'],
    ['g', 'M70 82h40l14 30h-34q-16 -4 -20 -30z'],
    ['b', 'M64 72q6 -40 54 -40', 2],
    ['b', 'M58 138h72', 3],
    ['g', 'M160 48l14 -8', 9],
  ],
  helmet: [
    ['o', 'M28 122q-4 -78 74 -80q72 2 70 72l-6 14q-70 -18 -138 -6z'],
    ['g', 'M44 116q0 -56 58 -58q52 2 54 52q-56 -10 -112 6z'],
    ['k', 'M66 68l12 34M100 58v38M134 68l-10 32', 3],
    ['g', 'M44 122q10 40 40 46M152 122q-22 40 -68 46', 3],
    ['b', rect(78, 160, 16, 11, 3)],
    ['b', screws([50, 118], [150, 116])],
  ],
  cot: [
    ['o', 'M26 40v128M174 40v128', 8],
    ['o', 'M26 58H174M26 134H174', 6],
    ['o', 'M42 58v76M58 58v76M74 58v76M90 58v76M106 58v76M122 58v76M138 58v76M154 58v76', 3.4],
    ['g', rect(32, 116, 136, 16, 5)],
    ['b', screws([26, 58], [174, 58], [26, 134], [174, 134])],
    ['b', coil(36, 124, 128, 7, 16), 1.6],
  ],
  chair: [
    ['o', 'M62 28l6 82M132 28l-6 82', 7],
    ['o', rect(60, 30, 74, 40, 10)],
    ['g', rect(54, 98, 90, 20, 8)],
    ['b', 'M60 118L48 176M138 118L152 176M80 118L76 170M120 118L126 170', 5],
    ['b', 'M54 148H146', 3],
    ['b', screws([66, 106], [132, 106], [99, 108])],
  ],
  sofa: [
    ['o', rect(26, 58, 148, 66, 16)],
    ['g', rect(42, 92, 58, 30, 8)],
    ['g', rect(100, 92, 58, 30, 8)],
    ['o', rect(16, 82, 26, 66, 10)],
    ['o', rect(158, 82, 26, 66, 10)],
    ['b', coil(46, 128, 108, 9, 14), 2],
    ['o', rect(38, 134, 124, 14, 3)],
    ['b', 'M30 148v16M170 148v16', 6],
  ],
  bed: [
    ['o', rect(20, 44, 12, 116, 4)],
    ['o', rect(168, 86, 12, 74, 4)],
    ['g', rect(30, 98, 140, 26, 8)],
    ['o', rect(38, 80, 44, 22, 9)],
    ['b', coil(36, 111, 128, 9, 18), 1.8],
    ['o', rect(28, 126, 144, 12, 2)],
    ['b', screws([26, 131], [174, 131])],
  ],
  dresser: [
    ['o', rect(34, 28, 132, 144, 4)],
    ['o', `${rect(44, 38, 112, 36, 2)}${rect(44, 80, 112, 36, 2)}${rect(44, 122, 112, 36, 2)}`],
    ['b', 'M42 70h116M42 112h116M42 154h116', 2],
    [
      'b',
      `${oval(80, 56, 4)}${oval(120, 56, 4)}${oval(80, 98, 4)}${oval(120, 98, 4)}${oval(80, 140, 4)}${oval(120, 140, 4)}`,
    ],
    ['k', screws([40, 34], [160, 34], [40, 166], [160, 166])],
  ],
  table: [
    ['o', rect(20, 62, 160, 14, 4)],
    ['o', 'M36 76L28 168M164 76L172 168M66 76l-4 78M134 76l4 78', 7],
    ['b', 'M34 116H166', 3],
    ['b', screws([36, 69], [164, 69], [66, 69], [134, 69])],
  ],
  ladder: [
    ['b', 'M78 24L46 176M112 24L132 176', 7],
    ['b', 'M74 48h40M68 74h50M62 100h60M57 126h68M52 152h77', 5],
    ['g', rect(70, 16, 50, 12, 4)],
    ['g', 'M46 172v8M132 172v8', 10],
    ['b', 'M114 34L160 172', 4],
  ],
  powerbank: [
    ['g', rect(52, 26, 96, 148, 14)],
    ['k', `${rect(62, 62, 34, 98, 4)}${rect(104, 62, 34, 98, 4)}`],
    ['b', `${rect(72, 57, 14, 6, 1)}${rect(114, 57, 14, 6, 1)}`],
    ...board(62, 34, 76, 20),
    ['b', rect(88, 20, 24, 12, 2)],
    ['o', 'M79 60V52M121 60V52', 2],
  ],
  charger: [
    ['g', rect(60, 52, 80, 84, 12)],
    ['b', 'M84 52V26M116 52V26', 8],
    ['b', `${rect(74, 70, 28, 30, 3)}`],
    ['b', coil(75, 85, 26, 14, 9), 2],
    ...board(72, 108, 56, 20),
    ['k', oval(120, 84, 9)],
    ['g', 'M100 136q0 22 24 24t40 14', 5],
    ['b', 'M100 136q0 22 24 24t40 14', 1.4],
  ],
  lamp: [
    ['g', 'M66 28h68l26 66h-120z'],
    ['o', oval(100, 76, 16)],
    ['b', 'M93 82l4 -12l6 0l4 12', 1.6],
    ['b', rect(92, 90, 16, 14, 2)],
    ['b', 'M100 104v56', 6],
    ['b', rect(62, 158, 76, 12, 5)],
    ['g', 'M138 164q24 0 26 -22', 3],
    ['k', rect(76, 160, 48, 7, 2)],
  ],
  heater: [
    ['b', rect(28, 48, 144, 96, 8)],
    ['k', `${coil(42, 72, 116, 14, 14)}`, 3],
    ['k', `${coil(42, 96, 116, 14, 14)}`, 3],
    ['b', 'M42 120H158M42 60H158', 2],
    ['g', rect(136, 126, 28, 12, 3)],
    ['b', 'M50 144l-10 20M150 144l10 20', 6],
    ['g', 'M172 128q18 4 14 40', 3],
  ],
  fan: [
    ['b', oval(100, 76, 54), 3],
    ['b', oval(100, 76, 40), 1.4],
    [
      'g',
      'M100 76q-8 -40 18 -46q14 16 -18 46zM100 76q38 12 32 36q-22 6 -32 -36zM100 76q-34 22 -46 0q6 -22 46 0z',
    ],
    ['k', oval(100, 76, 11)],
    ['b', spokes(100, 76, 54, 16), 0.9],
    ['b', 'M100 130v34', 7],
    ['g', rect(66, 162, 68, 12, 6)],
  ],
  blender: [
    ['g', 'M66 32h68l-8 78h-52z'],
    ['b', 'M84 104l16 -10l16 10M88 96l12 8l12 -8', 3],
    ['g', 'M134 44q26 4 -4 46', 5],
    ['g', rect(62, 22, 76, 12, 5)],
    ['o', 'M68 112h64l12 60h-88z'],
    ['k', rect(82, 126, 36, 28, 4)],
    ['b', coil(84, 140, 32, 16, 8), 2.4],
    ['b', 'M100 100v28', 4],
    ...board(78, 158, 44, 10),
  ],
  kettle: [
    ['b', 'M58 64q42 -26 80 0l14 94h-108z'],
    ['b', 'M58 78L30 62l10 -8l22 14z'],
    ['o', 'M136 66q38 4 26 62q-4 14 -16 12', 9],
    ['k', coil(62, 146, 78, 12, 9), 3.4],
    ['b', oval(98, 46, 8)],
    ['g', rect(40, 158, 116, 12, 4)],
  ],
  pot: [
    ['b', 'M34 74h132l-8 74q-4 14 -18 14h-80q-14 0 -18 -14z'],
    ['g', 'M36 70q64 -34 128 0z'],
    ['b', oval(100, 46, 8)],
    ['b', 'M34 86H14v14h22M166 86h20v14h-22', 5],
    ['b', 'M44 150h112', 4],
  ],
  mug: [
    ['g', 'M52 44h84l-6 122q-2 8 -10 8h-52q-8 0 -10 -8z'],
    ['g', 'M134 66q38 0 34 34t-38 36', 9],
    ['b', 'M60 52h68l-5 106h-58z', 2.4],
    ['o', 'M56 84h76l-4 74q0 4 -4 4h-60q-4 0 -4 -4z'],
    ['g', rect(46, 34, 96, 12, 5)],
  ],
  bottle: [
    ['g', 'M76 66q-14 10 -14 26v72q0 10 10 10h56q10 0 10 -10v-72q0 -16 -14 -26z'],
    ['o', 'M64 100h72v62q0 8 -8 8h-56q-8 0 -8 -8z'],
    ['b', rect(74, 52, 52, 14, 3)],
    ['g', 'M84 52q0 -28 16 -30q16 2 16 30z'],
    ['b', 'M124 110h10M120 126h14M124 142h10', 2],
  ],
  cream: [
    ['g', 'M70 128L58 34h84l-12 94z'],
    ['o', 'M74 122l-9 -74h70l-9 74z'],
    ['b', 'M58 34h84', 6],
    ['g', rect(74, 130, 52, 38, 4)],
    ['b', 'M82 134v30M90 134v30M98 134v30M106 134v30M114 134v30', 1.4],
    ['b', rect(90, 124, 20, 8, 1)],
  ],
  hairdryer: [
    ['g', 'M52 44h74q34 4 34 34t-34 34h-74q-22 -6 -22 -34t22 -34z'],
    ['g', 'M124 50l44 -10v76l-44 -10z'],
    ['k', 'M118 56v44M126 56v44M134 58v40M142 60v36', 2.6],
    ['b', oval(66, 78, 20), 3],
    ['b', spokes(66, 78, 18, 8), 3],
    ['k', oval(66, 78, 8)],
    ['g', 'M72 110h32l-8 62h-26z'],
    ...board(77, 118, 18, 28),
    ['g', 'M84 172q2 16 -20 16', 4],
  ],
  phone: [
    ['g', rect(58, 18, 84, 164, 14)],
    ['b', rect(64, 32, 72, 134, 3), 2],
    ...battery(74, 88, 52, 66),
    ...board(72, 40, 56, 34),
    ['b', oval(122, 30, 5)],
    ['k', rect(90, 170, 20, 6, 2)],
  ],
  laptop: [
    ['g', rect(42, 36, 116, 82, 6)],
    ['b', rect(50, 44, 100, 66, 2), 2],
    ['g', 'M42 122h116l20 34h-156z'],
    ['k', 'M58 142h26l-2 10h-28zM88 142h26v10h-26zM118 142h24l4 10h-28z'],
    ['b', 'M54 128h92M52 134h96', 3],
    ['b', 'M56 120h12M132 120h12', 5],
  ],
  speaker: [
    ['o', rect(54, 22, 92, 156, 10)],
    ['b', oval(100, 124, 36), 4],
    ['g', oval(100, 124, 28)],
    ['k', oval(100, 124, 13)],
    ['b', oval(100, 58, 18), 3],
    ['k', oval(100, 58, 8)],
    ['b', 'M100 76v12', 2],
    ['b', screws([62, 30], [138, 30], [62, 170], [138, 170])],
  ],
  headset: [
    ['g', 'M42 112q-4 -80 58 -82q62 2 58 82', 9],
    ['b', 'M42 112q-4 -80 58 -82q62 2 58 82', 2],
    ['g', rect(26, 100, 32, 58, 12)],
    ['g', rect(142, 100, 32, 58, 12)],
    ['k', oval(42, 128, 9)],
    ['k', oval(158, 128, 9)],
    ['b', coil(34, 146, 16, 6, 4), 1.6],
    ...battery(151, 142, 14, 10),
  ],
  bear: [
    ['o', oval(100, 66, 36)],
    ['o', `${oval(70, 38, 14)}${oval(130, 38, 14)}`],
    ['o', oval(100, 128, 42, 44)],
    [
      'o',
      `${oval(54, 112, 13, 26)}${oval(146, 112, 13, 26)}${oval(74, 166, 18, 14)}${oval(126, 166, 18, 14)}`,
    ],
    ['g', oval(100, 76, 15, 11)],
    ['k', `${oval(87, 60, 4.5)}${oval(113, 60, 4.5)}${oval(100, 71, 4)}`],
    ['b', rect(84, 116, 32, 26, 3)],
    ['k', `${oval(93, 129, 5)}${oval(107, 129, 5)}`],
  ],
  toycar: [
    ['g', 'M22 126v-26q2 -10 14 -10h20l22 -32h54l24 32h12q12 2 12 12v24z'],
    ['o', 'M82 66h22v24h-38zM110 66h20l16 24h-36z'],
    ...wheel(60, 130, 19),
    ...wheel(144, 130, 19),
    ['b', 'M60 130H144', 3],
    ['k', rect(90, 104, 28, 16, 2)],
    ['b', coil(120, 112, 18, 9, 5), 2],
  ],
  blocks: [
    ['o', rect(30, 100, 62, 62, 5)],
    ['o', rect(102, 100, 62, 62, 5)],
    ['o', rect(66, 36, 62, 62, 5)],
    ['g', rect(40, 110, 42, 42, 3)],
    ['g', oval(133, 131, 20)],
    ['g', 'M97 46l22 40h-44z'],
    ['k', screws([36, 106], [158, 106], [122, 42])],
  ],
  rattle: [
    ['o', oval(100, 62, 40), 13],
    ['g', `${oval(66, 40, 12)}${oval(134, 40, 12)}${oval(100, 22, 12)}`],
    ['k', screws([64, 38], [69, 43], [132, 38], [137, 43], [98, 20], [103, 25])],
    ['o', 'M100 102v60', 15],
    ['g', oval(100, 172, 16)],
    ['k', screws([94, 172], [102, 168], [104, 176])],
  ],
  magnets: [
    ['g', oval(100, 100, 74), 3],
    ...[
      [70, 70],
      [100, 62],
      [130, 70],
      [62, 100],
      [92, 94],
      [122, 98],
      [142, 110],
      [76, 128],
      [106, 126],
      [128, 138],
      [94, 152],
    ].flatMap(([x, y]) => [
      ['k', oval(x, y, 11)],
      ['b', oval(x, y, 14), 1.4],
    ]),
  ],
  swing: [
    ['b', 'M58 24L22 176M58 24L82 176M150 24L118 176M150 24L180 176M50 26H158', 6],
    ['g', 'M88 30v92M122 30v92', 2],
    ['o', 'M80 118h50l-6 22h-38z'],
    ['b', 'M34 126H74M126 126H170', 3],
    ['b', screws([58, 26], [150, 26], [88, 30], [122, 30])],
  ],
  shirt: [
    ['o', 'M70 30L30 54l12 38l18 -8v88h80v-88l18 8l12 -38l-40 -24q-30 22 -60 0z'],
    ['o', 'M70 30q30 22 60 0l6 6q-36 26 -72 0z'],
    ['b', 'M100 48v122', 1.6],
    ['b', screws([100, 66], [100, 90], [100, 114], [100, 138], [100, 160])],
    ['g', 'M60 164h80M34 82l22 -10M166 82l-22 -10', 3],
  ],
  shoe: [
    ['o', 'M36 52h48q4 34 40 48l38 12q14 6 14 26h-142q-6 -40 2 -86z'],
    ['g', 'M30 138h148v12q-2 8 -10 8h-128q-10 0 -10 -10z'],
    ['b', 'M88 74l22 -10M96 88l22 -10M108 98l20 -10', 3],
    ['b', 'M48 146h70', 4],
    ['k', screws([92, 72], [100, 86], [112, 96])],
    ['o', 'M40 58h38l4 26h-44z'],
  ],
  necklace: [
    ['b', 'M40 34q0 78 60 92q60 -14 60 -92', 2.4],
    [
      'b',
      Array.from({ length: 13 }, (_, i) => {
        const t = i / 12;
        const x = 40 + 120 * t;
        return oval(x, 34 + 92 * Math.sin(Math.PI * t) ** 0.62, 4.6);
      }).join(''),
      2,
    ],
    ['b', 'M100 126l20 24l-20 32l-20 -32z'],
    ['k', 'M100 138l10 13l-10 17l-10 -17z'],
  ],
  backpack: [
    ['o', 'M52 72q0 -42 48 -44q48 2 48 44v84q0 16 -16 16h-64q-16 0 -16 -16z'],
    ['g', rect(64, 108, 72, 52, 8)],
    ['b', 'M66 118H134M58 82H142', 2.4],
    ['g', 'M84 30q0 -16 16 -16t16 16', 5],
    ['k', rect(84, 50, 20, 44, 8)],
    ['b', rect(89, 42, 10, 9, 2)],
    ['g', 'M104 70q28 0 24 30', 3],
    ['b', rect(94, 114, 12, 9, 2)],
  ],
  carabiner: [
    ['b', 'M70 34h42q30 4 26 40l-14 72q-6 26 -32 26t-34 -28l-14 -76q-2 -30 26 -34z', 9],
    ['b', 'M124 66l-12 70', 6],
    ['k', screws([124, 66], [112, 138])],
    ['g', 'M96 30q-40 -28 -66 14', 7],
    ['o', 'M86 172q0 18 -26 16', 7],
  ],
  tank: [
    ['b', 'M66 62q0 -24 34 -26q34 2 34 26v102q0 14 -14 14h-40q-14 0 -14 -14z'],
    ['b', rect(88, 20, 24, 18, 3)],
    ['k', 'M100 38v22M78 28h44', 4],
    ['g', 'M122 28q42 2 36 58', 5],
    ['b', oval(158, 98, 13)],
    ['k', oval(158, 98, 5)],
    ['g', rect(62, 92, 76, 10, 2)],
    ['g', rect(62, 140, 76, 10, 2)],
  ],
  drill: [
    [
      'g',
      'M36 48h94q12 2 12 14v20q0 10 -12 10h-34l-6 50h-34l6 -50h-14q-12 0 -12 -12v-20q0 -12 0 -12z',
    ],
    ['b', rect(92, 54, 42, 30, 3)],
    ['k', oval(60, 70, 15)],
    ['b', coil(48, 70, 24, 14, 7), 2],
    ['b', 'M142 62l16 4v10l-16 4z'],
    ['b', 'M158 71h30', 4],
    ...battery(46, 148, 52, 26),
    ['k', rect(88, 96, 8, 14, 2)],
    ['g', rect(42, 142, 60, 36, 5)],
  ],
  saw: [
    ['b', oval(104, 118, 48), 3],
    [
      'b',
      Array.from({ length: 24 }, (_, i) => {
        const a = (i / 24) * 6.283;
        const c = [Math.cos(a), Math.sin(a), Math.cos(a + 0.16), Math.sin(a + 0.16)];
        return `M${(104 + 47 * c[0]).toFixed(1)} ${(118 + 47 * c[1]).toFixed(1)}L${(104 + 57 * c[2]).toFixed(1)} ${(118 + 57 * c[3]).toFixed(1)}`;
      }).join(''),
      3,
    ],
    ['b', oval(104, 118, 46)],
    ['k', oval(104, 118, 10)],
    ['g', 'M44 112q4 -62 62 -62q44 0 58 40l-20 10q-8 -28 -40 -28t-40 40z'],
    ['g', 'M72 60q10 -36 52 -30t36 40', 11],
    ['k', rect(48, 60, 34, 26, 5)],
  ],
  mower: [
    ...wheel(48, 150, 19),
    ...wheel(142, 150, 23),
    ['g', 'M26 134q4 -28 34 -28h66q32 4 36 32z'],
    ['k', rect(74, 80, 44, 28, 5)],
    ['b', coil(78, 94, 36, 16, 8), 2.4],
    ['b', 'M58 146h72', 5],
    ['b', 'M132 118L176 30h-22', 5],
    ['g', 'M150 30h26', 8],
  ],
  generator: [
    ['b', 'M26 50h148v110h-148z', 6],
    ['b', rect(40, 70, 60, 64, 6)],
    ['k', oval(70, 102, 20)],
    ['b', oval(70, 102, 27), 3],
    ['g', rect(108, 66, 54, 32, 5)],
    ['o', rect(38, 54, 124, 14, 5)],
    ...board(110, 104, 48, 26),
    ...battery(112, 140, 40, 14),
    ['b', 'M40 160v12M160 160v12', 7],
  ],
  stove: [
    ['b', rect(38, 40, 124, 132, 5)],
    ['b', rect(50, 86, 100, 66, 4), 3],
    ['k', coil(56, 142, 88, 10, 10), 3],
    ['b', 'M54 104h92M54 122h92', 1.8],
    ['k', `${oval(58, 62, 6)}${oval(80, 62, 6)}${oval(120, 62, 6)}${oval(142, 62, 6)}`],
    ['b', 'M52 36h34M114 36h34', 5],
    ['b', 'M58 78h84', 4],
    ['o', 'M66 34q-6 -10 3 -18q9 8 3 18M128 34q-6 -10 3 -18q9 8 3 18', 2],
  ],
  fridge: [
    ['b', rect(52, 16, 96, 162, 6)],
    ['g', rect(60, 24, 80, 48, 3)],
    ['g', rect(60, 80, 80, 74, 3)],
    ['b', 'M60 104h80M60 128h80M60 48h80', 1.8],
    ['b', 'M132 44v20M132 86v28', 4],
    ['k', rect(66, 158, 34, 15, 6)],
    ['b', coil(104, 166, 34, 8, 6), 2.4],
  ],
  vacuum: [
    ['g', 'M120 20l14 8l-46 104l-18 -8z'],
    ['k', rect(92, 58, 26, 30, 5)],
    ['o', 'M76 86l34 14l-16 36l-32 -14z'],
    ['b', coil(96, 73, 18, 12, 6), 2],
    ['g', 'M38 146h84l10 22h-100z'],
    ['b', coil(44, 160, 76, 9, 12), 2.4],
    ['b', 'M118 24l10 -14h16', 6],
    ['g', 'M128 30q50 40 30 130', 3],
  ],
  candle: [
    ['g', 'M56 62h88v104q0 10 -10 10h-68q-10 0 -10 -10z', 4],
    ['o', 'M62 88h76v74q0 8 -8 8h-60q-8 0 -8 -8z'],
    ['k', 'M100 112V74', 2.4],
    ['o', 'M100 74q-18 -18 0 -44q18 26 0 44z'],
    ['b', rect(90, 164, 20, 5, 1)],
    ['g', rect(66, 112, 68, 34, 2)],
  ],
  chemical: [
    ['g', 'M58 74q0 -12 14 -16v-16h28v16h28q16 4 16 18v88q0 10 -10 10h-66q-10 0 -10 -10z'],
    ['o', 'M62 104h78v58q0 8 -8 8h-62q-8 0 -8 -8z'],
    ['b', rect(68, 24, 36, 20, 4)],
    ['g', 'M128 60q32 4 14 46', 8],
    ['k', 'M100 116l18 32h-36z', 3],
    ['k', 'M100 126v10M100 141v1', 3],
  ],
  pump: [
    ['b', 'M44 108h44v56h-44z'],
    ['b', oval(128, 136, 30)],
    ['k', oval(128, 136, 13)],
    ['b', 'M66 108V56h46', 9],
    ['b', oval(128, 56, 18), 4],
    ['k', 'M128 56l9 -9', 2.4],
    ['b', 'M98 136h-10', 9],
    ['b', 'M36 172h126', 6],
    ['b', screws([50, 114], [82, 114], [50, 158], [82, 158])],
  ],
  net: [
    ['b', 'M22 156V50q0 -8 8 -8h140q8 0 8 8v106', 7],
    [
      'g',
      'M42 44v104M62 44v104M82 44v104M102 44v104M122 44v104M142 44v104M162 44v104M26 64h148M26 84h148M26 104h148M26 124h148M26 144h148',
      1.2,
    ],
    ['o', oval(100, 150, 20)],
    ['k', 'M100 142l8 6l-3 9h-10l-3 -9z'],
  ],
  mirror: [
    ['b', oval(100, 84, 54, 64), 6],
    ['g', oval(100, 84, 48, 58)],
    ['b', 'M70 70l34 -34M82 88l46 -46', 2],
    ['b', 'M100 148v18', 6],
    ['b', rect(64, 164, 72, 11, 5)],
  ],
  parcel: [
    ['o', rect(32, 48, 136, 116, 3)],
    ['o', 'M32 78h136', 5],
    ['g', rect(56, 92, 58, 54, 6)],
    ['b', oval(136, 122, 15), 3],
    ['k', oval(136, 122, 5)],
    ['b', coil(64, 120, 42, 12, 7), 2],
  ],
};

const RULES = [
  ['bicycle', /bicycl|\bbikes?\b|\bforks?\b|e-?bike|handlebar|peloton|brake/],
  ['scooter', /scooter|hoverboard|skateboard|balance board/],
  ['stroller', /stroller|pushchair|\bpram|buggy|carriage/],
  ['helmet', /helmet|hard ?hat/],
  ['net', /\bgoals?\b|trampoline|\bnets?\b|hoop/],
  ['magnets', /magnet/],
  ['rattle', /rattle|teether|teething|pacifier|dummy|soother/],
  ['bear', /plush|teddy|\bdolls?\b|\bbear|soft toy|stuffed|squish|puppet|figur/],
  [
    'powerbank',
    /power ?banks?|power station|lithium|batter(y|ies)|mah\b|portable charger|e-?cig|vape/,
  ],
  [
    'charger',
    /charger|adapt[eo]r|\bplugs?\b|socket|extension|power suppl|cable|\busb\b|outlet|converter|\bcords?\b|surge/,
  ],
  ['heater', /heater|radiator|heating|heated|blanket|heat pad/],
  ['fan', /\bfans?\b|air condition|purifier|humidifier|dehumidifier|ventilat/],
  ['lamp', /lamp|\blights?\b|lantern|\bled\b|lighting|torch|flashlight|headlamp|chandelier/],
  ['hairdryer', /hair ?dr|dryer|curl|straighten|styler|shaver|massag/],
  ['blender', /blender|mixer|juicer|processor|chopper|coffee|espresso|grinder/],
  ['kettle', /kettle|steamer|\birons?\b|teapot|french press/],
  ['pot', /\bpots?\b|cooker|pan\b|fryer|cookware|bowl|crock|dutch oven|casserole/],
  ['mug', /\bmugs?\b|\bcups?\b|tumbler|flask|glass(es)?\b/],
  ['cot', /\bcrib|\bcots?\b|bassinet|playpen|playard|bedside|sleeper|cradle|bed rail|moses/],
  ['bed', /\bbeds?\b|mattress|bunk/],
  ['sofa', /sofa|couch|recliner|futon|loveseat/],
  ['chair', /chair|stool|\bseats?\b|bench|walker|booster|bouncer|rocker/],
  [
    'dresser',
    /dresser|chest|drawer|cabinet|bookcase|wardrobe|shelf|shelving|\bgate|\bdoor|blind|window/,
  ],
  ['table', /table|\bdesk/],
  ['ladder', /ladder|scaffold|step stool|tower/],
  ['mirror', /mirror|frame/],
  ['candle', /candle|incense|diffuser|wax|firepit|fire pit|fireplace/],
  [
    'stove',
    /stove|\branges?\b|oven|\bgrills?\b|barbecue|burner|cooktop|\bhob\b|boiler|water heater|furnace/,
  ],
  ['fridge', /refrigerat|freezer|fridge|dishwasher|washer|washing/],
  ['vacuum', /vacuum|cleaner|sweeper|\bmop/],
  ['mower', /mower|tractor|snow ?thrower|snow ?blower/],
  ['toycar', /utility vehicle|\batvs?\b|all-terrain|\brov\b|go-?kart/],
  ['generator', /generator|compressor|pressure washer|engine|inverter/],
  ['saw', /\bsaws?\b|blade|grinder|cutter/],
  [
    'drill',
    /drill|driver|cordless|trimmer|nailer|splitter|tiller|sander|\btools?\b|grease gun|heat gun|wrench/,
  ],
  ['tank', /scuba|diving|\bdive|regulator|cylinder|propane|extinguisher|rebreather|oxygen/],
  ['backpack', /avalanche|backpack|\bbags?\b|airbag|life ?jacket|vest|buoyancy/],
  [
    'carabiner',
    /climbing|carabiner|harness|belay|\brope|quickdraw|crampon|lanyard|cam\b|\bski|binding|via ferrata|sling/,
  ],
  ['swing', /swing|playset|slide|climber|playground|play ?set/],
  ['pump', /pump|valve|\bfaucet|shower|hose|pipe|pool|hot tub/],
  ['headset', /headphone|earbud|headset|earphone|walkie|transceiver|monitor/],
  ['speaker', /speaker|soundbar|audio|radio/],
  ['laptop', /laptop|computer|notebook|tablet|\btv\b|television|console|tower case|keyboard/],
  ['phone', /phone|watch|tracker|remote|camera|thermostat|alarm|detector/],
  ['shoe', /boots?\b|shoes?\b|sandal|slipper|sneaker|socks?\b/],
  ['necklace', /necklace|jewel|earring|bracelet|pendant|\brings?\b|charm/],
  [
    'shirt',
    /pajama|pyjama|nightgown|sleepwear|jacket|hood|shirt|dress\b|robe|costume|clothing|\bhats?\b|sleep ?suit|onesie|loungewear|trouser|sweat|glove|mask/,
  ],
  ['cream', /cream|lotion|lightening|\bskin|toothpaste|\bgel\b|serum|soap|ointment|sunscreen/],
  ['bottle', /bottle|perfume|shampoo|nail|lash|eau de|spray|beauty|health/],
  ['chemical', /chemical|cleaning|paint|glue|adhesive|drain|solvent|fuel|acid|\boil\b/],
  ['toycar', /\bcars?\b|truck|train|vehicle|drone|ride-?on|helicopter/],
  ['blocks', /block|wooden|puzzle|montessori|activity|sensory|cube|building|\btoys?\b|game|play/],
];
const BY_GROUP = {
  Toys: 'blocks',
  "Children's products": 'stroller',
  Cosmetics: 'cream',
  'Clothing and jewellery': 'shirt',
  'Protective gear': 'helmet',
  'Sports and outdoors': 'backpack',
  'Electrical and electronics': 'charger',
  Chemicals: 'chemical',
  'Tools and machinery': 'drill',
  'Home and furniture': 'dresser',
};

// The drawing shows the kind of product, worked out from its name. It is not a scan of the product itself.
export function kindOf(name, group) {
  const all = name.toLowerCase();
  // "Bicycle locks with LED light" is a lock, so what comes after "with" only counts when nothing before it does.
  const head = all.split(/ (?:with|used in|for|due to|including|compatible|by) /)[0];
  return find(head, group) ?? find(all, group) ?? BY_GROUP[group] ?? 'parcel';
}

function find(text, group) {
  if (group === 'Toys' && /\bcars?\b|truck|train/.test(text)) return 'toycar';
  let best = null;
  // The last matching word is usually the product: "bicycle helmet" is a helmet.
  for (const [kind, rule] of RULES) {
    const at = [...text.matchAll(new RegExp(rule, 'g'))].at(-1);
    if (at && (!best || at.index > best.index)) best = { kind, index: at.index };
  }
  return best?.kind;
}

// Bold drawings are for sprites a few pixels wide, where thin wires would vanish.
export function paint(ctx, kind, size, { bold = false, mono } = {}) {
  ctx.save();
  ctx.scale(size / 200, size / 200);
  ctx.globalCompositeOperation = 'multiply';
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  for (const [material, d, wire] of DRAWINGS[kind]) {
    const path = new Path2D(d);
    ctx.strokeStyle = ctx.fillStyle = mono ?? MATERIAL[material];
    if (wire) {
      ctx.globalAlpha = bold ? 0.8 : 0.72;
      ctx.lineWidth = bold ? Math.max(wire, 5) * 1.5 : wire;
      ctx.stroke(path);
      continue;
    }
    ctx.globalAlpha = bold ? 0.5 : material === 'k' ? 0.5 : 0.24;
    ctx.fill(path);
    ctx.globalAlpha = 0.14;
    ctx.lineWidth = 7;
    ctx.stroke(path);
    ctx.globalAlpha = bold ? 0.9 : 0.75;
    ctx.lineWidth = bold ? 5 : 1.5;
    ctx.stroke(path);
  }
  ctx.restore();
}
