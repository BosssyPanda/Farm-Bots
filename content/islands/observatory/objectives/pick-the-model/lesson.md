# Pick the Model

Several models each predicted the harvest of the same plots. The plots were held back: no model was trained on them. The farm calls your 2 methods.

- error: return the sum of squared differences. Add up (actual[i] - predicted[i]) squared for every plot. error({10, 20}, {12, 17}) is 4 + 9 = 13. The result is a long.
- pick: each row of predictions is one model's guesses for the plots in actual. Return the index of the model with the smallest error. A tie goes to the lowest index. pick({10, 20}, {{12, 17}, {10, 22}}) is 1, because model 0 has error 13 and model 1 has error 4.

There are 3 to 8 plots and 2 to 4 models, and every value is from 0 to 100. Squaring means one big miss can cost more than several small ones.

The code you start with returns 0 from both methods, so it always picks the first model.

## Lesson: Choosing between models (A4.3.10)

### Why here

The observatory has several ways to predict the harvest. Bossy has to choose one, and the choice must rest on numbers, not on which model sounds clever.

### Explain

No one model is best for every job. To compare models fairly, test them on **held-out data**: plots they have not seen. A model scored on its own **training data** looks better than it is.

2 problems show up when a model is too simple or too flexible:

- A model **underfits** when it is too simple to catch the pattern. It misses on training data and on new data.
- A model **overfits** when it is so flexible that it learns the noise in the training data. It scores well on training data and badly on held-out data.

Choose by the problem and by the data:

- The problem: do you predict a number or a class, and how complex is the pattern?
- The data: how much is there, and what kind is it?
- Also weigh speed and how easy the model is to explain to a farmer.
- Keep some data back as a test set. For classes, count how many the model got right (accuracy).

Then compare the error on held-out data. **Squared error** adds up each miss multiplied by itself, so a big miss counts far more than a small one. Another choice, absolute error, adds up the misses as they are. The 2 can disagree about which model is best.

### Worked example

```java
public class Example {
    static int miss(int[] actual, int[] guess) {
        int total = 0;
        for (int i = 0; i < actual.length; i++) {
            total = total + Math.abs(actual[i] - guess[i]);
        }
        return total;
    }

    public static void main(String[] args) {
        int[] actual = {20, 30, 40, 50};
        int[] modelA = {22, 28, 43, 47};
        int[] modelB = {21, 30, 40, 56};
        int a = miss(actual, modelA);
        int b = miss(actual, modelB);
        System.out.println("model A misses by " + a);
        System.out.println("model B misses by " + b);
        if (b < a) {
            System.out.println("model B wins");
        } else {
            System.out.println("model A wins");
        }
    }
}
```

Output:

```text
model A misses by 10
model B misses by 7
model B wins
```

### Walk through it

| Plot | Actual | Model A | A misses by | Model B | B misses by |
|---|---|---|---|---|---|
| 0 | 20 | 22 | 2 | 21 | 1 |
| 1 | 30 | 28 | 2 | 30 | 0 |
| 2 | 40 | 43 | 3 | 40 | 0 |
| 3 | 50 | 47 | 3 | 56 | 6 |
| Total | | | 10 | | 7 |

By total absolute miss, B wins, 7 against 10. Now square each miss: A gets 4 + 4 + 9 + 9 = 26, and B gets 1 + 0 + 0 + 36 = 37. On squared error, A wins. The measure you pick changes the winner.

### Watch out

- Square each difference before you add it. Adding the plain differences lets a high miss cancel a low one.
- Keep the total in a long, and break ties toward the lowest index by replacing the best model only on a strictly smaller error.
- A model with the smaller total miss can still lose on squared error, so do not shortcut with absolute values.
