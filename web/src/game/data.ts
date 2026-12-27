/** Everything in the house that is a plain fact: rooms, things to buy, things that go wrong, bills. */

export type RoomId = "kitchen" | "living" | "bedroom" | "bathroom" | "attic" | "garden";
export type StyleId = "old" | "cosy" | "modern" | "bright";
export type MiniKind = "turn" | "wires" | "timing" | "pipes" | "place" | "catch" | "rub" | "fire" | "parts";
export type Skin =
  | "tap" | "burst" | "plunger" | "hammer" | "roof" | "glass" | "fence" | "mouse" | "wasp"
  | "mess" | "mould" | "crack" | "lawn" | "gutter" | "paint" | "strip" | "wires" | "boiler" | "fire" | "parts";

export interface RoomInfo {
  id: RoomId;
  name: string;
  the: string;
  slots: { id: string; name: string; price: number }[];
  reno: { name: string; price: number; after: string };
}

export const ROOMS: RoomInfo[] = [
  {
    id: "kitchen", name: "Kitchen", the: "the kitchen",
    slots: [
      { id: "units", name: "Units", price: 130 },
      { id: "cooker", name: "Cooker", price: 95 },
      { id: "fridge", name: "Fridge", price: 90 },
      { id: "table", name: "Table", price: 60 },
      { id: "light", name: "Light", price: 35 },
    ],
    reno: { name: "Renovate the kitchen", price: 320, after: "New plaster, new floorboards and a kitchen that breaks half as often." },
  },
  {
    id: "living", name: "Living room", the: "the living room",
    slots: [
      { id: "sofa", name: "Sofa", price: 120 },
      { id: "tv", name: "TV", price: 110 },
      { id: "lamp", name: "Lamp", price: 35 },
      { id: "rug", name: "Rug", price: 40 },
      { id: "picture", name: "Picture", price: 25 },
    ],
    reno: { name: "Renovate the living room", price: 280, after: "Smooth walls, a solid floor and half as many breakdowns." },
  },
  {
    id: "bedroom", name: "Bedroom", the: "the bedroom",
    slots: [
      { id: "bed", name: "Bed", price: 120 },
      { id: "wardrobe", name: "Wardrobe", price: 90 },
      { id: "side", name: "Bedside", price: 35 },
      { id: "rug", name: "Rug", price: 40 },
      { id: "picture", name: "Picture", price: 25 },
    ],
    reno: { name: "Renovate the bedroom", price: 260, after: "No more cracks and draughts, and half as many breakdowns." },
  },
  {
    id: "bathroom", name: "Bathroom", the: "the bathroom",
    slots: [
      { id: "bath", name: "Bath", price: 130 },
      { id: "basin", name: "Basin", price: 60 },
      { id: "toilet", name: "Toilet", price: 55 },
      { id: "washer", name: "Washer", price: 90 },
    ],
    reno: { name: "Renovate the bathroom", price: 320, after: "Fresh walls, dry floor and half as many leaks." },
  },
  {
    id: "attic", name: "Attic", the: "the attic",
    slots: [
      { id: "desk", name: "Desk", price: 80 },
      { id: "shelves", name: "Shelves", price: 60 },
      { id: "seat", name: "Seat", price: 50 },
      { id: "scope", name: "Telescope", price: 70 },
    ],
    reno: { name: "Turn the attic into a room", price: 450, after: "A whole new room to decorate, up under the roof." },
  },
  {
    id: "garden", name: "Garden", the: "the garden",
    slots: [
      { id: "fence", name: "Fence", price: 60 },
      { id: "flowers", name: "Flowers", price: 45 },
      { id: "path", name: "Path", price: 50 },
      { id: "feature", name: "Feature", price: 120 },
    ],
    reno: { name: "Landscape the garden", price: 240, after: "Level turf, a real path and grass that grows more slowly." },
  },
];
export const ROOM = Object.fromEntries(ROOMS.map((r) => [r.id, r])) as Record<RoomId, RoomInfo>;

