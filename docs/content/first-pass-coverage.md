# First-pass coverage: one gate challenge per concept

Scope table of the challenges lane (branch `claude/content-challenges-b6747d`, cut from `m1-foundation` at 65bbccf). The first full pass gives each of the 77 first in-scope IB understandings a lesson and one challenge graded by hidden random tests (user ruling 2026-12-08, AGENTS.md §2 "Breadth-first"). This file says, code by code, which challenge covers it, or what must exist first.

- Concept wording is ours, written from transcription 1 of [content/ib/SOURCES.md](../../content/ib/SOURCES.md) (read 2026-12-13). `content/ib/syllabus.ts` does not exist yet; when it lands it wins.
- Island placement follows AGENTS.md §3 and the universe brief v2 §4 and §8.2 (approved by the founder as the plan on 2026-12-13; its XP and coin numbers wait for the balance check and are not used here). Since 2026-12-22 (AGENTS.md §2 "Island order") Clockwork Workshop is island 3 and Harbor Warehouse island 4; the island tables below follow that order.
- **Class A:** can be authored and verified today with the engine and harness on this branch: the harness calls a method of the player's `Strategy` with random arguments and judges what it returns (`"wrapper": "none"`), or the challenge uses only farm API that exists.
- **Class B:** needs engine, harness or runtime work first; the exact need is in "Class B needs" below.
- **Status** is `existing` (an objective ported in M1 covers it), `verified` (written, blind-solved, reviewed, and passing `content:lint` and `content:verify`; output under `proof/content-first-pass/`) or `blocked` (class B). All 52 class A challenges are `verified` as of 2026-12-13; the lane is parked after that by the founder's pace ruling of the same day.

## Counts

Since 2026-12-22 the list holds 112 concepts: the 77 below plus 35 theory topics (CPU and memory, operating systems and translators, networks and cloud, data warehouses, AI types and ethics). The 35 have no lesson or challenge yet and no column of the counts below covers them (the "Covered today", "Class A" and "Class B" numbers are those of the 77).

| Island | Concepts | Covered today | Class A (to author) | Class B |
|---|---|---|---|---|
| Home Farm | 12 | 6 | 6 | 0 |
| Market Town | 5 | 3 | 2 | 0 |
| Clockwork Workshop | 10 | 0 | 10 | 0 |
| Harbor Warehouse | 8 | 0 | 8 | 0 |
| Archive Tower | 19 | 0 | 0 | 15 |
| Signal Lighthouse | 12 | 0 | 5 | 0 |
| Windmill Works | 13 | 0 | 7 | 0 |
| Hedge Maze | 16 | 1 | 1 | 0 |
| Observatory | 17 | 0 | 13 | 0 |
| **Total** | **112** | **10** | **52** | **15** |

## Home Farm (12)

| Code | Concept (our words) | Existing objectives | Class | Gate challenge | The player writes | Status |
|---|---|---|---|---|---|---|
| B1.1.1 | Write a problem specification: the problem, its limits, inputs, outputs and success criteria | none | A | `test-the-packer` | `String tests(int size)`: test cases for a written packing spec; each hidden case is a buggy packer the tests must catch | verified |
| B1.1.2 | The ideas of computational thinking: abstraction, algorithm design, decomposition, pattern recognition | none | A | `field-setup` | A big cost problem split into `fenceCost`, `seedCost`, `gateCost` and `setupCost` | verified |
| B1.1.3 | Apply computational thinking to solve a problem | none | A | `hay-pyramid` | Find the rule behind a table of examples: `balesNeeded(layers)` and `fullLayers(bales)` | verified |
| B1.1.4 | Trace flowcharts with the standard symbols | none | A | `follow-the-chart` | `int minutes(int moisture)`: the code of a sprinkler flowchart shown in the lesson | verified |
| B2.1.1 | Variables of different types, global and local | `store-the-reading`, `split-the-harvest`, `valve-check`, `decode-the-code` | – | – | – | existing |
| B2.1.2 | Extract and change substrings | `name-scan` | – | – | – | existing |
| B2.1.3 | Exception handling: try, catch, finally | none | A | `safe-reading` | `reading(text)` and `share(crops, baskets)`: garbled sensor text and a zero divisor handled with try/catch | verified |
| B2.1.4 | Debugging techniques: trace tables, print statements, breakpoints, stepping | none | A | `bug-hunt` | Repair `longestRun(row)`, a starter with two planted bugs | verified |
| B2.3.1 | Put instructions in the right sequence | `first-sprout` | – | – | – | existing |
| B2.3.2 | Selection: if, else if, else, Boolean and relational operators | `ripeness-check`, `threshold-flag`, `classify-moisture`, `field-grader` | – | – | – | existing |
| B2.3.3 | Counted and conditional loops | `the-long-rows`, `sum-the-row`, `sweep-the-field`, `field-pattern`, `harvest-til-done`, `count-the-digits` | – | – | – | existing |
| B2.3.4 | Functions, modular code and scope | `write-a-helper`, `boolean-helper`, `compose-helpers` | – | – | – | existing |

The six new Home Farm challenges are the "thinking topics" (founder rulings 2026-12-12 "Code challenges built around the idea" and 2026-12-13 "All six together"): these are the content lane's six designs for her one review. `test-the-packer` uses the form STYLE.md §10 names for B1.1.1 (tests that catch hidden buggy versions) and needs no new checker: the tests come back as one String and the buggy packers live in the checks class.

## Market Town (5)

| Code | Concept (our words) | Existing objectives | Class | Gate challenge | The player writes | Status |
|---|---|---|---|---|---|---|
| B2.2.1 | Compare static and dynamic data structures | none | A | `growing-list` | `int[] keepers(int[] weights, int min)`: collect an unknown number of items in an `ArrayList`, then copy to an array; unlocks `java.arraylist` | verified |
| B2.2.2 | Programs with arrays and lists | `stock-the-stall`, `field-stats`, `threshold-count`, `improving-scores`, `clamp-the-signal`, `pass-the-tokens`, `grid-totals` | – | – | – | existing |
| B2.4.1 | Big O: work out how an algorithm's time grows | none | A | `count-the-steps` | `scanChecks(n)`, `halvingChecks(n)`, `pairChecks(n)`: the exact worst-case step counts of three shown algorithms, for n up to 1,000,000 (running the loops is too slow) | verified |
| B2.4.2 | Linear and binary search | `find-the-crop`, `fast-market` | – | – | – | existing |
| B2.4.3 | Bubble sort and selection sort | `tidy-the-stalls`, `pick-the-best` | – | – | – | existing |

