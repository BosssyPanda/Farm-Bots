# Threshold Count

The drones' battery levels come in an int[] array, each from 0 to 100. A level below 50 needs charging. A level of 50 or more is charged. Write three methods. The farm calls them with a different list each time, from 1 level up to 12.

- needCharge(levels) returns how many levels are below 50.
- chargedTotal(levels) returns the levels of 50 or more, added together.
- allCharged(levels) returns true when no level is below 50, and false when at least one is.

Lesson: [Arrays](lesson:B2.2.2)