export const STYLES: { id: Exclude<StyleId, "old">; name: string; mult: number }[] = [
  { id: "cosy", name: "Cosy", mult: 1 },
  { id: "modern", name: "Modern", mult: 1.2 },
  { id: "bright", name: "Bright", mult: 1.1 },
];

export type Pattern = "plain" | "stripe" | "dots" | "leaf" | "brick" | "tile" | "star";
export const WALLS: { id: string; name: string; colour: string; second: string; pattern: Pattern; price: number }[] = [
  { id: "cream", name: "Cream", colour: "#f3e6cc", second: "#e6d3ad", pattern: "plain", price: 25 },
  { id: "sage", name: "Sage", colour: "#b9ceb0", second: "#a3bd99", pattern: "plain", price: 25 },
  { id: "sky", name: "Sky", colour: "#b5d6e8", second: "#9cc5dc", pattern: "plain", price: 25 },
  { id: "coral", name: "Coral", colour: "#f0a48c", second: "#e68c72", pattern: "plain", price: 25 },
  { id: "navy", name: "Navy", colour: "#3f5a7d", second: "#34496a", pattern: "plain", price: 30 },
  { id: "stripe", name: "Stripes", colour: "#f6dfa6", second: "#eccb7b", pattern: "stripe", price: 40 },
  { id: "dots", name: "Dots", colour: "#f4d3d8", second: "#e39aa8", pattern: "dots", price: 40 },
  { id: "leaf", name: "Leaves", colour: "#dfe8d2", second: "#7ea374", pattern: "leaf", price: 45 },
  { id: "tile", name: "Tiles", colour: "#e3f0f1", second: "#b9d6d9", pattern: "tile", price: 45 },
  { id: "brick", name: "Brick", colour: "#c9785a", second: "#e0a489", pattern: "brick", price: 50 },
  { id: "star", name: "Stars", colour: "#4b4a86", second: "#f7dc7a", pattern: "star", price: 50 },
];
export const FLOORS: { id: string; name: string; colour: string; second: string; pattern: "board" | "check" | "carpet"; price: number }[] = [
  { id: "oak", name: "Oak", colour: "#cf9d63", second: "#b98549", pattern: "board", price: 45 },
  { id: "dark", name: "Walnut", colour: "#7d5237", second: "#66412a", pattern: "board", price: 50 },
  { id: "pale", name: "Pale wood", colour: "#e5d2b3", second: "#d2ba95", pattern: "board", price: 50 },
  { id: "check", name: "Checks", colour: "#f2f2ec", second: "#4a5560", pattern: "check", price: 60 },
  { id: "terra", name: "Terracotta", colour: "#d98a5f", second: "#c47549", pattern: "check", price: 60 },
  { id: "carpet", name: "Carpet", colour: "#8fa3b8", second: "#7f94aa", pattern: "carpet", price: 40 },
];
export const OLD_WALL = { id: "old", name: "Old", colour: "#cfc3a4", second: "#b8aa88", pattern: "stripe" as Pattern, price: 0 };
export const OLD_FLOOR = { id: "old", name: "Old", colour: "#a18866", second: "#87704f", pattern: "board" as const, price: 0 };
export const wallOf = (id: string) => WALLS.find((w) => w.id === id) ?? OLD_WALL;
export const floorOf = (id: string) => FLOORS.find((f) => f.id === id) ?? OLD_FLOOR;

export type KindId =
  | "tap" | "burst" | "sink" | "toilet" | "roof" | "fuse" | "boiler" | "fridge" | "tv" | "washer"
  | "window" | "crack" | "mess" | "mould" | "fire" | "mouse" | "wasps" | "lawn" | "gutter" | "fence" | "shelf";