## Clockwork Workshop (10: 5 SL + 5 HL)

Every Workshop challenge is several files: a fixed driver `Strategy.java` (listed in `readOnly`) that the harness calls, and the player's class files.

| Code | Concept (our words) | Class | Gate challenge | The player writes | Status |
|---|---|---|---|---|---|
| B3.1.1 | Model real things as objects; the pros and cons of OOP | A | `wind-up-carts` | Class `Cart` (position, forward, back); the driver runs two carts that must not share state | verified |
| B3.1.2 | Design classes and show them as UML class diagrams | A | `blueprint-gear` | Class `Gear` built from a UML class box in the lesson | verified |
| B3.1.3 | Static and non-static variables and methods | A | `serial-numbers` | Class `Robot`: a static count of robots built, a serial number per robot | verified |
| B3.1.4 | Define classes, create objects, constructors | A | `assembly-bench` | Class `Tractor` with two constructors, `drive`, `fuel`, `describe` | verified |
| B3.1.5 | Encapsulation and information hiding | A | `pressure-tank` | Class `Tank`: private level and capacity; `fill` and `drain` keep 0 ≤ level ≤ capacity | verified |
| B3.2.1 | Inheritance and access modifiers | A | `machine-family` | `Press` and `Mill` extend a given `Machine` and override `output` | verified |
| B3.2.2 | Polymorphism: overriding and overloading | A | `tool-rack` | `Hammer`, `Saw`, `Drill` override `work`; one overload; the driver calls through `Tool[]` | verified |
| B3.2.3 | Abstraction and abstract classes | A | `panel-shop` | Abstract `Panel` with abstract `area()` and a shared `paintCost()`; `RectPanel`, `SquarePanel` | verified |
| B3.2.4 | Composition and aggregation | A | `shared-depot` | `Loader` owns its own `Meter` (composition) and draws on one shared `Depot` (aggregation) | verified |
| B3.2.5 | Design patterns: singleton, factory, observer | A | `pattern-bench` | `Registry` (singleton), `GadgetFactory` (factory), `Bell` (observer) | verified |

## Harbor Warehouse (8: 2 SL + 6 HL)

| Code | Concept (our words) | Class | Gate challenge | The player writes | Status |
|---|---|---|---|---|---|
| B2.2.3 | Stack: last in, first out (push, pop, peek, isEmpty) | A | `crate-stacker` | A stack by hand on an array: `loaded(moves)` and `top(moves)` | verified |
| B2.2.4 | Queue: first in, first out (enqueue, dequeue, front, isEmpty) | A | `dock-queue` | A queue by hand on an array: `served(events)` and `nextUp(events)` | verified |
| B4.1.1 | Abstract data types: operations described without their implementation | A | `crate-bag` | Class `CrateBag` (add, remove, count, size) behind a fixed driver; the inside is the player's choice | verified |
| B4.1.2 | Evaluate linked lists against other structures | A | `chain-of-crates` | Class `Chain` on a given `Node`: addFirst, addLast, remove, indexOf by relinking | verified |
| B4.1.3 | Build and use singly, doubly and circular linked lists | A | `crate-carousel` | Class `Ring` on a given `DNode` (prev and next): insertAfter, remove, step both ways round a circular list | verified |
| B4.1.4 | Binary search trees: insert, search, delete, traverse | A | `crate-ledger` | Class `CrateTree` on a given `TreeNode`: insert, contains, remove (leaf, one child, two children) | verified |
| B4.1.5 | Sets as an ADT: union, intersection, difference, subset | A | `manifest-match` | `shared`, `either`, `onlyFirst`, `covers` on two crate lists with `HashSet`; unlocks `java.hashset` | verified |
| B4.1.6 | Hash tables: hashing, collisions, HashMap and HashSet | A | `pigeonhole-prices` | `bucket(label, buckets)` (a hash function by hand) and `orderTotal(names, prices, order)` with `HashMap`; unlocks `java.hashmap` | verified |

## Archive Tower (19: 12 SL + 7 HL)

| Code | Concept (our words) | Class | Need | Status |
|---|---|---|---|---|
| B2.5.1 | Read and write text files (Scanner, FileWriter, BufferedReader) | B | N1 file sandbox | written (harvest-log, 6 steps; engine side done 2026-12-22) |
| A3.1.1 | Relational databases: features, benefits, limits | B | N2 SQL runtime | written (patch-report, 6 steps; sql verify passes 2026-12-22; no SQL screen yet) |
| A3.2.1 | Database schemas: conceptual, logical, physical | B | N2 | written (build-the-crop-table, 6 steps; sql verify passes 2026-12-22; no SQL screen yet) |
| A3.2.2 | Entity relationship diagrams | B | N2 | written (who-worked-where, 6 steps; sql verify passes 2026-12-22; no SQL screen yet) |
| A3.2.3 | Data types in relational tables | B | N2 | written (typed-sale-table, 6 steps; sql verify passes 2026-12-22; no SQL screen yet) |
| A3.2.4 | Build tables linked by keys | B | N2 | written (helpers-and-shifts, 6 steps; sql verify passes 2026-12-22; no SQL screen yet) |
| A3.2.5 | Normal forms: 1NF, 2NF, 3NF | B | N2 | written (same-fact-everywhere, 6 steps; sql verify passes 2026-12-22; no SQL screen yet) |
| A3.2.6 | Normalise a database to 3NF | B | N2 | written (split-the-job-book, 6 steps; sql verify passes 2026-12-22; no SQL screen yet) |
| A3.2.7 | When to denormalise | B | N2 | written (keep-every-copy-true, 6 steps; sql verify passes 2026-12-22; no SQL screen yet) |
| A3.3.1 | SQL data definition and data manipulation statements | B | N2 | written (season-setup, 6 steps; sql verify passes 2026-12-22; no SQL screen yet) |
| A3.3.2 | SQL queries across two tables (SELECT, JOIN, WHERE, GROUP BY, ORDER BY) | B | N2 | written (harvest-report, 6 steps; sql verify passes 2026-12-22; no SQL screen yet) |
| A3.3.3 | SQL to insert, update and delete | B | N2 | written (season-cleanup, 6 steps; sql verify passes 2026-12-22; no SQL screen yet) |
| A3.3.4 | SQL aggregate functions (HL) | B | N2 | written (patch-averages, 6 steps; sql verify passes 2026-12-22; no SQL screen yet) |
| A3.3.5 | Database views (HL) | B | N2 | written (two-views, 6 steps; sql verify passes 2026-12-22; no SQL screen yet) |
| A3.3.6 | Transactions and ACID (HL) | B | N2 | written (night-shift, 6 steps; sql verify passes 2026-12-22; no SQL screen yet) |
| A3.4.1 | The types of databases (Java, not SQL) (HL) | A | – | verified (`database-matcher`; 5 steps; content:lint and content:verify pass 2026-12-22) |
| A3.4.2 | What data warehouses are for (HL) | A | – | verified (`warehouse-load`; 5 steps; content:lint and content:verify pass 2026-12-22) |
| A3.4.3 | OLAP and data mining for business intelligence (HL) | A | – | verified (`mine-the-cube`; 5 steps; content:lint and content:verify pass 2026-12-22) |
| A3.4.4 | Distributed databases (HL) | A | – | verified (`split-the-ledger`; 5 steps; content:lint and content:verify pass 2026-12-22) |

