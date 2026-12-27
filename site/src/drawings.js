import { DRAWINGS } from './productDrawings';
import { MATERIAL } from './drawingParts';
export { MATERIAL } from './drawingParts';
export { DRAWINGS } from './productDrawings';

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
