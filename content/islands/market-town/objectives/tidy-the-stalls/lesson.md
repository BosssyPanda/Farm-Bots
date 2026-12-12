# Tidy the Stalls

The stalls stand in a row, and their prices are all over the place. Your method tidy gets prices, the row of stall prices. Put the prices in order from lowest to highest.

You cannot read a price: you can only compare two stalls and swap two stalls. Swap only neighbours, stall i and stall i + 1, and only when the left price is higher.

Two stalls are out of order when the higher price stands to the left of the lower one. Each swap of two neighbours that are out of order fixes exactly one such pair. So sorting the row takes exactly one swap for each pair that starts out of order, and the farm counts your swaps.

Lesson: [Sorting](lesson:B2.4.3)