## Signal Lighthouse (12: 10 SL + 2 HL)

| Code | Concept (our words) | Class | Gate challenge | The player writes | Status |
|---|---|---|---|---|---|
| A1.1.1 | The main CPU parts and how they work together: ALU, control unit, registers, buses, single and multi-core processors, co-processors | A | `tiny-processor` | `alu(operation, a, b)`, `runProgram(operations, values)` and `registers(operations, values)`: a tiny processor that runs instructions | written (content:verify pending) |
| A1.1.2 | What a GPU does: many cores, one job on much data, graphics, machine learning, simulations | A | `pixel-crew` | `countRounds(pixels, cores)`, `busyCores(pixels, cores, round)` and `brighten(pixels, amount)`: many cores share the same job | written (content:verify pending) |
| A1.1.3 | How the CPU and the GPU differ (HL): design, cores, power, memory, working together | A | `chip-race` | `cpuTicks`, `gpuTicks`, `faster` and `teamTicks(items, steps, cpuItems)`: a CPU and a GPU compared on the same job | written (content:verify pending) |
| A1.1.4 | The kinds of primary memory and what each is for: RAM, ROM, cache levels, registers, cache hit and miss | A | `cache-keeper` | `countHits`, `countMisses` and `accessTicks(requests, slots)`: a small cache that replaces its oldest copy | written (content:verify pending) |
| A1.1.5 | The fetch, decode and execute cycle: registers and the 3 buses | A | `fetch-and-run` | `runMemory(memory)`, `cycles(memory)` and `acTrace(memory)`: a machine with LOAD, ADD, STORE and HALT | written (content:verify pending) |
| A1.1.6 | Pipelining on several cores (HL): stages that overlap, cores that run in parallel | A | `assembly-line` | `cyclesWithout`, `cyclesPipelined` and `cyclesOnCores(instructions, stages, cores)`: cycles with and without a pipeline | written (content:verify pending) |
| A1.1.7 | Internal and external secondary storage: HDD, SSD, eMMC, optical, flash, memory cards, NAS | A | `backup-drives` | `filesThatFit`, `drivesNeeded` and `copySeconds(size, speed)`: files on drives of fixed capacity | written (content:verify pending) |
| A1.2.1 | Binary and hexadecimal numbers and converting between them and decimal | A | `ones-and-zeros` | `toBinary`, `fromBinary`, `toHex`, `fromHex` by hand | verified |
| A1.2.2 | How binary stores numbers, text, images and sound | A | `signal-codes` | `encode(word)` and `decode(bits)` (8 bits per character) and `imageBytes(width, height, colours)` | verified |
| A1.2.3 | Logic gates: AND, OR, NOT, NAND, NOR, XOR, XNOR | A | `signal-lamp` | `nand`, `nor`, `xor`, `xnor` from `&&`, `\|\|`, `!`, and `lampOn(dark, ship, fog)`; judged on every input | verified |
| A1.2.4 | Truth tables for circuits and Boolean expressions | A | `truth-board` | `int[] table(first, second)`: the 8-row output column of (A gate B) gate C; `same(...)`: do two circuits match | verified |
| A1.2.5 | Logic diagrams: gates wired together | A | `wire-it-up` | `int[][] circuit(target)`: a wiring list of AND, OR and NOT gates; the checks run it on every input | verified |

A1.2.3 to A1.2.5 are Java forms (founder ruling 2026-12-13: "Yes, Java form now"). The drag-and-wire circuit board of AGENTS.md §5.7 needs the in-browser simulator (need N3) and joins later as a second way to do the same topics; no challenge text depends on it.

## Windmill Works (13: 7 SL + 6 HL)

