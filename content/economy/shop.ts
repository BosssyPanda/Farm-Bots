/*
 * The shop's goods (universe brief v2 sections 5.2 and 5.3; the ids are fixed with the model builder: orders/shop-ids.md).
 * Coins buy style only. 16 skins ("Whole outfit"), 18 decorations (many copies allowed, no refunds, no selling).
 * `island` is the island that sells the item: it can be bought once that island is open (the shop shows a silhouette and
 * "Opens with <island>" until then). Footprints are in 0.5 m blocks, width x depth. The words in `name` and `look` are the
 * plan's; the screen's own sentences live in components/screens/shop/copy.ts.
 */

export type ShopIsland =
  | "home-farm"
  | "market-town"
  | "clockwork-workshop"
  | "harbor-warehouse"
  | "archive-tower"
  | "signal-lighthouse"
  | "windmill-works"
  | "hedge-maze"
  | "observatory";

export interface Skin {
  readonly id: string;
  readonly name: string;
  readonly look: string;
  /** The main body-wear colour. */
  readonly hex: string;
  readonly price: number;
  readonly island: ShopIsland;
}

export interface Decoration {
  readonly id: string;
  readonly name: string;
  readonly look: string;
  /** Width and depth in 0.5 m blocks. */
  readonly footprint: { readonly w: number; readonly d: number };
  readonly price: number;
  readonly island: ShopIsland;
}

export const SKINS: readonly Skin[] = [
  { id: "foreman-classic", name: "Foreman Classic", look: "Hard hat, work vest, clipboard", hex: "#E0653C", price: 0, island: "home-farm" },
  { id: "straw-hat", name: "Straw Hat", look: "Woven straw hat, red neckerchief", hex: "#D8A84E", price: 150, island: "home-farm" },
  { id: "overalls", name: "Overalls", look: "Denim overalls, yellow boots", hex: "#3A5F8A", price: 250, island: "home-farm" },
  { id: "rain-slicker", name: "Rain Slicker", look: "Yellow raincoat, hood with ear holes", hex: "#F2C230", price: 300, island: "home-farm" },
  { id: "harvest-cloak", name: "Harvest Cloak", look: "Long orange cloak, wheat pin", hex: "#C9742B", price: 450, island: "home-farm" },
  { id: "mechanic", name: "Mechanic", look: "Blue coveralls, goggles on the forehead", hex: "#2E6BA8", price: 500, island: "clockwork-workshop" },
  { id: "dock-captain", name: "Dock Captain", look: "Navy peacoat, captain's cap", hex: "#1F3556", price: 600, island: "harbor-warehouse" },
  { id: "lighthouse-keeper", name: "Lighthouse Keeper", look: "Wool jumper, brass lantern", hex: "#8C6A4A", price: 700, island: "signal-lighthouse" },
  { id: "miller", name: "Miller", look: "Flour-white apron, paper hat", hex: "#EFE6D2", price: 800, island: "windmill-works" },
  { id: "scholar", name: "Scholar", look: "Graduation cap, ink pen behind the ear", hex: "#2B2B3A", price: 900, island: "home-farm" },
  { id: "hedge-gardener", name: "Hedge Gardener", look: "Leaf crown, green gloves", hex: "#4C8C3A", price: 1000, island: "hedge-maze" },
  { id: "archivist", name: "Archivist", look: "Round glasses, scroll under the arm", hex: "#7A4B8C", price: 1200, island: "archive-tower" },
  { id: "star-gazer", name: "Star Gazer", look: "Deep blue cape with star pins", hex: "#243A6B", price: 1400, island: "observatory" },
  { id: "sky-pirate", name: "Sky Pirate", look: "Tricorn hat, eyepatch, brass drone-pack", hex: "#6B1F2A", price: 2000, island: "market-town" },
  { id: "cloud-surfer", name: "Cloud Surfer", look: "Goggles and a white scarf that streams in wind", hex: "#BFD9F2", price: 1800, island: "market-town" },
  { id: "golden-foreman", name: "Golden Foreman", look: "Gold hard hat and vest, polished sheen", hex: "#E8B923", price: 2400, island: "home-farm" },
];

