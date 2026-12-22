# Seed Sorter

The observatory keeps records of seeds it has already tested. Known seed i sits at (xs[i], ys[i]), its size and its weight, and carries labels[i]: 0 for a weed, 1 for a crop. The farm calls two methods.

- distance: return the squared distance between two points: (x1 - x2) times itself plus (y1 - y2) times itself. distance(1, 2, 4, 6) is 25.
- classify: the new seed sits at (qx, qy). Find the k known seeds nearest to it, by squared distance. When two seeds are equally near, the one with the lower index counts as nearer. Return the label that most of those k seeds carry. k is odd, so there is never a tie in the vote, and k is never more than the number of known seeds.
- Example: with xs {4, 7, 8}, ys {0, 0, 0}, labels {0, 1, 1} and a new seed at (5, 0), classify with k 1 is 0 (the nearest seed is a weed) and with k 3 it is 1 (two of the three are crops).

The starter returns 0 from both methods, so it calls every seed a weed and every distance zero.

## Lesson: Sorting things into classes (A4.3.2)

### Why here

Bossy wants every new seed marked as a weed or a crop before it is planted. The observatory has many seeds that were sorted by hand. A program can learn from those.

### Explain

**Classification** is a task where a program predicts a category, such as weed or crop, for a new item. A category is a **discrete** outcome: one value from a short list, not a number on a scale.

The program learns from **labelled data**: items whose right category is already known.

Learning from labelled data is called **supervised learning**. The labels guide what the program learns. Classification is a supervised task.

One simple method is **k-nearest neighbours**:

- Treat each item as a point, here (size, weight).
- Measure the distance from the new item to every known item.
- Take the k closest known items. Their labels vote.
- The new item gets the label that most of them carry.

The squared distance is enough for comparing, because the nearest seed has the smallest squared distance too. It also needs no square root.

Choosing k matters. A k of 1 follows one single seed, even if that seed was a mistake. A very large k blurs the classes, because far away seeds join the vote.

A **decision tree** is another method. It asks one question at a time, such as "is the size above 6?". Each answer leads to the next question or to a **leaf**, which holds a class. A tree of two questions has at most four leaves. A decision tree is built from labelled data. It can suggest a diagnosis from a patient's symptoms. K-NN can recommend films by finding users with similar tastes.

### Worked example

```java
public class Example {
    public static String ripeness(int firmness, int sweetness) {
        if (firmness > 6) {
            return "unripe";
        }
        if (sweetness > 5) {
            return "ripe";
        }
        return "unripe";
    }

    public static void main(String[] args) {
        System.out.println("hard green fruit: " + ripeness(8, 2));
        System.out.println("soft sweet fruit: " + ripeness(4, 8));
        System.out.println("soft sour fruit: " + ripeness(5, 3));
    }
}
```

Output:

```text
hard green fruit: unripe
soft sweet fruit: ripe
soft sour fruit: unripe
```

### Walk through it

| Fruit | Question 1: firmness above 6? | Question 2: sweetness above 5? | Class |
|---|---|---|---|
| (8, 2) | yes | not asked | unripe |
| (4, 8) | no | yes | ripe |
| (5, 3) | no | no | unripe |

This is a decision tree written with if statements. The first question splits the fruits, and only the soft ones reach the second question.

### Watch out
- Compare squared distances with squared distances. Do not mix one squared value with one plain distance.
- When you pick the nearest seed again for the next round, skip the seeds you already took.
- With a tie in distance, keep the lower index: use a strict less-than when you look for a smaller distance.