| Code | Concept (our words) | Class | Gate challenge | The player writes | Status |
|---|---|---|---|---|---|
| A1.1.8 | Compression: lossless and lossy, run-length encoding | A | `squeeze-the-sacks` | `compress(row)` and `expand(packed)`: run-length encoding that round-trips | verified |
| A1.3.3 | CPU scheduling: first come first served, round robin, priority | A | `mill-schedule` | `fcfsWait(minutes)`, `roundRobinFinish(minutes, slice)`, `priorityOrder(priority)` | verified |
| A2.4.4 | Encryption: symmetric and asymmetric keys | A | `millers-cipher` | `lock` and `unlock` with one shared key (shift cipher); `seal(message, key, modulus)` for a public and private key pair | verified |
| A1.3.1 | What an operating system is for: abstraction and managing resources | A | `resource-desk` | `grant(wants, free)`, `unused(wants, free)` and `denied(wants, free)`: serve apps in order from a shared pool | verified (content:lint and content:verify pass 2026-12-22; lesson 5 steps) |
| A1.3.2 | The functions of an operating system: memory, files, devices, scheduling, security, accounting, GUI, virtualization, networking | A | `os-duties` | `allowed(userLevel, fileLevel)`, `usage(owner, minutes, who)` and `firstFit(holes, size)`: security, accounting and memory management | verified (content:lint and content:verify pass 2026-12-22; lesson 5 steps) |
| A1.3.4 | Polling compared with interrupt handling: frequency, overheads, power, predictability, latency, security | A | `bell-or-look` | `pollChecks(signal, interval)`, `pollDelay(signal, interval)` and `pollingCheaper(signal, interval, cost)`: count both sides | verified (content:lint and content:verify pass 2026-12-22; lesson 5 steps) |
| A2.4.1 | How well firewalls protect a network: filtering by whitelists, blacklists and rules, strengths, limitations, NAT | A | `port-guard` | `passBlacklist(blocked, ports)`, `passWhitelist(allowed, ports)` and `slipThrough(blocked, attacks)`: filter by port and count what a blacklist misses | verified (content:lint and content:verify pass 2026-12-22; lesson 5 steps) |
| A1.3.6 | Control systems: sensor, controller, actuator, feedback (HL) | A | `mill-governor` | `int[] govern(speed, target, gusts)`: a feedback loop that corrects half the error each step | verified |
| A1.3.7 | Control systems in real devices (HL) | A | `greenhouse-thermostat` | `mode(temperature, lastMode)` and `simulate(start, weather)`: heater, vent or hold, with a dead band | verified |
| A2.4.2 | Network vulnerabilities: SQL injection, XSS, weak passwords (HL) | A | `spot-the-attack` | `injection(input)`, `script(input)`, `weakPassword(password)`: recognise each attack | verified |
| A2.4.3 | Network countermeasures: input validation, encoding, password rules (HL) | A | `guard-the-gate` | `validName(name)`, `escape(text)`, `strongPassword(password)` | verified |
| A1.3.5 | Multitasking and sharing resources in the operating system: task scheduling, resource contention, deadlock (HL) | A | `tangled-tasks` | `contenders(wants, resource)`, `inDeadlock(waitsFor, task)` and `deadlockedCount(waitsFor)`: contention and a circle of waits | verified (content:lint and content:verify pass 2026-12-22; lesson 5 steps) |
| A1.4.1 | Compilers, interpreters, bytecode and just-in-time translation: error detection, translation time, portability, applicability (HL) | A | `translator-race` | `linesRun(lines, errorLine, compiler)`, `compiledTime(lines, runs)` and `interpretedTime(lines, runs)`: count both sides | verified (content:lint and content:verify pass 2026-12-22; lesson 5 steps) |

## Hedge Maze (16: 11 SL + 5 HL)

| Code | Concept (our words) | Existing objectives | Class | Gate challenge | The player writes | Status |
|---|---|---|---|---|---|---|
| A1.1.9 | The service types of cloud computing | A | `cloud-stack` | `customerLayers(service)`, `providerLayers(service)` and `chooseService(lowestNeeded)`: the layers each cloud service type leaves to the customer, and the service that fits the control needed | verified (content:lint and content:verify pass 2026-12-22; lesson 5 steps) |
| A2.1.1 | Purpose and traits of networks | A | `network-reach` | `networkKind(metres)`, `isVpn(encrypted, overPublic)` and `farthestKind(links)`: PAN, LAN or WAN from the reach, the VPN test and the kind of the longest link | verified (content:lint and content:verify pass 2026-12-22; lesson 5 steps) |
| A2.1.2 | Modern digital infrastructure: benefits and limits | A | `shared-nodes` | `centralWorks(up)`, `distributedWorks(up)` and `requestsHandled(up, perNode)`: a central and a distributed system when nodes fail, and the capacity left | verified (content:lint and content:verify pass 2026-12-22; lesson 5 steps) |
| A2.1.3 | What network devices do | A | `packet-path` | `layerOf(device)`, `switchPort(table, address)` and `firewallAllows(blocked, port)`: the TCP/IP layer of a device, a switch lookup and a firewall rule | verified (content:lint and content:verify pass 2026-12-22; lesson 5 steps) |
| A2.1.4 | Transport and application protocols | A | `packet-delivery` | `udpArrived(lost)`, `tcpSends(lost)`, `webPort(secure)` and `leaseAddress(taken)`: what UDP delivers, what TCP sends, the HTTP and HTTPS ports and a DHCP lease | verified (content:lint and content:verify pass 2026-12-22; lesson 5 steps) |
| A2.1.5 | The TCP/IP model (HL) | A | `layer-wrap` | `segments(bytes, size)`, `wireBytes(payload, headers)` and `nextExpected(arrived)`: segments, the header of each layer and the first missing segment | verified (content:lint and content:verify pass 2026-12-22; lesson 5 steps) |
| A2.2.1 | Network topologies and where they are used | A | `topology-pick` | `links(topology, nodes)`, `nodesLeft(topology, nodes)` and `bestFor(nodes, budget)`: links of a star, a mesh and a hybrid, the nodes left after a failure and the best fit for a budget | verified (content:lint and content:verify pass 2026-12-22; lesson 5 steps) |
| A2.2.2 | What servers do (HL) | none | A | `server-desk` | `lookup`, `leaseAddress`, `serversNeeded`: the address a name server finds, the address a DHCP server lends and the servers a load needs | verified (content:lint and content:verify pass 2026-12-22; lesson 5 steps) |
| A2.2.3 | Networking models compared | none | A | `share-the-load` | `busiestLoad`, `stillWorks`, `loadGap`: the busiest machine of each networking model, whether the service survives a failure and the gap between the models | verified (content:lint and content:verify pass 2026-12-22; lesson 5 steps) |
| A2.2.4 | Network segmentation | none | A | `split-the-network` | `subnetOf`, `broadcastReach`, `segmentSize`: the subnet of an address, the devices a broadcast reaches and the size of a segment | verified (content:lint and content:verify pass 2026-12-22; lesson 5 steps) |
| A2.3.1 | Kinds of IP addressing | none | A | `address-office` | `isPrivate`, `addressCount`, `natPort`: a private or public test, the number of addresses bits make and the public port a router gives a host | verified (content:lint and content:verify pass 2026-12-22; lesson 5 steps) |
| A2.3.2 | Media that carry data, compared | none | A | `pick-the-cable` | `signalLeft`, `repeatersNeeded`, `bestMedium`: the signal left after a distance, the repeaters a run needs and the medium with the best weighted score | verified (content:lint and content:verify pass 2026-12-22; lesson 5 steps) |
| A2.3.3 | Packet switching | none | A | `packet-post` | `packetOf`, `reassemble`, `firstMissing`: the packet that holds an item, the message rebuilt from packets that arrived out of order and the first packet that is missing | verified (content:lint and content:verify pass 2026-12-22; lesson 5 steps) |
| A2.3.4 | Static and dynamic routing (HL) | none | A | `route-planner` | `staticCost`, `dynamicCost`, `routersInformed`, `entriesToSet`: the cost of a static and of a dynamic route, the routers a change has reached and the entries a static network needs | verified (content:lint and content:verify pass 2026-12-22; lesson 5 steps) |
| B2.4.4 | Recursion: what it is, where it fits (fractals, tree traversal, quicksort), its costs (HL) | none | A | `hedge-cutter` | `cutCost(length)` and `layers(length)`: a hedge cut in half again and again (branching recursion) | verified |
| B2.4.5 | Write and trace simple recursive algorithms (HL) | `mastery-garden`, `recursive-factorial`, `recursive-power` | – | – | – | existing |