export const DECORATIONS: readonly Decoration[] = [
  { id: "fence-section", name: "Fence Section", look: "Three white-washed rails", footprint: { w: 4, d: 1 }, price: 40, island: "home-farm" },
  { id: "flower-pot-row", name: "Flower Pot Row", look: "Five clay pots, red and yellow blooms", footprint: { w: 4, d: 1 }, price: 60, island: "home-farm" },
  { id: "bunting-flags", name: "Bunting Flags", look: "Triangle flags on a string", footprint: { w: 6, d: 1 }, price: 110, island: "home-farm" },
  { id: "hay-bale-stack", name: "Hay Bale Stack", look: "Three golden cubes stacked", footprint: { w: 2, d: 2 }, price: 90, island: "home-farm" },
  { id: "picnic-blanket", name: "Picnic Blanket", look: "Red-white check cloth with a basket", footprint: { w: 3, d: 3 }, price: 140, island: "home-farm" },
  { id: "bird-bath", name: "Bird Bath", look: "Stone bowl with a block bird", footprint: { w: 2, d: 2 }, price: 150, island: "home-farm" },
  { id: "scarecrow", name: "Scarecrow", look: "Straw figure with a bucket hat", footprint: { w: 2, d: 2 }, price: 120, island: "home-farm" },
  { id: "lantern-post", name: "Lantern Post", look: "Wooden post, warm glowing cube lamp", footprint: { w: 1, d: 1 }, price: 180, island: "home-farm" },
  { id: "wind-chime", name: "Wind Chime", look: "Hanging bars that ring in wind", footprint: { w: 1, d: 1 }, price: 200, island: "home-farm" },
  { id: "rope-swing", name: "Rope Swing", look: "Tree-branch swing with a plank seat", footprint: { w: 3, d: 3 }, price: 220, island: "home-farm" },
  { id: "beehive-box", name: "Beehive Box", look: "Striped box with block bees circling", footprint: { w: 2, d: 2 }, price: 260, island: "market-town" },
  { id: "panda-gnome", name: "Panda Gnome", look: "A panda-shaped garden gnome", footprint: { w: 1, d: 1 }, price: 250, island: "market-town" },
  { id: "weather-vane", name: "Weather Vane", look: "Iron rooster that turns with the wind", footprint: { w: 1, d: 1 }, price: 300, island: "market-town" },
  { id: "stone-well", name: "Stone Well", look: "Round well with a bucket on a rope", footprint: { w: 3, d: 3 }, price: 350, island: "harbor-warehouse" },
  { id: "mini-windmill", name: "Mini Windmill", look: "Waist-high windmill with spinning sails", footprint: { w: 3, d: 3 }, price: 400, island: "windmill-works" },
  { id: "duck-pond", name: "Duck Pond", look: "Pond with three block ducks", footprint: { w: 5, d: 4 }, price: 500, island: "harbor-warehouse" },
  { id: "telescope-stand", name: "Telescope Stand", look: "Brass telescope on a tripod", footprint: { w: 2, d: 2 }, price: 600, island: "observatory" },
  { id: "garden-fountain", name: "Garden Fountain", look: "Three-tier fountain with falling water", footprint: { w: 4, d: 4 }, price: 900, island: "clockwork-workshop" },
];

/** One-of-a-kind set rewards: never sold, placeable once (plan 5.9). Names of the last three are drafts. */
export const GIFTS: readonly { readonly id: string; readonly name: string; readonly footprint: { readonly w: number; readonly d: number } }[] = [
  { id: "golden-scarecrow", name: "Golden Scarecrow", footprint: { w: 2, d: 2 } },
  { id: "brass-windsock", name: "Brass Windsock", footprint: { w: 1, d: 1 } },
  { id: "wardrobe-mirror", name: "Wardrobe Mirror", footprint: { w: 2, d: 1 } },
  { id: "stone-path", name: "Stone Path", footprint: { w: 4, d: 1 } },
  { id: "archipelago-flag", name: "Archipelago Flag", footprint: { w: 1, d: 1 } },
];

export function skinById(id: string): Skin | undefined {
  return SKINS.find((skin) => skin.id === id);
}

export function decorationById(id: string): Decoration | undefined {
  return DECORATIONS.find((item) => item.id === id);
}

/** What can stand on the farm: a decoration that is sold, or a gift. Its name and the room it takes. */
export function thingById(id: string): { readonly id: string; readonly name: string; readonly footprint: { readonly w: number; readonly d: number } } | undefined {
  return decorationById(id) ?? GIFTS.find((gift) => gift.id === id);
}