export interface Kind {
  name: string;
  why: string;
  mini: MiniKind;
  skin: Skin;
  rooms: RoomId[];
  parts: number;
  pro: number;
  who: string;
  /** Points of room condition lost each second it is left. */
  harm: number;
  /** Money added to the next bill each second. */
  water?: number;
  power?: number;
  heat?: number;
  urgent?: number;
  weight: number;
  from: number;
  /** Where it shows, in room units. */
  at: Partial<Record<RoomId, [number, number]>>;
}

export const KINDS: Record<KindId, Kind> = {
  tap: { name: "Dripping tap", why: "Every drip goes on your water bill.", mini: "turn", skin: "tap", rooms: ["kitchen", "bathroom"], parts: 4, pro: 45, who: "Plumber", harm: 0.05, water: 0.12, weight: 5, from: 0, at: { kitchen: [66, 120], bathroom: [180, 132] } },
  burst: { name: "Burst pipe", why: "Water is going everywhere. Be quick!", mini: "turn", skin: "burst", rooms: ["kitchen", "bathroom"], parts: 12, pro: 95, who: "Plumber", harm: 0.45, water: 0.5, urgent: 75, weight: 2, from: 3, at: { kitchen: [40, 176], bathroom: [70, 150] } },
  sink: { name: "Blocked sink", why: "The water won't go down and it's starting to smell.", mini: "timing", skin: "plunger", rooms: ["kitchen"], parts: 0, pro: 40, who: "Plumber", harm: 0.08, weight: 3, from: 1, at: { kitchen: [66, 120] } },
  toilet: { name: "Blocked toilet", why: "Nobody can use it until it's clear.", mini: "timing", skin: "plunger", rooms: ["bathroom"], parts: 0, pro: 40, who: "Plumber", harm: 0.1, weight: 3, from: 1, at: { bathroom: [234, 160] } },
  roof: { name: "Leaking roof", why: "Rain is coming in where the tiles have gone.", mini: "place", skin: "roof", rooms: ["bedroom", "attic"], parts: 14, pro: 110, who: "Roofer", harm: 0.22, heat: 0.06, weight: 2, from: 2, at: { bedroom: [160, 26], attic: [96, 62] } },
  fuse: { name: "Lights won't work", why: "A wire has come loose. The room stays dark until you fix it.", mini: "wires", skin: "wires", rooms: ["kitchen", "living", "bedroom", "bathroom"], parts: 5, pro: 60, who: "Electrician", harm: 0.03, weight: 3, from: 1, at: { kitchen: [172, 40], living: [160, 30], bedroom: [160, 30], bathroom: [160, 30] } },
  boiler: { name: "Heating's broken", why: "The house is getting cold and the boiler is wasting gas.", mini: "pipes", skin: "boiler", rooms: ["kitchen"], parts: 15, pro: 120, who: "Heating engineer", harm: 0.05, heat: 0.2, weight: 2, from: 3, at: { kitchen: [226, 66] } },
  fridge: { name: "Fridge won't cool", why: "It runs all the time, so it eats electricity.", mini: "parts", skin: "parts", rooms: ["kitchen"], parts: 12, pro: 85, who: "Repair shop", harm: 0.05, power: 0.15, weight: 2, from: 2, at: { kitchen: [286, 130] } },
  tv: { name: "TV is broken", why: "Just a fuzzy screen, all day long.", mini: "parts", skin: "parts", rooms: ["living"], parts: 12, pro: 80, who: "Repair shop", harm: 0.02, power: 0.05, weight: 2, from: 1, at: { living: [256, 132] } },
  washer: { name: "Washing machine stuck", why: "Your clothes are locked in and it's leaking.", mini: "parts", skin: "parts", rooms: ["bathroom"], parts: 12, pro: 85, who: "Repair shop", harm: 0.08, water: 0.1, weight: 2, from: 2, at: { bathroom: [287, 172] } },
  window: { name: "Broken window", why: "The heat goes straight out through the hole.", mini: "place", skin: "glass", rooms: ["living", "bedroom"], parts: 16, pro: 85, who: "Glazier", harm: 0.1, heat: 0.18, weight: 1, from: 2, at: { living: [56, 74], bedroom: [213, 74] } },
  crack: { name: "Crack in the wall", why: "It gets longer if you leave it.", mini: "rub", skin: "crack", rooms: ["living", "bedroom", "bathroom"], parts: 6, pro: 50, who: "Plasterer", harm: 0.07, weight: 2, from: 1, at: { living: [196, 90], bedroom: [130, 96], bathroom: [120, 70] } },
  mess: { name: "Needs a clean", why: "Sticky, muddy and getting worse.", mini: "rub", skin: "mess", rooms: ["kitchen", "living", "bedroom", "bathroom"], parts: 0, pro: 30, who: "Cleaner", harm: 0.1, weight: 5, from: 0, at: { kitchen: [172, 212], living: [186, 212], bedroom: [206, 212], bathroom: [160, 214] } },
  mould: { name: "Mould", why: "Damp corners grow it. Scrub it off.", mini: "rub", skin: "mould", rooms: ["bathroom", "bedroom"], parts: 3, pro: 40, who: "Cleaner", harm: 0.12, weight: 2, from: 3, at: { bathroom: [30, 40], bedroom: [290, 40] } },
  fire: { name: "Kitchen fire", why: "Put it out before it spreads!", mini: "fire", skin: "fire", rooms: ["kitchen"], parts: 0, pro: 150, who: "Fire brigade", harm: 0.8, urgent: 45, weight: 1, from: 4, at: { kitchen: [164, 122] } },
  mouse: { name: "There's a mouse", why: "It's after your biscuits. Catch it and let it go outside.", mini: "catch", skin: "mouse", rooms: ["kitchen", "living", "attic"], parts: 3, pro: 55, who: "Pest control", harm: 0.06, weight: 2, from: 2, at: { kitchen: [248, 206], living: [180, 206], attic: [180, 206] } },
  wasps: { name: "Wasps", why: "They've found your garden. Shoo them away.", mini: "catch", skin: "wasp", rooms: ["garden"], parts: 4, pro: 55, who: "Pest control", harm: 0.06, weight: 2, from: 2, at: { garden: [560, 70] } },
  lawn: { name: "Long grass", why: "It's up to your knees.", mini: "rub", skin: "lawn", rooms: ["garden"], parts: 0, pro: 35, who: "Gardener", harm: 0.08, weight: 4, from: 0, at: { garden: [170, 90] } },
  gutter: { name: "Blocked gutter", why: "Leaves are stopping the rain from draining, and that starts roof leaks.", mini: "rub", skin: "gutter", rooms: ["garden"], parts: 0, pro: 45, who: "Handyman", harm: 0.08, weight: 2, from: 2, at: { garden: [40, 40] } },
  fence: { name: "Fence is down", why: "The wind has pulled some boards off.", mini: "place", skin: "fence", rooms: ["garden"], parts: 8, pro: 50, who: "Handyman", harm: 0.06, weight: 2, from: 1, at: { garden: [470, 130] } },
  shelf: { name: "Loose floorboard", why: "Someone is going to trip on it.", mini: "timing", skin: "hammer", rooms: ["living", "bedroom", "attic"], parts: 2, pro: 40, who: "Handyman", harm: 0.05, weight: 3, from: 0, at: { living: [110, 214], bedroom: [90, 216], attic: [120, 214] } },
};
export const KIND_IDS = Object.keys(KINDS) as KindId[];