## Observatory (17: 4 SL + 13 HL)

The first thirteen and A4.4.1 are Java methods compared against reference numbers (AGENTS.md §5.8).

| Code | Concept (our words) | Class | Gate challenge | The player writes | Status |
|---|---|---|---|---|---|
| A4.1.1 | The types of machine learning and where they are used | A | `three-ways-to-learn` | `labelOf`, `countGroups`, `bestAction` | verified (content:lint and content:verify pass 2026-12-22; lesson 5 steps) |
| A4.1.2 | Hardware that machine learning needs | A | `pick-the-hardware` | `roundsNeeded`, `machinesNeeded`, `bestDevice` | verified (content:lint and content:verify pass 2026-12-22; lesson 5 steps) |
| A4.2.1 | Data cleaning: missing values, outliers, duplicates, rescaling (HL) | A | `clean-the-readings` | `clean`, `fillGaps`, `rescale` on sensor readings | verified |
| A4.2.2 | Feature selection (HL) | A | `pick-the-signal` | `score(rows, harvest, column)` and `bestFeature(rows, harvest)`: a filter method | verified |
| A4.2.3 | Dimensionality reduction and the curse of dimensionality (HL) | A | `shrink-the-table` | `merge(rows)` (pairs of columns averaged) and `gridCells(steps, features)` | verified |
| A4.3.1 | Linear regression (HL) | A | `crop-oracle` | `slope`, `intercept`, `predict` by least squares | verified |
| A4.3.2 | Classification: k-nearest neighbours, decision trees (HL) | A | `seed-sorter` | `classify(xs, ys, labels, qx, qy, k)`: k-NN vote | verified |
| A4.3.3 | Model evaluation and tuning: accuracy, precision, recall, F1 (HL) | A | `score-the-model` | `accuracy`, `precision`, `recall`, `f1` | verified |
| A4.3.4 | Clustering (HL) | A | `cluster-the-plots` | One k-means round: `assign(points, centres)` and `update(points, groups, k)` | verified |
| A4.3.5 | Association rules (HL) | A | `basket-rules` | `together(baskets, a, b)` and `confidence(baskets, a, b)` | verified |
| A4.3.6 | Reinforcement learning (HL) | A | `reward-trail` | `learn(old, reward, bestNext, rate, discount)`, `greedy(row)`, `choose(row, roll, explorePercent)` | verified |
| A4.3.7 | Genetic algorithms (HL) | A | `seed-breeder` | `fitness`, `crossover`, `mutate`, `fittest` | verified |
| A4.3.8 | Artificial neural networks: the perceptron (HL) | A | `frost-alarm` | `fire(inputs, weights, bias)` and `learn(inputs, weights, bias, wanted)` | verified |
| A4.3.9 | Convolutional networks: convolution and pooling (HL) | A | `field-scanner` | `convolve(field, kernel)` and `pool(map)` | verified |
| A4.3.10 | Model selection and comparison (HL) | A | `pick-the-model` | `error(actual, predicted)` and `pick(actual, predictions)` on held-out data | verified |
| A4.4.1 | Ethics of machine learning: bias in training data, fairness, accountability, transparency, consent, privacy, security, effect on society and the environment, harm in online communication | A | `fair-water` | `approvalRate(village, approved, group)`, `gap(village, approved)` and `isUnfair(village, approved, limit)`: the approval rate of each village, the gap and a flag | verified (content:lint and content:verify pass 2026-12-22; lesson 5 steps) |
| A4.4.2 | Ethics of computers in daily life | A | `review-the-rules` | `yearsToReview`, `countPervasive`, `accessGap` | verified (content:lint and content:verify pass 2026-12-22; lesson 5 steps) |

## Proof (2026-12-13, branch `claude/content-challenges-b6747d`)

Every heavy job ran behind the memory gate and the machine-wide lock; the real output is in `proof/content-first-pass/logs/`, and `proof/content-first-pass/README.md` maps each number to its log.

| State | Commit | `content:lint` | `content:verify` | Engine tests | Island line coverage | Lesson examples |
|---|---|---|---|---|---|---|
| Checkpoint: 33 existing + 38 single-file | `4fb3441` | 71 objectives, 0 problems | 71 objectives, 0 problems | 439 of 439 | harborwarehouse 98.9%, hedgemaze 87.5%, homefarm 95.8%, markettown 98.9%, observatory 95.9%, signallighthouse 95.1%, windmillworks 95.5% (bar: 80%) | 38 of 38 print exactly what the lesson shows |
| All: 33 existing + 52 new | this file's commit | 85 objectives, 0 problems | 85 objectives, 0 problems (125 s; 2 JVMs agree) | 438 of 439: `VisibleCallTests` fails on the 14 multi-file challenges (accepted, see the merge list) | not run (waits for the loader fix) | 52 of 52 |
| Merged into `m1-foundation` (2026-12-13) | `51bf3a7` | 85 objectives, 0 problems | 85 objectives, 0 problems (111 s; 1,218 verdicts agree between 2 JVMs) | 447 of 447 | clockworkworkshop 93.2%, harborwarehouse 95.0%, hedgemaze 87.5%, homefarm 95.8%, markettown 98.9%, observatory 95.9%, signallighthouse 95.1%, windmillworks 95.5% | 52 of 52 |

Each new challenge also has: a blind-solver answer in `variants/blind-solver/`, written from the lesson, starter and hints only, which passes all 50 seeds (52 of 52 solved; 0 hints used in every case); and a review record in `proof/content-first-pass/reviews/` (0 critical findings; every major finding fixed; the few minor ones left are listed in `proof/content-first-pass/README.md`).

