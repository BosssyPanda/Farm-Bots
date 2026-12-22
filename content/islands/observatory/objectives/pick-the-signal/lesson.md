# Pick the Signal

The Observatory keeps a table of past seasons: one row per season, one column per feature (rain, sun, wind, and so on). Every value is 0 to 100. The list harvest holds each season's harvest, also 0 to 100. The table has 4 to 8 seasons and 2 to 5 features.

- score: how strongly one column moves with the harvest. With n seasons, x the column's values and y the harvests, the score is n * (sum of x * y) - (sum of x) * (sum of y). If that is negative, return it as a positive number: a feature that falls as the harvest rises is just as useful. Use long sums. For rows {{1}, {2}, {3}} and harvest {2, 4, 6}, column 0: n = 3, sum of x * y = 28, sum of x = 6, sum of y = 12, so the score is 3 * 28 - 6 * 12 = 12.
- bestFeature: return the column with the largest score. When 2 columns tie, return the lower column number.

The code you start with returns 0 from both methods. Make them find the signal.

## Lesson: Choosing features (A4.2.2)

### Why here

The Observatory measures many things each season, and not all of them help. Bossy wants the few that predict the harvest.

### Explain

A **feature** is one measured column of the data, such as rain or sun. More features are not always better. A useless or repeated feature slows training, adds noise and can cause **overfitting**: the model learns the quirks of the past data and then predicts new data badly.

**Feature selection** keeps the informative features and drops the rest. There are 3 families of methods:

- **Filter methods** score each feature on its own against the target, then keep the best scores. This challenge is a filter.
- **Wrapper methods** train a model on different subsets of features and keep the subset that works best. They are slower, but they see how features work together.
- **Embedded methods** let the model choose while it trains, so selection is part of learning.

A filter score needs one number per feature. A good score is big when the feature and the target move together, in either direction.

### Worked example

```java
public class Example {
    public static void main(String[] args) {
        int[] sun = {5, 7, 6, 9, 8};
        int[] melons = {10, 14, 11, 18, 20};
        int together = 0;
        for (int i = 1; i < sun.length; i++) {
            boolean sunUp = sun[i] > sun[i - 1];
            boolean melonsUp = melons[i] > melons[i - 1];
            if (sunUp == melonsUp) {
                together++;
            }
            System.out.println("season " + i + ": " + (sunUp == melonsUp));
        }
        System.out.println("moved together " + together + " of " + (sun.length - 1));
    }
}
```

Output:

```text
season 1: true
season 2: true
season 3: true
season 4: false
moved together 3 of 4
```

### Walk through it

| Season | sun change | melons change | same direction? |
|---|---|---|---|
| 1 | 5 to 7, up | 10 to 14, up | true |
| 2 | 7 to 6, down | 14 to 11, down | true |
| 3 | 6 to 9, up | 11 to 18, up | true |
| 4 | 9 to 8, down | 18 to 20, up | false |

This filter counts how often a feature and the target rose or fell together. Sun matched the melons in 3 of 4 seasons, so it is a decent signal. A feature that scored 4 of 4 would be even better. The same idea works with a different score.

### Watch out

- Do not pick a feature just because its numbers are big: look at how it moves with the harvest. (This simple score also grows with the column's spread; real filter methods often use correlation, which removes that.)
- A negative score is still a signal. Flip the sign, do not ignore it.
- On a tie, keep the lower column. Replace the best only when a score is strictly larger.