export type BillId = "power" | "water" | "heat" | "net" | "rates" | "cover";
export const BILLS: Record<BillId, { name: string; from: string; base: number; cut: string }> = {
  power: { name: "Electricity", from: "Bright Spark Power", base: 24, cut: "Your electricity has been cut off." },
  water: { name: "Water", from: "Clear Water Co", base: 18, cut: "Your water has been turned off." },
  net: { name: "Internet", from: "Speedy Net", base: 20, cut: "Your internet has been cut off." },
  heat: { name: "Gas", from: "Warm Home Gas", base: 20, cut: "Your gas has been cut off." },
  rates: { name: "Council rates", from: "Town Council", base: 30, cut: "The council has sent a second warning." },
  cover: { name: "Home insurance", from: "Safe Roof Insurance", base: 22, cut: "Your insurance has run out." },
};
export const BILL_ORDER: BillId[] = ["water", "power", "net", "heat", "rates", "cover"];

export type UpId = "pipes" | "wiring" | "roof" | "glass" | "insul" | "solar" | "boiler" | "alarm";
export const UPS: Record<UpId, { name: string; text: string; price: number; stops: KindId[] }> = {
  alarm: { name: "Smoke alarm", text: "You get twice as long to stop a fire.", price: 60, stops: [] },
  pipes: { name: "New pipes", text: "Far fewer leaks, bursts and blockages.", price: 260, stops: ["tap", "burst", "sink", "toilet"] },
  wiring: { name: "New wiring", text: "Lights and machines fail far less.", price: 240, stops: ["fuse", "fridge", "tv", "washer"] },
  roof: { name: "New roof", text: "Almost no roof leaks or blocked gutters.", price: 340, stops: ["roof", "gutter", "mould"] },
  glass: { name: "Double glazing", text: "Tougher windows, and a quarter off gas bills.", price: 300, stops: ["window"] },
  insul: { name: "Insulation", text: "A third off your gas bills.", price: 220, stops: [] },
  boiler: { name: "Heat pump", text: "Never breaks down, and gas bills halve.", price: 420, stops: ["boiler"] },
  solar: { name: "Solar panels", text: "Your electricity bills drop by 70%.", price: 480, stops: [] },
};
export const UP_IDS = Object.keys(UPS) as UpId[];

