/*
 * The pages of the farm's "How it works" tab (the owner's pick, 2026-12-23): 2 first pages, then 1 page for each of the 10
 * crops and 9 machines, in the order the lessons open them. Pure data: no React, no I/O. The rules are the owner's approved words
 * (farm-rules-approved.html) with "steps" where that page says "ticks", as on the results paper. Every program is full code that
 * runs as it stands on the player's own farm, at most 14 lines in all, and uses only Java the opening lesson or an earlier one
 * taught; tests/engine/farm-guide.test.mjs runs each one on the real engine, 3 runs in a row, on a field where the thing is open.
 */

/** One new word of the program and its plain line, in the style of the "New code" cards (lib/ui/cards). */
export interface GuideWord {
  readonly word: string;
  readonly say: string;
}

/** One file of a program (the Tractor needs 2). */
export interface GuideFile {
  readonly name: string;
  readonly lines: ReadonlyArray<string>;
}

export interface GuideProgram {
  /** "strategy-body": the lines are the body of run(); "none": complete files (the Packing Press and the Tractor Bench). */
  readonly wrapper: "strategy-body" | "none";
  readonly files: ReadonlyArray<GuideFile>;
}

export interface GuideOpens {
  /** The challenge whose first pass opens it, by its title. */
  readonly challenge: string;
  /** The island's name when the challenge is not on Home Farm; null on Home Farm. */
  readonly island: string | null;
}

export interface GuidePage {
  /** "your-field", "soil-and-water", or the unlock id: "crop:corn", "machine:row-cart". Wheat is "crop:wheat" (always open). */
  readonly id: string;
  readonly kind: "intro" | "crop" | "machine";
  /** "Corn", "Row Cart". */
  readonly name: string;
  /** The save's unlock id that makes the page's button open (null: always open: the 2 first pages and wheat). */
  readonly unlockId: string | null;
  readonly opens: GuideOpens | null;
  /** The rule in 1 line. */
  readonly rule: string;
  /** Further plain lines under the rule (the first pages carry their whole text here); empty on most pages. */
  readonly more: ReadonlyArray<string>;
  /** Coins one crop pays; null on pages that are not a crop. */
  readonly payCoins: number | null;
  /** Steps a crop needs on wet soil; null on pages that are not a crop. */
  readonly growSteps: number | null;
  /** The line under the name: "Pays 4 coins · grows in 6 steps", or what the machine pays. */
  readonly paysLine: string;
  /** A sentence to show when the program needs something first (shelf: ripe melons), or null. */
  readonly before: string | null;
  /** null on the first pages. */
  readonly program: GuideProgram | null;
  /** 1 plain line for every new word in the program. */
  readonly words: ReadonlyArray<GuideWord>;
  /** The unlock ids the program uses, itself included: the test opens exactly these. */
  readonly requires: ReadonlyArray<string>;
}

const body = (lines: ReadonlyArray<string>): GuideProgram => ({ wrapper: "strategy-body", files: [{ name: "Strategy.java", lines }] });

const rests = (count: number): ReadonlyArray<string> => Array.from({ length: count }, () => "drone.rest();");

const WORDS = {
  plant: (crop: string) => ({ word: `drone.plant(Crop.${crop})`, say: "Plants a crop on the tile Bossy stands on." }),
  harvest: { word: "drone.harvest()", say: "Picks the crop under Bossy if it is ripe." },
  move: { word: "drone.moveEast()", say: "Bossy walks 1 tile east. moveWest goes back." },
  rest: { word: "drone.rest()", say: "Bossy waits 1 step. Crops keep growing." },
  loop: { word: "for (int i = 0; i < 20; i++)", say: "Repeats the lines inside { } 20 times." },
  ifLast: { word: "if (x < 5)", say: "Only runs the line inside when x is below 5." },
} as const;

const loopPlant = (crop: string, count: number, rest: number): ReadonlyArray<string> => [
  `for (int x = 0; x < ${count}; x++) {`,
  `    drone.plant(Crop.${crop});`,
  `    if (x < ${count - 1}) { drone.moveEast(); }`,
  "}",
  `for (int i = 0; i < ${rest}; i++) {`,
  "    drone.rest();",
  "}",
  `for (int x = 0; x < ${count}; x++) {`,
  "    drone.harvest();",
  `    if (x < ${count - 1}) { drone.moveWest(); }`,
  "}",
];

