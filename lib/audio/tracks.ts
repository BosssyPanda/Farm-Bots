/**
 * The 21 songs of the original game, served unchanged from public/music.
 * tests/ui/gameMusic.test.tsx checks this list against that folder.
 */
const NAMES = [
  "Steps_Through_the_Grove",
  "Rapid_Growth",
  "Dusk_on_the_Porch",
  "Porch_Light_Out",
  "Sun_on_the_Barley",
  "The_Pavement_Shuffle",
  "A_Proof_of_Autumn",
  "Morning_on_the_Unbroken_Soil",
  "Midnight_at_the_Weathered_Barn",
  "Midnight_at_the_Farmhouse",
  "The_Silent_Ascent",
  "Mountains_at_First_Light",
  "Before_the_Snow_Settles",
  "Beyond_The_Silver_Ridge",
  "The_Last_Gate_of_the_Valley",
  "Before_The_Leaves_Fall",
  "The_Waltz_of_Departures",
  "A_Sovereign_Mourning",
  "The_Final_Gallop",
  "Crown_of_the_Ancient_Peak",
  "Statues_in_the_Rising_Tide",
] as const;

export const MUSIC_TRACKS: readonly string[] = Object.freeze(NAMES.map((name) => `/music/${name}.m4a`));
