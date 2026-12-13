# Fast Market

The price board lists every price on sale, from lowest to highest, and no two prices are the same. Your method foundIndex gets the board, prices, and the price to look for, target.

Return the index of target on the board, or -1 if the board does not list it. Each probe takes time, so the market allows only a few:

- 1 price: 1 probe
- 2 or 3 prices: 2 probes
- 4 to 7 prices: 3 probes
- 8 to 15 prices: 4 probes
- 16 to 31 prices: 5 probes

The starter reads every price in turn. It finds the right answer, but it is too slow on a big board.

Lesson: [Searching](lesson:B2.4.2)
