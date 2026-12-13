# Home Farm goal lines

APPROVED by the founder on 2026-12-13 ("Approve, fix number 4 (rec)"): all 25 lines below, with number 4, `valve-check`, reworded to the line she chose. Cap: 48 characters (play lane measurement).

Drafted by a helper from each challenge's lesson, starter and checks. The backend lead then reworded six: counts are written as digits, as in the sample sign line the founder approved ("Plant 3 rows of wheat, then harvest them."), and three cryptic lines are now plain. One was vague but true and went to the founder flagged: `valve-check`, then "Answer 3 questions about the valve tick.", now reworded as she approved. Each line says what to do, never how, so no line names the loop or method that the challenge teaches.

| objective id | title | goal | characters | what the checks require |
|---|---|---|---|---|
| first-sprout | First Sprout | Plant wheat on just the 3 tiles east of Bossy. | 46 | wheat on (1,0),(2,0),(3,0); nothing else planted |
| store-the-reading | Store the Reading | Swap the crops on the first 2 tiles. | 36 | crops on (0,0),(1,0) swapped; random pairs defeat naming crops |
| split-the-harvest | Split the Harvest | Count the full baskets, then the exact number. | 46 | fullBaskets (int) and exactBaskets (double) of crops/basketSize |
| valve-check | Valve Check | Find a tick's remainder, cycles and odd or even. | 48 | remainder, cycles (5-tick) and isEven for tick 0-999 |
| decode-the-code | Decode the Code | Read 3 digits out of a 4-digit code. | 36 | ones, tens, thousands digit of a code 1000-9999 |
| ripeness-check | Ripeness Check | Harvest only a ripe crop with moisture under 50. | 48 | harvest on (0,0) only if ripe and moisture < 50; unneeded harvests fail |
| threshold-flag | Threshold Flag | Raise the 3 flags that match the readings. | 42 | wheat on flag tiles by water, range, cool rules |
| classify-moisture | Classify the Moisture | Plant each of 3 tiles by its own moisture. | 42 | carrot <30, wheat 30-69, corn 70+ on (0,0),(1,0),(2,0) |
| field-grader | The Field Grader | Grade the score, then plant and harvest by it. | 46 | plant by grade on (0,0); harvest (1,0) on A or B only |
| the-long-rows | The Long Rows | Plant wheat along all of row 0. | 31 | wheat on every tile of row 0, nowhere else; plants run in a loop |
| sum-the-row | Sum the Row | Add up row 0's moisture, then plant by it. | 42 | wheat on last tile if total >= 30 else carrot; reads run in a loop |
| sweep-the-field | Sweep the Field | Plant wheat on every tile of the field. | 39 | wheat on every tile; plants run 2 loops deep |
| field-pattern | Triangular Nursery | Plant a triangle of wheat, one more per row. | 44 | row y holds y+1 wheat from the west edge; 2 loops deep |
| harvest-til-done | Harvest til Done | Harvest the ripe row east, up to the first gap. | 47 | harvest run of ripe crops east of (0,0), stop at first empty; loop |
| count-the-digits | Count the Digits | Plant one wheat for each digit of the number. | 45 | wheat count in row 0 equals digits of (0,0) reading |
| write-a-helper | Write a Helper | Count how many full packs of 6 the crops fill. | 46 | packs(crops) = crops / 6, int |
| boolean-helper | Boolean Helper | Tell whether a crop is ripe from its growth. | 44 | isRipe(growth): true when growth >= 5 |
| compose-helpers | Compose Helpers | Work out a field's yield, then the total yield. | 47 | cropYield(water) = 2w+1; totalYield sums levels 0..max |
| name-scan | Scan the Names | Count how often a letter appears in a name. | 43 | countLetter(name, letter) occurrences, incl. first/last, 0 |
| safe-reading | Safe Reading | Read garbled sensor text without crashing. | 42 | reading and share return number, -1 bad text, -2 zero baskets; no crash |
| bug-hunt | Bug Hunt | Fix the 2 bugs in the longest ripe run count. | 45 | longestRun of R in row; start at index 0, count run at row end |
| field-setup | Field Setup | Price a field's fence, seed, gate and total. | 44 | fenceCost, seedCost, gateCost (>40 m big), setupCost sum |
| hay-pyramid | Hay Pyramid | Work out bales for layers, and layers for bales. | 48 | balesNeeded(n)=n(n+1)/2; fullLayers(bales) largest k with T(k)<=bales |
| follow-the-chart | Follow the Chart | Work out the minutes the sprinkler chart gives. | 47 | minutes(moisture): loop adds 12 if <30 else 7 until 60, counts steps |
| test-the-packer | Test the Packer | Write tests that catch a buggy packer. | 38 | tests(size) plan crops:packs, valid by spec, catches the bug |

## Printout failure words (APPROVED, 2026-12-13)

APPROVED by the founder on 2026-12-13 ("Approve as written (rec)"). The island replays the visible field, never a hidden one, so a failure message follows it (coordinator ruling 2026-12-13, `engine/src/farmbots/harness/Harness.java`): a failure the visible field shares describes the visible field with the opening it always had; any other failure comes from a hidden field the player cannot see, and opens by saying so. The visible field is graded for these words only: when it fails a check but every hidden test passes, the run passes with no message.

| Opening on the visible field (unchanged) | Opening on another hidden test (new) |
|---|---|
| `<Category>.` from the objective's check, for example "Wrong result." | `<Category> on another hidden test.`, for example "Wrong result on another hidden test." |
| "Too slow." | "Too slow on another hidden test." |
| "Out of memory." | "Out of memory on another hidden test." |
| "Runtime error." | "Runtime error on another hidden test." |
| "Out of ticks." | "Out of ticks on another hidden test." |
| (none: the visible field never leaves a check unjudged) | "Not checked on another hidden test." |

Each opening is followed by the sentence it always had, for example "Wrong result on another hidden test. For the 9 by 1 field your code left (2, 0) without wheat." The failed-run note under "Not yet" counts "16 of 20 hidden tests passed" (founder ruling 2026-12-13, line 122).
