# Basket Rules

Each row of baskets is one market basket: the item numbers in it, from 1 to 6, with no repeats inside a basket. The farm calls two methods with two different items a and b.

- together: return how many baskets hold both item a and item b.
- confidence: look at the baskets that hold a. Return the percentage of them that also hold b, as a whole number with the fraction dropped: together * 100 / (baskets that hold a). At least one basket holds a.
- Example with baskets {{1, 2}, {1, 3}, {1, 2, 3}, {2}}: together(baskets, 1, 2) is 2. Three baskets hold item 1 and two of them hold item 2, so confidence(baskets, 1, 2) is 66.

The starter returns 0 from both methods.

## Lesson: Rules from baskets (A4.3.5)

### Why here

The market sells many things at once. Bossy wants to know which goods people buy together, so the stalls can stand side by side.

### Explain

**Association rule mining** looks through many records for rules of the form "if a is there, then often b is there too". Each record is a basket of items.

Two numbers describe a rule:

- **Support** is how often the items appear together. It is the count of baskets that hold both, or that count as a share of all baskets.
- **Confidence** is how often b is there when a is there. It is the baskets with both, divided by the baskets with a.

A rule runs one way only. "Baskets with a also hold b" can be true while "baskets with b also hold a" is false. If a is in 2 baskets and b is in 5, and the 2 baskets with a both hold b, then a to b has full confidence, but b to a does not.

A strong rule is not a **cause**. Shoppers who buy umbrellas may also buy boots, but the umbrella did not make them buy boots. It was the rain.

Shops use these rules for shelf layouts and for recommendations. Analysts use them to spot patterns in reports, such as problems that often turn up together.

### Worked example

```java
public class Example {
    public static void main(String[] args) {
        int[][] baskets = {{1, 2}, {2, 3}, {2}, {1, 2, 3}, {3}};
        for (int item = 1; item <= 3; item++) {
            int total = 0;
            for (int b = 0; b < baskets.length; b++) {
                for (int j = 0; j < baskets[b].length; j++) {
                    if (baskets[b][j] == item) {
                        total++;
                    }
                }
            }
            System.out.println("item " + item + " is in " + total + " baskets");
        }
    }
}
```

Output:

```text
item 1 is in 2 baskets
item 2 is in 4 baskets
item 3 is in 3 baskets
```

### Walk through it

| Basket | Holds 1? | Holds 2? | Holds 3? |
|---|---|---|---|
| {1, 2} | yes | yes | no |
| {2, 3} | no | yes | yes |
| {2} | no | yes | no |
| {1, 2, 3} | yes | yes | yes |
| {3} | no | no | yes |
| Total | 2 | 4 | 3 |

The outer loop takes one item at a time. For that item, the inner loops look at every basket and every place in it. Items do not repeat inside a basket, so each basket adds at most 1 to the total. Counting one item is the first step toward counting two items together.

### Watch out
- Test the item against every entry of the row. A basket that holds the item in its last place still holds it.
- For confidence, divide by the baskets that hold a, not by all baskets.
- Multiply by 100 before you divide. Dividing first gives 0 or 1 in whole numbers, not a percentage.