## What the backend lane must do at merge

Done at the merge (2026-12-13, `51bf3a7`, one squashed commit: two proof files carried home-folder paths, now removed). The loader, Gate crash and recursion fixes landed first (`a0d5a4b`, `74b5c2c`, `1702777`). The in-JVM corpus keeps the three fixtures' no-registry wording, and the run-mode test asserts the real registry's wording. No test pins the objective count. The rows below are the record of what was asked.

| Item | Where | What |
|---|---|---|
| Engine tests cannot load a several-file program | `engine/test/farmbots/test/ContentTests.java` lines 46-56 (`program` reads only `Strategy.java`), `VisibleCallTests.java` line 220, `HarnessRuns.java` lines 33-38 | Load every `.java` file of the folder. Until then 1 of 439 engine tests fails, on the 14 multi-file ids (`crate-bag`, `chain-of-crates`, `crate-carousel`, `crate-ledger`, and the 10 Workshop ones); first failure text: `cannot find symbol` at `Strategy.java` line 6 of `crate-bag` (log `engine-test-all.log`) |
| Gate corpus expects "no feature registry" | `tests/engine/gate-corpus.test.mjs` line 191 with the fixtures `features-locked-without-registry`, `features-arraylist-auto-import-locked`, `features-iterate-list-locked` in `engine/test/farmbots/corpus/` | `growing-list` is the first content that unlocks a feature (`java.arraylist`), so the Gate now answers `ArrayList unlocks at Market Town, in the objective "The Growing List".` instead of `... feature java.arraylist is not unlocked yet`. 3 of 607 web tests fail (595 pass, 9 skipped; log `vitest-all.log`). Update the three expected messages, or run those fixtures against an empty registry. This is true on the checkpoint commit too |
| Gate crash | `engine/src/farmbots/verify/FeatureDetector.java`, `visitNewClass`, lines 180-183 | `new Generic<T>(arguments)` throws a NullPointerException in the Gate (the scanner's path is null after `scanChildren`). Content works around it; a player would hit it |
| Recursion rule | `engine/src/farmbots/verify/StructureRules.java`, `recursion()` | Accept a recursive method reachable from the named one (section "How each challenge holds a player to its concept") |
| Tests that count objectives or islands | none found | No test pins 33: `ContentTests` and `ContentToolTests` assert on the 3 exemplars and on registry-size equality; `VisibleCallTests` printed `objectives=71 methodChallenges=59` on the checkpoint; `STEP_OBJECTIVES = 33` in `scripts/content/verify.mjs` only feeds a printed projection |
| Engine hash | generated | Changes with any content edit, as the backend lane said: `13af2e422aafe384` on this branch's tip. Nothing to hand-edit |
| Golden snapshot | `runner/snapshot.json` | No re-record: it holds only the JDK runtime; the jar is uploaded per run |
| Feature unlocks | `spec.json` of `growing-list`, `manifest-match`, `pigeonhole-prices` | `java.arraylist`, `java.hashset`, `java.hashmap` are now unlocked by content, in that order; the unlock registry work (universe brief U6) should take these as given |
| Catalog size | `lib/content/catalog.generated.json` (generated) | 421,906 bytes with 85 objectives (77,025 with 33); 104,950 bytes gzipped. The new lessons are whole lessons (need N7) |
| New engine packages | `engine/src/farmbots/islands/` | 5 new folders (`harborwarehouse`, `clockworkworkshop`, `signallighthouse`, `windmillworks`, `observatory`) and 1 new class in `hedgemaze`; 52 new classes, no existing engine file changed |

## Open items for whoever resumes the lane

1. Done at the merge: engine tests and coverage ran on all 85 (`clockworkworkshop` 93.2%; the four multi-file Harbor classes are inside `harborwarehouse`, 95.0%).
2. Done at the merge: both content changes in "To restore after engine fixes" (in `51bf3a7`). Each Hedge Maze starter now fails with `gate:requires-recursion`, as `hedge-cutter` already did.
3. Archive Tower's 15 concepts stay class B (needs N1 and N2).
4. The two blind-solver cases that had seen the hints (`safe-reading`, `bug-hunt`) were redone on 2026-12-13 with the hints withheld: both solved with 0 hints, and both answers pass verify. Nothing left to redo.
5. Done: the founder approved the six Home Farm thinking-topic challenges on 2026-12-13 ("All six fit (rec)"): `safe-reading`, `bug-hunt`, `field-setup`, `hay-pyramid`, `follow-the-chart`, `test-the-packer`. She may still change their wording or difficulty after playing them.
6. Deeper pass, per challenge: the "open" rows of "How each challenge holds a player to its concept" (a rule that requires a symbol, a visibility rule, an `abstract` rule), fakes for every check, drills, and worked solutions.
7. Rules learned the hard way, for the next author: a harness-called method cannot be named `run`; a checks class may hold no array in a static field (use `List.of`); a worked example with several files may sit in one code block with `// File: Name.java` lines.

## Class B needs

| Need | For | What must exist first |
|---|---|---|
| N1 File sandbox | B2.5.1 | (1) A per-case virtual folder in the engine (AGENTS.md §5.3 names "the Archive's virtual folder"; nothing implements it). (2) Gate allowlist rules that open `java.util.Scanner`, `java.io.FileReader`, `BufferedReader`, `FileWriter` and `IOException` for that folder only: today every `java.io` type and `Scanner` is denied (`engine/src/farmbots/verify/AllowList.java`; corpus fixtures `io-file`, `io-scanner`). (3) A way for a hidden case to put files in the folder and for a check to read what the player wrote (a `Plot` or `Call` data kind and a `CaseState` reader) |
| N2 SQL runtime and SQL content format | A3.1.1, A3.2.1 to A3.2.7, A3.3.1 to A3.3.6 (14 codes) | (1) The in-browser SQL runtime of AGENTS.md §5.7 (`lib/runtimes/sql`, pinned sql.js in a worker); it does not exist. (2) A content format for a SQL challenge: schema and seed rows, 3 seeded variants, a reference query or table design, result-set comparison. `spec.json` today describes only Java programs and a Java checks class. (3) `content:gen`, `content:lint` and `content:verify` support for that format |

Not blockers for class A, but found on the way:

| Item | Note |
|---|---|
| N3 Circuit board | AGENTS.md §5.7's in-browser gate simulator does not exist. A1.2.3 to A1.2.5 are covered by Java forms instead |
| N4 Read-only files | `readOnly` reaches the catalog, but nothing on the server replaces a read-only starter file with its canonical content yet (AGENTS.md §5.5). Workshop and Harbor HL drivers rely on it in the deeper pass; hidden tests pass or fail the same either way |
| N5 Machines | The universe brief's machines (Crate Stacker, Dock Queue, Assembly Bench, Signal Lamp, Mill Governor, Hedge Cutter, Crop Oracle) are new engine APIs. The first-pass challenges carry those names but are method-graded and use no machine API |
| N6 Verify budget | `content:verify` gates a whole-repo run at 5 minutes and projects to 33 objectives (`scripts/content/verify.mjs`). With 85 objectives the whole-repo budget needs a new number; per-island runs are not gated |
| N7 Lesson size | Each new `lesson.md` holds the code's full lesson (STYLE.md §3, §11 Q5), and `content:gen` copies it into the catalog's `briefing` field, which the app bundles |

## Order in each island

New challenges are appended to the end of each island's `objectives` list (coordinator ruling 2026-12-13; the six Home Farm thinking topics come "after the coding basics", founder ruling the same day). Every new concept has one challenge, so it is that concept's gate from the start. Feature unlocks added: `java.arraylist` (`growing-list`), `java.hashset` (`manifest-match`) and `java.hashmap` (`pigeonhole-prices`), in that order, because `HashMap.keySet()` returns a `Set`.

Order of the new entries inside each island: Home Farm `safe-reading`, `bug-hunt`, `field-setup`, `hay-pyramid`, `follow-the-chart`, `test-the-packer`; Market Town `growing-list`, `count-the-steps`; Clockwork Workshop `wind-up-carts`, `assembly-bench`, `blueprint-gear`, `serial-numbers`, `pressure-tank`, `machine-family`, `tool-rack`, `panel-shop`, `shared-depot`, `pattern-bench`; Harbor Warehouse `crate-stacker`, `dock-queue`, `crate-bag`, `chain-of-crates`, `crate-carousel`, `crate-ledger`, `manifest-match`, `pigeonhole-prices`; Signal Lighthouse, Windmill Works and Observatory in the order of their tables above; Hedge Maze `hedge-cutter` last.

### Gate order of existing entries (founder ruling 2026-12-13: the gate is the challenge the lesson teaches)

The first challenge of a concept in list order is its gate. The ruling moves two existing entries; each move is its own commit, and nothing else in those lists changes.

| Island | Concept | Move | Why |
|---|---|---|---|
| Market Town | B2.4.2 | `fast-market` before `find-the-crop` | The binary-search lesson (universe brief script B) teaches toward `fast-market` |
| Hedge Maze | B2.4.5 | `recursive-factorial` before `mastery-garden` | The recursion lesson (script C) teaches toward `recursive-factorial` |

## How each challenge holds a player to its concept

One line per new challenge: the realistic way to pass without the concept, and what closes it. "Rule" means a structure rule in `spec.json` with a fake that proves it; "cases" means the design of the hidden cases; "open" means a route remains in the first pass, with what would close it.

| Challenge | Passing without the concept | Closed by |
|---|---|---|
| `safe-reading` | Test every character by hand before parsing, so nothing is ever thrown | Open: it is longer than try/catch and is honest input checking; no rule can require a `try` today |
| `bug-hunt` | Rewrite the method from nothing | Open by design: the result is the same repaired method; the pinned rows are the two planted bugs |
| `field-setup` | One long formula | Cases: the three part-methods are each called and judged on their own |
| `hay-pyramid` | Type in the table of examples | Cases: random sizes up to 200 layers and 20,000 bales |
| `follow-the-chart` | Guess from the three examples | Cases: every moisture 0 to 99 can come up, and the pinned rows sit on both decisions |
| `test-the-packer` | One lucky test, or tests for one pack size | Cases: 7 buggy packers, each wrong only at its own edge; pack size is random 2 to 9 |
| `growing-list` | Count first, then fill an array | Open: that is the static side of the comparison the lesson teaches (it ships as a variant) |
| `count-the-steps` | Run the loops and count | Cases: n = 1,000,000 makes the pair loop far too slow, and pinned sizes above 46,341 overflow an `int` |
| `crate-stacker`, `dock-queue` | A library stack or queue | Gate: no library stack, queue or deque type is on the allowlist |
| `crate-bag` | Any store at all | By design: the driver uses only the four operations; that the inside is free is the lesson |
| `chain-of-crates`, `crate-carousel` | Copy the nodes to an array and rebuild | Open: relinking is shorter; the driver walks the links (both ways for the ring), so every link must be right |
| `crate-ledger` | Keep a sorted list | Cases: the tree is read back in pre-order, so its shape must be the search tree's, two-children removal included |
| `manifest-match`, `pigeonhole-prices` | Loops over the arrays with no `HashSet` or `HashMap` | Open: hidden cases cannot tell. Needs an engine rule that requires a symbol (the opposite of `forbidsSymbol`). `bucket` is closed: `hashCode` is refused by the Gate |
| `wind-up-carts` | One shared pair of numbers | Cases: two carts are driven in one run; shared state fails the pinned row where only one cart moves |
| `blueprint-gear`, `assembly-bench` | None: the driver calls each member | The driver compiles only against the members the lesson lists |
| `serial-numbers` | Make everything static, or nothing | Cases: a static serial gives every robot the same number; a non-static count does not compile against `Robot.built()` |
| `pressure-tank` | Public fields, no guard | Cases: over-fill, over-drain and negative amounts are pinned. Open: nothing checks that the fields are private (needs a visibility rule) |
| `machine-family`, `tool-rack` | Test the kind and branch | By design: the driver is fixed and calls through the parent type, so only an override can change the result |
| `panel-shop` | A plain parent class | Open: nothing checks `abstract` (needs a rule); the shared `paintCost` must still call each subclass's `area` |
| `shared-depot` | Give each loader its own depot, or share one meter | Cases: two loaders on one depot; the pinned rows separate both mistakes |
| `pattern-bench` | A new registry per call; one gadget class; tell only the first listener | Cases: two names must reach one registry; prices differ by kind; listeners join at different times |
| `ones-and-zeros`, `signal-codes` | `Integer.toBinaryString`, `Integer.parseInt(text, 2)` and their relatives | Rule: `forbidsSymbol` on those members of `Integer` and `Long`, with the fake `library-call` |
| `signal-lamp` | None: the Boolean expression is the gate | Cases: every input row is always judged |
| `truth-board` | Type in tables | Cases: 36 gate pairs can come up; the loop is shorter than 36 tables |
| `wire-it-up` | Return anything | Cases: the checks run the wiring list on every input and accept only AND, OR and NOT gates, 6 at most |
| `squeeze-the-sacks`, `mill-schedule`, `mill-governor`, `greenhouse-thermostat` | None found: the algorithm is the answer | Cases: random inputs plus pinned edges (runs of 10 or more, time slices, odd negative errors, both band edges) |
| `millers-cipher` | `Math.pow` for the sealed number | Cases: keys up to 395 overflow a `double`'s exact range, so only repeated multiply-and-remainder is right |
| `spot-the-attack`, `guard-the-gate` | None: `indexOf`, `replace` and character tests are the intended tools | Cases: pinned look-alikes (one dash, `script` with no bracket, 12 against 13 characters) |
| `hedge-cutter` | A loop with a to-do list of pieces | Rule: `requiresRecursion` on both methods, with the fake `loop-instead` (a plain loop, no self-call). Fake to add with the run-time check: a self-call hidden in a branch that never runs (the static rule passes it today) |
| The 13 Observatory challenges | None found: each method is the algorithm itself; no ML or statistics library is on the allowlist | Cases: random data against reference numbers, with pinned ties and rounding cases |

The three existing recursion objectives (`recursive-factorial`, `mastery-garden`, `recursive-power`) do not get `requiresRecursion` yet (coordinator ruling 2026-12-13): the rule passes only when the named method itself lies on a call cycle (`engine/src/farmbots/verify/StructureRules.java`, `recursion()`), so a method that calls a recursing helper is refused. The backend lane is asked to widen the rule to "a recursive method reachable from the named one". When that is merged here, each of the three gets the rule and a plain-loop fake, in one commit of its own.

Test cases the widened rule must accept (correct solutions that ship today as variants, each with the graded method calling a helper that recurses on itself):

| Objective | Variant | Graded method → recursing helper |
|---|---|---|
| `recursive-factorial` | `accumulator` | `factorial` → `multiply` |
| `recursive-factorial` | `count-up` | `factorial` → `product` |
| `mastery-garden` | `accumulator` | `sumTo` → `addUp` |
| `mastery-garden` | `count-up` | `sumTo` → `addFrom` |
| `recursive-power` | `accumulator` | `power` → `multiply` |

## To restore after engine fixes

All three done at the merge, 2026-12-13.

| When | What |
|---|---|
| After the Gate fix for `new Generic<T>(arguments)` (it crashes today: `FeatureDetector.visitNewClass` loses the scanner's path after scanning the type arguments) | `manifest-match`: put the copy constructor back, `new HashSet<Integer>(other)`, in `variants/set-operations` and in the lesson's "Watch out" line, which today build an empty set and `addAll` instead |
| After `requiresRecursion` accepts a recursive method reachable from the named one | Add the rule and a plain-loop fake to `recursive-factorial`, `mastery-garden` and `recursive-power`, one commit |
| After the engine tests load every file of a program (`ContentTests.program`, `VisibleCallTests` line 220, `HarnessRuns.harness`) | Nothing in content; the 14 multi-file challenges then stop failing that one test path |

## Launch toys: what each topic's machine or crop needs from the engine

Founder ruling 2026-12-13: all 10 crops and all 14 machines are in the launch. The first-pass challenges below are method-graded and need none of this; the rows say what the engine needs before the toy itself can appear in a challenge or on the farm. The API shapes are proposals for the backend lane to size, not decisions.

| Toy (universe brief §4) | Topic and challenge | Engine need (proposal) |
|---|---|---|
| U-M08 Crate Stacker | B2.2.3 `crate-stacker` | An API object `Stacker` from `farm.stacker()`: `push(int crate)`, `int pop()`, `int peek()`, `boolean isEmpty()`, each call 1 tick and counted; a plot seed for the arriving crates; a `CaseState` reader for the order crates left in; replay frames `push` and `pop` |
| U-M09 Dock Queue | B2.2.4 `dock-queue` | An API object `Dock` from `farm.dock()`: `enqueue(int boat)`, `int dequeue()`, `int front()`, `boolean isEmpty()`, counted; plot seed for arrivals; `CaseState` reader for the serving order; replay frames |
| U-M10 Assembly Bench | B3.1.4 `assembly-bench` | A way for the harness to build objects of a player class and hand each one an engine object: a `Call` argument kind for "a new instance of player type T", and more than one drone per plot (one per tractor) with per-drone frames |
| U-M11 Signal Lamp | A1.2.3 `signal-lamp` | Either the in-browser gate simulator (N3), or an API object `Lamp` with sensor reads `dark()`, `ship()`, `fog()` and `light(boolean on)`, a `CaseState` reader of the lamp state per tick, and a replay frame |
| U-M12 Mill Governor | A1.3.6 `mill-governor` | An API object `Governor`: `int speed()` (sensor), `void adjust(int change)` (actuator), with the engine applying a seeded gust each tick; a `CaseState` reader of the speed history; replay frames |
| U-M13 Hedge Cutter | B2.4.4 `hedge-cutter` | A maze plot: a hedge grid the player reads tile by tile and a `cut(x, y)` action that costs ticks; `CaseState` reader of the cut tiles; the run-time recursion proof the backend already plans |
| U-M14 Crop Oracle | A4.3.1 `crop-oracle` | A data kind for past seasons (two parallel series, today's `farm.prices()` and `farm.moisture()` could carry it) and an `oracle.predict(double)` call the checks read back |
| U-K09 Clover | B4.1.6 `pigeonhole-prices` | A `Crop` constant with its grow ticks, and the companion rule (a clover next to a crop adds to its pay) in the persistent-farm scoring; a name-to-partner table the player can read |
| U-K10 Merging gourd | B2.4.5 (gate challenge of the recursion lesson) | A `Crop` constant and the merge rule (neighbouring gourds become one worth the sum) in the world simulation, with a frame for a merge |

The Home Farm and Market Town toys (U-M01 to U-M05, U-K05 to U-K08) belong to existing objectives and are already on the backend lane's list (universe brief §12, U5 and U11).
