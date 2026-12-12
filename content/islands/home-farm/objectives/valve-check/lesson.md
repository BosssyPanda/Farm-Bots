# Valve Check

The irrigation valve runs in cycles of 5 ticks. The farm calls your three methods with different ticks, from 0 up to 999. Each method has one line to finish: you fill in the line after return.

- remainder: how many ticks into the current cycle the valve is. At tick 17 that is 2.
- cycles: how many full cycles have passed. At tick 17 that is 3.
- isEven: true when the tick is even. isEven(17) is false.

Lesson: [Variables and types](lesson:B2.1.1)