export const FARM_GUIDE: ReadonlyArray<GuidePage> = [
  {
    id: "your-field",
    kind: "intro",
    name: "Your field",
    unlockId: null,
    opens: null,
    rule: "Crops grow only while Bossy works.",
    more: [
      "You write 1 program and press Run. The field stays between runs, and nothing is lost while you are away.",
      "A move takes 1 step. Planting takes 2 steps and harvesting takes 2 steps.",
      "drone.rest() waits 1 step, so a crop can grow while Bossy waits.",
      "Using something you have not opened stops the run with 1 line that names the challenge that opens it.",
    ],
    payCoins: null,
    growSteps: null,
    paysLine: "Coins come from the crops you harvest",
    before: null,
    program: null,
    words: [{ word: "drone.rest()", say: "Bossy waits 1 step and does nothing else." }],
    requires: [],
  },
  {
    id: "soil-and-water",
    kind: "intro",
    name: "Soil and water",
    unlockId: null,
    opens: null,
    rule: "Water makes crops grow faster.",
    more: [
      "Soil holds 0 to 100 water. Watering adds 40 to a tile, never above 100, and takes 1 step.",
      "A tile that already holds 70 or more wastes the water.",
      "Every 10 steps, every tile loses 1 water.",
      "A crop grows at full speed on soil with 10 or more water, and at half speed on drier soil.",
    ],
    payCoins: null,
    growSteps: null,
    paysLine: "Watered crops are ripe sooner",
    before: null,
    program: null,
    words: [{ word: "drone.water()", say: "Adds 40 water to the tile under Bossy." }],
    requires: [],
  },
  {
    id: "crop:wheat",
    kind: "crop",
    name: "Wheat",
    unlockId: null,
    opens: null,
    rule: "Wheat is plain: plant it, wait, harvest it.",
    more: [],
    payCoins: 2,
    growSteps: 4,
    paysLine: "Pays 2 coins · grows in 4 steps",
    before: null,
    program: body([
      "drone.plant(Crop.WHEAT);",
      "drone.moveEast();",
      "drone.plant(Crop.WHEAT);",
      ...rests(6),
      "drone.harvest();",
      "drone.moveWest();",
      "drone.harvest();",
    ]),
    words: [WORDS.plant("WHEAT"), WORDS.move, WORDS.rest, WORDS.harvest],
    requires: [],
  },
  {
    id: "machine:seed-hopper",
    kind: "machine",
    name: "Seed Hopper",
    unlockId: "machine:seed-hopper",
    opens: { challenge: "Store the Reading", island: null },
    rule: "Loading takes 2 steps, then every pour plants in 1 step, not 2.",
    more: [],
    payCoins: null,
    growSteps: null,
    paysLine: "Plants faster than plant()",
    before: null,
    program: body([
      "SeedHopper hopper = farm.hopper();",
      "hopper.load(Crop.WHEAT);",
      "hopper.pour();",
      ...rests(6),
      "drone.harvest();",
    ]),
    words: [
      { word: "SeedHopper hopper", say: "A name for your hopper, like a variable that keeps a value." },
      { word: "hopper.load(Crop.WHEAT)", say: "Fills the hopper with wheat seeds." },
      { word: "hopper.pour()", say: "Plants the loaded crop on the tile under Bossy." },
      WORDS.rest,
      WORDS.harvest,
    ],
    requires: ["machine:seed-hopper"],
  },
  {
    id: "crop:corn",
    kind: "crop",
    name: "Corn",
    unlockId: "crop:corn",
    opens: { challenge: "Valve Check", island: null },
    rule: "Corn on a tile where x plus y is an even number pays double.",
    more: [],
    payCoins: 4,
    growSteps: 6,
    paysLine: "Pays 4 coins · grows in 6 steps",
    before: null,
    program: body(["drone.plant(Crop.CORN);", ...rests(10), "drone.harvest();"]),
    words: [WORDS.plant("CORN"), WORDS.rest, WORDS.harvest],
    requires: ["crop:corn"],
  },
  {
    id: "crop:carrot",
    kind: "crop",
    name: "Carrot",
    unlockId: "crop:carrot",
    opens: { challenge: "Classify the Moisture", island: null },
    rule: "A carrot grows at half speed when its soil holds more than 30.",
    more: [],
    payCoins: 3,
    growSteps: 5,
    paysLine: "Pays 3 coins · grows in 5 steps",
    before: null,
    program: body(["drone.plant(Crop.CARROT);", ...rests(8), "drone.harvest();"]),
    words: [WORDS.plant("CARROT"), WORDS.rest, WORDS.harvest],
    requires: ["crop:carrot"],
  },
  {
    id: "machine:sprinkler-post",
    kind: "machine",
    name: "Sprinkler Post",
    unlockId: "machine:sprinkler-post",
    opens: { challenge: "The Field Grader", island: null },
    rule: "Each pulse waters a 3 by 3 block for 2 steps, 5 pulses a run.",
    more: [],
    payCoins: null,
    growSteps: null,
    paysLine: "Watered crops are ripe sooner",
    before: null,
    program: body([
      "SprinklerPost post = farm.post();",
      "post.pulse();",
      "drone.plant(Crop.WHEAT);",
      "drone.moveEast();",
      "drone.plant(Crop.WHEAT);",
      ...rests(2),
      "drone.harvest();",
      "drone.moveWest();",
      "drone.harvest();",
    ]),
    words: [
      { word: "SprinklerPost post", say: "A name for your sprinkler post." },
      { word: "post.pulse()", say: "Waters the tile under Bossy and the 8 tiles around it." },
      WORDS.plant("WHEAT"),
      WORDS.move,
      WORDS.rest,
      WORDS.harvest,
    ],
    requires: ["machine:sprinkler-post"],
  },
  {
    id: "crop:pumpkin",
    kind: "crop",
    name: "Pumpkin",
    unlockId: "crop:pumpkin",
    opens: { challenge: "The Long Rows", island: null },
    rule: "A pumpkin earns 20 extra when every tile of its row is a ripe pumpkin.",
    more: [],
    payCoins: 8,
    growSteps: 10,
    paysLine: "Pays 8 coins · grows in 10 steps",
    before: null,
    program: body(loopPlant("PUMPKIN", 8, 20)),
    words: [
      { word: "for (int x = 0; x < 8; x++)", say: "Repeats the lines inside { } with x = 0, 1, 2 ... 7." },
      { word: "if (x < 7)", say: "Only walks on while x is below 7, so Bossy stays on the field." },
      WORDS.rest,
    ],
    requires: ["crop:pumpkin"],
  },
  {
    id: "machine:row-cart",
    kind: "machine",
    name: "Row Cart",
    unlockId: "machine:row-cart",
    opens: { challenge: "Harvest til Done", island: null },
    rule: "Each advance picks up the ripe crop here for free and moves 1 east.",
    more: [],
    payCoins: null,
    growSteps: null,
    paysLine: "Harvests a row in 1 step a tile",
    before: null,
    program: body([
      "RowCart cart = farm.cart();",
      "for (int x = 0; x < 6; x++) {",
      "    drone.plant(Crop.WHEAT);",
      "    if (x < 5) { drone.moveEast(); }",
      "}",
      "for (int x = 0; x < 5; x++) {",
      "    drone.moveWest();",
      "}",
      "while (!cart.atEnd()) {",
      "    cart.advance();",
      "}",
    ]),
    words: [
      { word: "RowCart cart", say: "A name for your row cart." },
      { word: "cart.advance()", say: "Picks up the ripe crop here and moves 1 tile east." },
      { word: "while (!cart.atEnd())", say: "Repeats the lines inside { } until the cart has done the last tile." },
    ],
    requires: ["machine:row-cart"],
  },
  {
    id: "crop:sunflower",
    kind: "crop",
    name: "Sunflower",
    unlockId: "crop:sunflower",
    opens: { challenge: "Write a Helper", island: null },
    rule: "A strip of ripe sunflowers exactly as long as this season earns 10 extra.",
    more: ["The season's strip is 2, then 3, 4, 5, then 2 again. It changes every 600 steps."],
    payCoins: 6,
    growSteps: 8,
    paysLine: "Pays 6 coins · grows in 8 steps",
    before: null,
    program: body([
      "int length = farm.seasonLength();",
      "for (int x = 0; x < length; x++) {",
      "    drone.plant(Crop.SUNFLOWER);",
      "    if (x < length - 1) { drone.moveEast(); }",
      "}",
      "for (int i = 0; i < 20; i++) {",
      "    drone.rest();",
      "}",
      "for (int x = 0; x < length; x++) {",
      "    drone.harvest();",
      "    if (x < length - 1) { drone.moveWest(); }",
      "}",
    ]),
    words: [
      { word: "farm.seasonLength()", say: "Reads this season's strip length: 2, 3, 4 or 5." },
      { word: "int length", say: "Keeps that number so the loops can use it." },
      WORDS.rest,
    ],
    requires: ["crop:sunflower"],
  },
  {
    id: "machine:packing-press",
    kind: "machine",
    name: "Packing Press",
    unlockId: "machine:packing-press",
    opens: { challenge: "Write a Helper", island: null },
    rule: "You write packs(int crops); every right answer pays 5 coins per pack of 6.",
    more: ["A wrong packs answer pays nothing and keeps your crops for next time."],
    payCoins: null,
    growSteps: null,
    paysLine: "Pays 5 coins for each full pack of 6",
    before: null,
    program: {
      wrapper: "none",
      files: [
        {
          name: "Strategy.java",
          lines: [
            "public class Strategy {",
            "    public int packs(int crops) { return crops / 6; }",
            "    public void run(Drone drone, Farm farm) {",
            "        for (int x = 0; x < 6; x++) { drone.plant(Crop.WHEAT); if (x < 5) { drone.moveEast(); } }",
            "        for (int i = 0; i < 12; i++) { drone.rest(); }",
            "        for (int x = 0; x < 6; x++) { drone.harvest(); if (x < 5) { drone.moveWest(); } }",
            "        farm.press().pack();",
            "    }",
            "}",
          ],
        },
      ],
    },
    words: [
      { word: "int packs(int crops)", say: "Your method: gets a number of crops and gives back how many full packs of 6 they fill." },
      { word: "crops / 6", say: "Whole-number division: 20 / 6 is 3." },
      { word: "farm.press().pack()", say: "Asks your packs method and pays for each full pack." },
    ],
    requires: ["machine:packing-press"],
  },
  {
    id: "crop:berry",
    kind: "crop",
    name: "Berry bush",
    unlockId: "crop:berry",
    opens: { challenge: "Stock the Stall", island: "Market Town" },
    rule: "A berry pays 5 coins only if its number is higher than every berry west of it in the row.",
    more: ["Every berry has a number from 1 to 9. The first berry of a row always pays."],
    payCoins: 5,
    growSteps: 7,
    paysLine: "Pays 5 coins · grows in 7 steps",
    before: null,
    program: body(loopPlant("BERRY", 4, 16)),
    words: [{ word: "drone.scan().number()", say: "Reads the number on the crop under Bossy: its sweetness." }],
    requires: ["crop:berry"],
  },
  {
    id: "crop:petal",
    kind: "crop",
    name: "Petal flower",
    unlockId: "crop:petal",
    opens: { challenge: "Field Stats", island: "Market Town" },
    rule: "In each row, only the tallest flower pays 7 coins.",
    more: ["Every flower has a number from 1 to 9: its height."],
    payCoins: 7,
    growSteps: 5,
    paysLine: "Pays 7 coins · grows in 5 steps",
    before: null,
    program: body(loopPlant("PETAL", 4, 12)),
    words: [{ word: "drone.scan().number()", say: "Reads the number on the crop under Bossy: its height." }],
    requires: ["crop:petal"],
  },
  {
    id: "machine:bin-silo",
    kind: "machine",
    name: "Bin Silo",
    unlockId: "machine:bin-silo",
    opens: { challenge: "Clamp the Signal", island: "Market Town" },
    rule: "The silo has 8 bins that hold 10 crops each; every crop kept pays 2 coins, extra crops spill and pay nothing.",
    more: [],
    payCoins: null,
    growSteps: null,
    paysLine: "Pays 2 coins for each crop kept",
    before: null,
    program: body([
      "Silo silo = farm.silo();",
      "for (int x = 0; x < 6; x++) {",
      "    drone.plant(Crop.WHEAT);",
      "    if (x < 5) { drone.moveEast(); }",
      "}",
      "for (int i = 0; i < 12; i++) { drone.rest(); }",
      "for (int x = 0; x < 6; x++) {",
      "    drone.harvest();",
      "    if (x < 5) { drone.moveWest(); }",
      "}",
      "int[] bins = silo.bins();",
      "for (int i = 0; i < silo.waiting(); i++) { bins[i % 8]++; }",
    ]),
    words: [
      { word: "silo.bins()", say: "The 8 bins as a list of numbers. Changing a number changes the bin." },
      { word: "silo.waiting()", say: "How many crops you have harvested in this run." },
      { word: "i % 8", say: "The rest after dividing by 8, so i goes round the bins 0 to 7." },
    ],
    requires: ["machine:bin-silo"],
  },
  {
    id: "machine:price-board",
    kind: "machine",
    name: "Price Board",
    unlockId: "machine:price-ledger",
    opens: { challenge: "Fast Market", island: "Market Town" },
    rule: "Find the first price of 100 or more: the stall pays 40 coins minus 1 for every look.",
    more: ["The prices go from low to high. Looking at 1 price takes 1 step."],
    payCoins: null,
    growSteps: null,
    paysLine: "Pays 40 coins minus 1 for every look",
    before: null,
    program: body([
      "Ledger board = farm.ledger();",
      "int low = 0;",
      "int high = board.size() - 1;",
      "while (low < high) {",
      "    int middle = (low + high) / 2;",
      "    if (board.probe(middle) < 100) { low = middle + 1; } else { high = middle; }",
      "}",
      "board.sell(low);",
    ]),
    words: [
      { word: "board.probe(middle)", say: "Looks at 1 price on the board. Costs 1 step." },
      { word: "board.sell(low)", say: "Sells at that place. It pays if it is the first price of 100 or more." },
      { word: "(low + high) / 2", say: "The place halfway between low and high." },
    ],
    requires: ["machine:price-ledger"],
  },
  {
    id: "crop:melon",
    kind: "crop",
    name: "Melon",
    unlockId: "crop:melon",
    opens: { challenge: "Tidy the Stalls", island: "Market Town" },
    rule: "A melon pays 12 coins when every melon harvested before it in its row was smaller.",
    more: ["Every melon has a size from 1 to 9. The first melon you harvest in a row always pays."],
    payCoins: 12,
    growSteps: 12,
    paysLine: "Pays 12 coins · grows in 12 steps",
    before: null,
    program: body(loopPlant("MELON", 3, 26)),
    words: [{ word: "drone.scan().number()", say: "Reads the number on the crop under Bossy: its size." }],
    requires: ["crop:melon"],
  },
  {
    id: "machine:sorting-shelf",
    kind: "machine",
    name: "Sorting Shelf",
    unlockId: "machine:sorting-shelf",
    opens: { challenge: "Pick the Best", island: "Market Town" },
    rule: "Swapping two places on the shelf swaps the two melons in the row; each compare or swap takes 1 step.",
    more: [],
    payCoins: null,
    growSteps: null,
    paysLine: "Lets sorted melons pay 12 each",
    before: "Needs a row of ripe melons: plant them with the Melon program and let them grow first.",
    program: body([
      "Shelf shelf = farm.shelf();",
      "for (int pass = 0; pass < shelf.size() - 1; pass++) {",
      "    for (int i = 0; i < shelf.size() - 1 - pass; i++) {",
      "        if (shelf.compare(i, i + 1) > 0) { shelf.swap(i, i + 1); }",
      "    }",
      "}",
      "RowCart cart = farm.cart();",
      "while (!cart.atEnd()) { cart.advance(); }",
    ]),
    words: [
      { word: "shelf.compare(i, i + 1)", say: "Positive when the melon at place i is bigger than the next one." },
      { word: "shelf.swap(i, i + 1)", say: "Swaps the 2 melons." },
      { word: "cart.advance()", say: "Picks up the ripe crop here and moves 1 tile east." },
    ],
    requires: ["machine:sorting-shelf", "machine:row-cart"],
  },
  {
    id: "machine:crate-stacker",
    kind: "machine",
    name: "Crate Stacker",
    unlockId: "machine:crate-stacker",
    opens: { challenge: "Crate Stacker", island: "Harbor Warehouse" },
    rule: "The truck wants crate 1, then 2, then 3, and pays 4 coins for each crate that comes in its turn.",
    more: ["Crates come 1 by 1 on a belt. On the stack only the top crate can be taken."],
    payCoins: null,
    growSteps: null,
    paysLine: "Pays 4 coins for each crate in its turn",
    before: null,
    program: body([
      "CrateStack stack = farm.stacker();",
      "int next = 1;",
      "for (int crate : farm.belt()) {",
      "    stack.push(crate);",
      "    while (!stack.isEmpty() && stack.peek() == next) {",
      "        stack.pop();",
      "        next++;",
      "    }",
      "}",
    ]),
    words: [
      { word: "stack.push(crate)", say: "Puts a crate on top of the stack." },
      { word: "stack.peek()", say: "Looks at the top crate without taking it." },
      { word: "stack.pop()", say: "Takes the top crate and gives it to the truck." },
    ],
    requires: ["machine:crate-stacker"],
  },
  {
    id: "crop:clover",
    kind: "crop",
    name: "Clover",
    unlockId: "crop:clover",
    opens: { challenge: "Pigeonhole Prices", island: "Harbor Warehouse" },
    rule: "A clover adds 1 coin to every crop that touches it, up, down, left or right.",
    more: [],
    payCoins: 1,
    growSteps: 3,
    paysLine: "Pays 1 coin · grows in 3 steps",
    before: null,
    program: body([
      "drone.plant(Crop.WHEAT);",
      "drone.moveEast();",
      "drone.plant(Crop.CLOVER);",
      "drone.moveEast();",
      "drone.plant(Crop.WHEAT);",
      "for (int i = 0; i < 10; i++) { drone.rest(); }",
      "drone.harvest();",
      "drone.moveWest();",
      "drone.harvest();",
      "drone.moveWest();",
      "drone.harvest();",
    ]),
    words: [{ word: "Crop.CLOVER", say: "The clover crop. Plant it between 2 other crops." }],
    requires: ["crop:clover"],
  },
  {
    id: "machine:tractor-bench",
    kind: "machine",
    name: "Tractor Bench",
    unlockId: "machine:assembly-bench",
    opens: { challenge: "Assembly Bench", island: "Clockwork Workshop" },
    rule: "The bench builds one Tractor from your class for each row of your field, and all tractors drive their rows at the same time.",
    more: ["A tractor that makes a mistake just stops, and its row pays nothing."],
    payCoins: null,
    growSteps: null,
    paysLine: "All rows work at once",
    before: null,
    program: {
      wrapper: "none",
      files: [
        { name: "Strategy.java", lines: ["public class Strategy {", "    public void run(Drone drone, Farm farm) { farm.bench().start(); }", "}"] },
        {
          name: "Tractor.java",
          lines: [
            "public class Tractor {",
            "    public Tractor(int row) { }",
            "    public void drive(Drone drone, Farm farm) {",
            "        for (int x = 0; x < 4; x++) { drone.plant(Crop.WHEAT); if (x < 3) { drone.moveEast(); } }",
            "        for (int i = 0; i < 12; i++) { drone.rest(); }",
            "        for (int x = 0; x < 4; x++) { drone.harvest(); if (x < 3) { drone.moveWest(); } }",
            "    }",
            "}",
          ],
        },
      ],
    },
    words: [
      { word: "public Tractor(int row)", say: "Builds a tractor. The bench gives it the number of its row." },
      { word: "drive(Drone drone, Farm farm)", say: "What each tractor does. All tractors do it at the same time." },
      { word: "farm.bench().start()", say: "Builds 1 tractor for each row and lets them all drive." },
    ],
    requires: ["machine:assembly-bench"],
  },
  {
    id: "crop:gourd",
    kind: "crop",
    name: "Merging gourd",
    unlockId: "crop:gourd",
    opens: { challenge: "Mastery Garden", island: "Hedge Maze" },
    rule: "Gourds that touch are one big gourd: harvest all of them and each pays 30, not 15.",
    more: [],
    payCoins: 15,
    growSteps: 14,
    paysLine: "Pays 15 coins · grows in 14 steps",
    before: null,
    program: body(loopPlant("GOURD", 3, 30)),
    words: [{ word: "Crop.GOURD", say: "The gourd crop. Gourds planted side by side merge." }],
    requires: ["crop:gourd"],
  },
];

/** The guide page of a crop or machine by the save's unlock id ("crop:corn"), or of a first page by its id. */
export function guidePage(id: string): GuidePage | undefined {
  return FARM_GUIDE.find((page) => page.id === id || page.unlockId === id);
}

/** The pages a player with these unlock ids can open: the first pages, wheat, and everything their unlocks open, in guide order. */
export function openGuidePages(unlockIds: ReadonlyArray<string>): ReadonlyArray<GuidePage> {
  const open = new Set(unlockIds);
  return FARM_GUIDE.filter((page) => page.unlockId === null || open.has(page.unlockId));
}
