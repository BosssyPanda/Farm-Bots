# Aetherscript design

The design rules the founder approved on 2026-12-22, after the front-end review and the study of 6 winning Awwwards sites. `AGENTS.md` section 6 holds the older rules. Where the two differ, this file is newer and wins (see "What this changes").

**What counts first:** beginners never get lost. Everything else comes after that.

## What stays

- Blocky, plain-colour islands floating in the sky. Never flat, never glass or blur, no emojis.
- The Foreman's kit on every screen: wood planks `#95623A`, `#8D5C36` and `#855631` with `#6B4528` grooves, paper `#FAF4E6`, ink `#2B1D14`, yellow `#FFD27A`, a plank for the main button.
- Fredoka for headings and buttons, Instrument Sans for text, JetBrains Mono for code. Fraunces and the dark brown cards are retired.
- Laptop and desktop windows from 1024 px. Smooth 60 frames per second. A phone or a narrower window shows 1 finished page in the island look: Bossy, his island and the words to open the game on a laptop.
- Every movement has a still version for players who turn motion down.

## The 11 approved changes

### 1. The camera shows what the words talk about
- Every lesson step and challenge opens in the field close-up (the field view a run already uses: 50° from above, clear of the kit's pieces). It stays there from step to step.
- The camera never drifts by itself while a lesson or challenge is open. Drifting stays on the title and the map.
- When Bossy speaks, Bossy is in the picture. The speech box sits beside Bossy, never over him or the field.
- The player can still drag, zoom and press Reset view for the whole island.

### 2. Numbers on the tiles
- While a lesson step is open, the field shows its tile numbers. They are hidden the rest of the time.
- The first time a pair such as (3, 0) appears, Bossy explains it in 1 line: across first, then down.
- Wooden numbers stand along the edge of the field. The tiles a question names also get a frame with their number pair, and the frames go when the question is solved.

### 3. The "Bossy explains" card
- Each new topic starts with a card: 2 to 4 plain lines that name the parts of the new code, for example what `i++` does.
- The card is a sheet of paper on the clipboard, in place of the code. Thin lines run from each part of the code to its meaning. It never covers the field or Bossy. The first greeting uses the same sheet.
- The Lesson button opens the card again at any time. It is a real button on every screen where the word "Lesson" shows.
- During a challenge the card opens right there, over the code. "Got it" brings the code back unchanged. A small button on the card, "All steps", leads to the whole lesson.
- The card has paper tabs. "Full lesson" shows the long written lesson of the topic on the same paper, and the player scrolls. During a challenge a third tab, "Full task", shows the whole task text. The island stays in view.
- When a step says to watch a value, the value shows next to the running line, for example `i = 1`.
- The words of all 77 cards are approved: 12 for Home Farm, 51 for the Java lessons of the other islands, 14 for the database lessons.

### 4. Everything readable
- Code is 17 px at a 1440 px window (it was 12.5 px) and 15 px at 1024 px. A blank to fill in is 32 px high (it was 20 px).
- The clipboard is 592 px wide at 1440 px, so a normal code line stays on one line. It gets narrower with the window, and the camera makes room for it.
- The text-size setting (100% to 150%) works on the island too: code, task sign, hints and answers.
- The task sign grows downward and is never cut off, with 1, 2 or 3 lines of text.
- On a challenge the task sign shows 1 short goal of at most 48 letters, for example "Turn numbers into binary and hex, and back." The whole task text is one click away, on the "Full task" tab.
- A long code line keeps its indent when it wraps. The red margin line sits left of the letters, never through them.
- The player's own line is always clearly readable, also when it is selected.
- Only things that can be clicked look like buttons. The play triangle shows on Run only.
- Code in 2 files shows paper tabs on the clipboard. The open tab and its page are 1 piece, and the file name stands on the tab only.

### 5. Menu and Map buttons on every island
- 2 wooden buttons are always visible on an island: Menu and Map.
- Map goes back to the islands. Menu opens a small wooden panel with Settings, the Basics tutorial once it exists, the title screen and Back to the game.
- Leaving never loses the player's code.
- They hang under the island sign at the top left.

### 6. A wrong run that helps
- The tiles the test expected and did not get show a pale frame and a see-through crop. They stay until the player changes the code or presses Run.
- Bossy shrugs. No red flash, no shaking.
- The first failed run says in plain words what the hidden tests are. The note always says what to do next, and when "Show me" opens.
- In a challenge any 2 runs that are not right open "Show me" once every hint is open. Typos count too.
- Running the same code again says to change something first.

### 7. The ending is not spoiled
- Bossy acts the code out first. "RIGHT" or "Not yet" and the XP appear when he is done, never before.
- Every right answer gets a small win on its own tile: Bossy does what the answer says, with a few sparkles and 1 hop.
- After a passed challenge the fireworks play in full view. The results paper slides in at the side and never covers the field.
- The Run plank stops saying "Running" the moment the last move is done.

### 8. Sound on
- The 10 sounds of the approved sample play: click, pluck, pop, whoosh, firework, crackle, bell, fanfare, splash and cluck.
- Under them lies a quiet bed of wind, birds, crickets, rain and the waterfall, following the sky the player picked.
- A soft tone answers a right and a wrong answer. A sound starts on the same frame as its picture.
- Repeated sounds change a little in pitch, so a loop never sounds like a machine. Music gets quieter under the fanfare.
- Nothing plays before the player's first click. The Effects and Ambient sliders control all of it.

### 9. Title: Home Farm, alive
- Home Farm floats behind the name with light, wind and animals. The letters drop in as giant blocks and Bossy lands on top.
- Play flows into the game without a cut.
- First load stays at or under 150 KB of JavaScript.
- Picked: a golden evening. The name stands in wooden block letters over the living farm, with 2 lanterns under it, and Bossy lands on the last letter. Basics, Play and Settings are 3 planks at the bottom.
- Picked on 2026-12-23, "Drop": the page opens on the farm without the name. Then 12 giant letters fall in 1 after the other, with dust, and Bossy lands on the last one, all within about 2 seconds. Play works from the first moment. The letters fall once per page load.

### 10. Map: fly from island to island
- The map shows 1 island at a time. It fills the window and it lives: the mill turns, water falls, animals walk. It is the same running island as in the game, never a picture.
- The map opens on the island the player is working on, close up. The other 8 are 1 press away.
- Drag turns the island. Scroll flies to the next island, and 1 scroll is 1 flight. The arrow keys, the arrow signs and the 9 number signs do the same.
- Each island keeps its own light and sky. Clouds are real blocks.
- The island's sign stands at the bottom: number, name, progress and a Play plank. The current number is yellow, a finished island has a green tick, a closed one a lock.
- Picked on 2026-12-23, "Behind Bossy": Bossy takes off in front of the player, the camera follows him through the clouds, and he lands on the next island.
- Play goes down into the same island without a cut. Closed islands stand in mist and cannot be entered.
- With motion turned down there is no flight: the next island takes the place of the old one with a short fade.
- Rejected on 2026-12-22: 9 small islands in 1 view as flat pictures ("It looks like a bunch of PNGs stuck together").
- The address of an island that is not open yet shows a closed page with the way back to the map.

### 11. The same look on every other page
- Settings, loading, wrong address, crash and closed-island pages use wood, paper and Bossy.
- Picked: paper on the same clipboard as in the lessons, beside the living island. The phone page is the same paper at the bottom of the screen, under the island. Words, order and controls stay.
- The links at the top of the map and of these pages are small wooden signs on ropes. The sign of the open page is yellow.
- Loading shows Bossy and a sign of progress. The first greeting waits until the island is there.
- Picked on 2026-12-23, "The island builds itself": the page fills the window with that island's sky. The real island falls into place block by block, from the rock up to the tree tops, as its parts are really loaded. Bossy stands on the highest block, and a sign at the bottom left carries the island's name.
- A wrong address or a crash always offers a way back to the map. The wrong address says "This island is not on the map." The crash page has 2 buttons, Try again and Back to the map.
- No developer notes on any page a player can reach. The old Farm Bots page leaves the public site.

## Picked later on 2026-12-22

### The 9 islands
- Each island is 1 landmark in its own light: Home Farm (red barn and windmill, golden pink sky), Market Town (clock tower, bright morning market), Clockwork Workshop (waterwheel mill with a glowing brass gear, dark teal night), Harbor Warehouse (orange gantry crane, blue hour with lanterns), Archive Tower (tower of giant books, clear blue day), Signal Lighthouse (navy and cream tower, sea-green dusk), Windmill Works (brick mill with 6 blue sails, dusk), Hedge Maze (giant clipped tree full of lanterns, moonlit night), Observatory (white dome under northern lights).
- 5 small extras stay: Windmill Works has its own camera spot for the control post and coloured caps on the number plates; Archive Tower writes file names in capitals on the wall; the Observatory's board stays still when the code uses single numbers only; the lighthouse's lamps stay dark for letters they cannot draw.

### Lessons on islands 2 to 9
- Bossy's tiles are a planter box: a raised wooden box full of soil with a number under each tile. It drops in with a bounce when the lesson opens. The camera stands close to it.
- Every lesson gets 1 more example that Bossy acts out. It comes before the first typing: watch, guess, change 1 word, watch the new example, then fill in blanks.

### Databases on Archive Tower
- Lessons start with reading: read a table, change it, make one, then diagrams and design rules. Every lesson keeps its IB number. Players read table diagrams and do not draw them.
- Both tables always stand on a paper sheet at the left. The query is alone on the clipboard.
- After Run the rows the query used are marked on the sheet and glow on the floor. The result is a paper slip under the query.

### The 35 theory topics
- The syllabus topics without code get the same lessons as all others: the card, 4 to 6 steps where a short program acts the idea out, and a challenge.
- The sample lesson (machine learning ethics) and all 35 titles are approved.
- Computer parts go to Signal Lighthouse, operating systems to Windmill Works, networks to Hedge Maze, data warehouses to Archive Tower, kinds of AI and their ethics to the Observatory.

### The Basics tutorial
- 14 steps on a workbench in Home Farm's barn, 1 small try in each, about 7 minutes. It opens after the first press on Play, can be skipped, and the Basics button opens it again.

## Picked on 2026-12-23

### Small typos
- When a program, a query or a blank fails because of a small typo, Bossy repairs it: wrong letters, wrong capital letters, a missing `;` or bracket. He marks the word in yellow, says what he changed and runs the code. The player keeps all XP.
- He never changes numbers, signs such as `<`, or text in quotes, because finding those is the task. He never touches the code the player was given.
- When 2 words fit, he asks, with 1 button for each word.

### Practice of what was hard
- The game knows on which try every step was solved. A step that needed 2 tries or "Show me" comes back: first the same step after 3 more lessons, then a new question on the same idea after 3 days and another after 7 days.
- After a finished lesson a paper card offers it, at most once a day, with at most 3 questions. "Later" leaves them on the wooden sign "Practice" on the map, which shows how many wait.
- A right answer always pays 6 XP, from the first day on. The 3 questions a day are the limit.

### Signs at the top of an island
- The level sign carries the level's title, from Seedling to Archipelago Master. The crop sign says THIS RUN while a program runs and ALL TIME at rest.

### Daily goal and streak
- The daily goal is the sun over the island on the map: it climbs along a wooden arc behind the windmill as XP come in, and lights up when the goal is reached. A small sign at the top left shows 1 lantern for each day in a row. The islands on the map stand a little lower and smaller, so that the arc has room.

### The player's own farm
- Picked look "On the field": the view of the lessons, only further back. The whole field, Bossy and the program are in view at the same time.
- It opens after First Sprout, the first challenge. A small working program stands on the paper: it plants 3 wheat, waits and harvests them.
- Crops grow only while the player's program runs. The field grows from 6 by 4 to 12 by 8 tiles, never larger, so the approved island stays as it is.
- A run starts at normal speed. "Faster" plays it 4 times as fast, "Skip to the end" shows the finished field and the coins.
- The rules of the 10 crops and of the 9 machines with a farm job are approved as 1 page: 16 rules, with dry and wet soil and `drone.rest()`. The other 5 machines stay on their islands.
- Dry soil is light, wet soil is dark. A ripe crop is told apart from an unripe one at a glance.
- Help: picked look "Tab and click". The tab "How it works" stands beside the program and holds every open crop and machine with its picture, its rule in 1 line and a small program. A click on the field opens the page of that thing.

### Harvest
Picked from 3 films ("Bouncy"), for the own farm and every lesson on Home Farm. Effects only; the rules of the farm stay.
- The crop squashes, jumps out of the soil with a full spin (2.2 m high, 1.35 times as big at the top) and lands in the cart with a thump. The cart rolls along in front of the field and fills up. The crop sign counts when the crop has landed.
- Several in a row (less than 1.1 seconds apart): a number in blocks over Bossy ("x5"), bigger sparkles, and the tone goes 1 step up each time.
- Golden crop: on the own farm about every 3rd run that pays in full, at most 1 crop. It hangs still for a moment, bursts into gold and pays 10 extra coins.
- With motion turned down nothing flies: the crop is in the cart at once.

### Shop
- Picked look "Catalogue": paper on the clipboard, 2 tabs, 6 cards at a time. Bossy stands beside it, large, and wears what the player points at. The sign "Shop" appears with the first coins.
- A skin changes the whole outfit: hat, clothes and back. 16 skins and 18 decorations, for coins from harvests only.

### When something new opens
- Picked look "Bossy flies in": after the results paper closes he brings a wooden sign through the air, and the new crop or machine stands in a light on the field. The island stays in view.
- News about the farm comes with 2 planks where Play and Run always stand: a big one, "Go to my farm", and a small one, "Later". A title alone stays until the player clicks.
- Every 10 finished lessons a crate lands on the farm with 1 small decoration in it. It is never bought.

### After a passed challenge
- Picked look "On the paper": the best run, the right answers in a row and 1 bar for what is close now stand on the results paper, under the stamp and the XP. Nothing covers the field.
- Several right answers in a row bring more sparkles and a higher sound, never extra XP.
- A topic becomes gold, "Mastered", when its challenge is passed without "Show me" and the lesson's 2 practice questions are answered right. The small button "Go for gold" leads there.
- After 3 wrong runs in a row the topic's own card slides out in short. "Show me" stays as it is.
- When the results are closed, "Next lesson" stands as a small plank left of Run, as long as the challenge is passed. Nobody has to look for the way on.

### Step by step
- After every run, in challenges and on the own farm, the button "Step by step" stands beside Run. Picked look "On the clipboard": the program stays on the paper, the line that runs is lit, and 1 sentence says what it did. The other values of the program stand below.
- Back, Next and a slider move through the program. Bossy moves with it.

### Skill map
- Picked look "The growing tree": a large block tree in the evening sky, every island a branch. 1 branch stands in the window at a time, and the camera flies to the next one. A passed lesson is a blossom, a gold one a golden apple, and the next one glows.

### The signpost on the map
- Picked look "Signpost": the places beside the islands hang as wooden boards on 1 post at the lower left. The boards appear 1 by 1: My farm after First Sprout, Shop with the first coins, Skill map after 2 passed challenges, Java words after 3, Collections with the second kind of crop.

### Collections
- Picked look "Shelf in the barn": 1 rack with 5 shelves (crops, machines, skins, decorations, badges). Found things stand there as real models, the others as dark shapes. The camera glides from shelf to shelf.
- A full shelf opens a glass box with 1 gift for the farm. The gift stands first among the decorations in the shop and can be put down once.
- 13 badges: a medal for each island whose topics all have the gold stamp, and medals for 3, 7, 30 and 100 days in a row.

### Java words
- Picked look "On the clipboard": the words by group on the left, 1 word with its line, a small example and its lesson on the right. A word shows only after its lesson has begun.
- On an island the sign "Java words" hangs at the lower left, beside Tour and Reset view.

### Closed islands and skipping
- An island opens after 3 of every 4 lesson challenges of the island before. Its sign says how many the player has.
- "I know this already" goes straight to the lesson's challenge. A pass finishes the lesson.

### Nobody stays stuck
The owner: "This is for absolute beginners. Everything that the player is told to do has to be taught already."
- After 2 wrong runs or 2 quiet minutes the next hint opens by itself. After the last hint "Show me" opens and glows. Hints cost no XP; "Show me" gives 1 XP, as before. The same in the "type the missing words" steps.
- Every new word is explained on the screen where it first stands. A lesson card may open with 1 or 2 plain sentences over the code.
- The frame: in a challenge the long outer lines stand there already. The player writes only the new idea: 4 to 9 lines on the first 2 islands, at most about 12 later. The start code still fails, so the idea is really theirs.
- Hints fit the start code: hint 1 says what to type first, hint 2 how, hint 3 shows only what is missing.
- The place to write is always empty: in a writing step the note stands as a grey, fixed line, and under it lies an empty yellow line with the cursor in it. In a challenge an empty line follows every "write here".
- Code behind `//` (or `--` in a database task) is named under the code: Java skips such a line. The first writing step explains what a note is.
- A test's time limit counts the program's own computing time, so a busy computer never fails a right program.

### The row of code signs
Picked look "Row under the code": on the clipboard, between the code and the result, in every place where the player types Java or SQL and on the own farm.
- It holds only the signs that the finished code needs and the start code does not have yet. When only a word is missing, there is no row. The own farm shows all signs.
- A click puts the sign where the cursor is, and the cursor stays in the code. The row covers nothing; a long row takes a second line.
- A key is 34 px high, with the sign in 18 px. `||`, `&&` and `!` carry their word beside them: or, and, not. With the keyboard, Tab reaches the row once and the arrow keys move inside it.

### Typing and voice
- Letters go into the code: while there is something to write, a letter pressed beside the code puts the cursor back and types it. Where nothing is to be written, M, H, C and R stay shortcuts.
- In the blanks, Enter goes to the next empty one; when all are filled, it presses Check.
- While a player types code, a small wooden list offers names the player has met. It never offers a whole line, a value or a word from a later lesson. Blanks have no list.
- Bossy makes short made-up sounds when he reacts, in the picked voice: the bear. The Voice slider sets how loud he is.

## Picked on 2026-12-24

### Real crops on the lesson field
- Every crop has its own shape in the lessons too: wheat, corn, carrots, pumpkin and the others, as on the own farm.
- The crops a task starts with stand on the field before Run. Bossy floats above them, so the crop on his own tile can be seen. After a run he rests above the tile where he ended.
- After a wrong run a missing crop stands there as a pale plant of the right kind. Number pairs such as 0,0 stand in front of the plants.

### A Watch lights every line
- Each line lights up in `#FFE29F` when Java runs it: 0.9 s for the first 8 lines, for every new line and for the last one, 0.6 s when a test answers differently than the time before, 0.12 s for a line that was seen before. The last line stays lit until the next action.
- Beside the lit line a paper tag shows its value: "0 < 3 is true", "i = 1", "gives back 3". A long line stays beside its number; only the tag may go to the next row.

### Exact answers
- When something is wrong, the game names the line, says what is wrong and what to type: "Line 1 uses PUMPKIN alone. A crop needs Crop. in front: Crop.PUMPKIN".
- It does so only when the code proves it; else it uses the older, general words. A right program is never blamed.
- A crash is told in plain words with its number: "Line 4 crashed: it asks for index 3, but the last index is 2". Java's own words stand in the printout.
- After a run the paper goes to the line that the answer names, and nothing covers the answer.

### Order and examples
- No task asks for something that a later lesson teaches.
- The wooden board shows a small example that can be checked in the head.
- At 1024 px the clipboard uses the room beside the task sign, so all 4 answers and the whole explanation fit.

## What this changes in earlier rules

| Earlier rule | Now |
|---|---|
| A lesson opens with the whole-island view (`AGENTS.md` 6.6) | It opens in the field close-up. Reset view still shows the whole island |
| The kit's text sizes are exactly those of the sample (`AGENTS.md` 6.4) | Code, blanks, signs and hints grow as in change 4 |
| The block island is silent for now | It has sound, as in change 8 |
| Approved words on the test notes | The new lines for changes 2, 3 and 6 are approved. Greeting and results keep their words |
| A Watch lights only the lines on which Bossy acts, at most 1.1 s each | Every line lights when Java runs it, with its value beside it. One Watch takes about 19 s, before about 9 |
| The lesson field is empty until Run, and every plant looks like wheat | The crops of the task stand there before Run, each in its own shape |
| An island stays within 250k triangles and 150 draw calls | Islands keep the full look of the picked pictures. On a slow laptop the game switches off the most expensive effects by itself |

## Order

1. Changes 1 to 6, side by side with the island builds.
2. Changes 9 and 10, then 7, 8 and 11.
3. Nothing goes public without the founder's yes.