export type ToolId = "spanner" | "brush" | "tester" | "gloves" | "hammer" | "hose";
export const TOOLS: Record<ToolId, { name: string; text: string; price: number; minis: MiniKind[] }> = {
  brush: { name: "Wide brush", text: "Clean, paint and mow with fewer strokes.", price: 60, minis: ["rub"] },
  spanner: { name: "Ratchet spanner", text: "Tightens in about half the turns.", price: 70, minis: ["turn"] },
  hammer: { name: "Steady hands", text: "A wider green zone for plunging and hammering.", price: 60, minis: ["timing"] },
  tester: { name: "Circuit tester", text: "Shows where wires go and which part has failed.", price: 80, minis: ["wires", "parts", "pipes"] },
  gloves: { name: "Work gloves", text: "Pieces snap in from further away, and pests are easier to catch.", price: 70, minis: ["place", "catch"] },
  hose: { name: "Big extinguisher", text: "Puts flames out twice as fast.", price: 50, minis: ["fire"] },
};
export const TOOL_IDS = Object.keys(TOOLS) as ToolId[];

export const NEIGHBOURS = ["Mrs Patel", "Tom", "The Nguyens", "Mr Brown", "Aisha", "Nonna Rosa", "The Clarks", "Mei", "Old Jack", "Sofia"];

export type Season = "spring" | "summer" | "autumn" | "winter";
export const SEASONS: { id: Season; name: string }[] = [
  { id: "spring", name: "Spring" }, { id: "summer", name: "Summer" }, { id: "autumn", name: "Autumn" }, { id: "winter", name: "Winter" },
];
export type Sky = "sun" | "cloud" | "rain" | "storm" | "snow";

export const HOUSES = [
  { name: "The old brick house", wall: "#c98a63", trim: "#fff4e0", roof: "#a4553f", door: "#3f7d6b" },
  { name: "The seaside house", wall: "#a9cbd6", trim: "#ffffff", roof: "#4f6b86", door: "#e2705a" },
  { name: "The stone cottage", wall: "#bdb4a3", trim: "#f6f1e4", roof: "#6b6258", door: "#8a4a5e" },
  { name: "The yellow villa", wall: "#eccb7f", trim: "#fffaf0", roof: "#8c5a3c", door: "#3d6ea5" },
];
