# Score the Model

The observatory has a model that looks at each plot and says diseased (1) or healthy (0). actual[i] is what plot i really was, and predicted[i] is what the model said. The farm calls four methods with the same two lists. Each returns a double.

- accuracy: the share of plots the model got right, (TP + TN) / n.
- precision: TP / (TP + FP). Of the plots flagged diseased, the share that really were.
- recall: TP / (TP + FN). Of the plots that really were diseased, the share the model found.
- f1: 2 * precision * recall / (precision + recall).

Here n is the number of plots (4 to 12 in the tests). TP is a plot that is 1 and was predicted 1, FP is 0 and predicted 1, FN is 1 and predicted 0, and TN is 0 and predicted 0. Example: actual {1, 1, 0, 0} and predicted {1, 0, 1, 0} give 0.5 for all four methods. Every test has at least one plot that is diseased and was predicted diseased, so you never divide by 0.

The starter returns 0.0 from every method.

## Lesson: Scoring a model (A4.3.3)

### Why here

A model that guesses is useless to the farm. Bossy needs a number that says how far to trust each prediction, and which kind of mistake the model makes.

### Explain

Each prediction falls into one of four outcomes. A table that counts them is a **confusion matrix**.

| | Predicted 1 | Predicted 0 |
|---|---|---|
| Actually 1 | true positive (TP) | false negative (FN) |
| Actually 0 | false positive (FP) | true negative (TN) |

Four scores come from these counts:

- **Accuracy** is the share of all predictions that were right. It misleads when one class is rare: a model that always says healthy is right 95 times in 100 if only 5 plots are sick, yet it finds none.
- **Precision** asks: of the plots the model flagged, how many were right?
- **Recall** asks: of the real cases, how many did the model find?
- **F1** is one number that balances precision and recall. It is high only when both are high.

A **hyperparameter** is a setting you choose before training, such as k in k-nearest neighbours or the depth of a decision tree. **Tuning** means trying several settings and keeping the one that scores best on data held back from training. Scoring on the training data itself would flatter the model.

**Overfitting** means the model learned the noise in the training data, so it scores well there and badly on new data. **Underfitting** means the model is too simple to see the pattern at all.

A poor setting hurts the score. A tiny k overfits and a huge k underfits. Tuning looks for the setting between.

### Worked example

```java
public class Example {
    public static void main(String[] args) {
        int[] actual = {1, 0, 1, 1, 0, 0};
        int[] predicted = {1, 1, 0, 1, 0, 0};
        int tp = 0;
        int fp = 0;
        int fn = 0;
        int tn = 0;
        for (int i = 0; i < actual.length; i++) {
            if (actual[i] == 1 && predicted[i] == 1) {
                tp++;
            } else if (actual[i] == 0 && predicted[i] == 1) {
                fp++;
            } else if (actual[i] == 1 && predicted[i] == 0) {
                fn++;
            } else {
                tn++;
            }
        }
        System.out.println("TP " + tp);
        System.out.println("FP " + fp);
        System.out.println("FN " + fn);
        System.out.println("TN " + tn);
    }
}
```

Output:

```text
TP 2
FP 1
FN 1
TN 2
```

### Walk through it

| i | actual | predicted | Outcome |
|---|---|---|---|
| 0 | 1 | 1 | TP |
| 1 | 0 | 1 | FP |
| 2 | 1 | 0 | FN |
| 3 | 1 | 1 | TP |
| 4 | 0 | 0 | TN |
| 5 | 0 | 0 | TN |

Each plot lands in exactly one branch, so the four counts add up to 6.

### Watch out
- Dividing two ints drops the fraction: 2 / 3 is 0. Cast one side to double first, as in (double) tp / (tp + fp).
- Precision and recall have different bottoms: precision divides by TP + FP, recall by TP + FN.
- A high accuracy alone does not make a model good when one class is rare.
