# Shrink the Table

The Observatory's table has too many columns. The farm calls your 2 methods.

- merge: halve the number of columns by averaging neighbours. In every row, new column j is (row[2j] + row[2j + 1]) / 2, with whole-number division, so the half is dropped. When the number of columns is odd, the last column is copied as it is. merge({{10, 20, 30}}) is {{15, 30}}. Tables have 1 to 5 rows and 2 to 6 columns, with values 0 to 100.
- gridCells: cut each feature's range into steps bands. A table with that many features has steps to the power features different cells that a data point could fall in. gridCells(10, 3) is 1000. Steps is 2 to 10 and features is 1 to 12. The largest answer is 1,000,000,000,000, so it needs a long.

The code you start with returns an empty table and 0. Make both methods work.

## Lesson: Too many dimensions (A4.2.3)

### Why here

Each sensor on the farm adds one more column. Past a point, more columns make the Observatory's job harder, not easier.

### Explain

Each feature is a **dimension** of the data. A table with 3 features is a point in a 3-dimensional space.

The **curse of dimensionality** is what happens as dimensions grow. The number of possible cases grows as a power of the number of features. 10 bands per feature gives 10 cells for 1 feature, 100 for 2 and 1000 for 3. The same amount of data then spreads over far more cells. The data becomes **sparse**: most cells are empty. Distances between points stop meaning much, and a model finds it easy to **overfit**, which means it memorises the past data and predicts new data badly. More features also cost more training time and more memory. They need far more samples to fill the space.

**Dimensionality reduction** makes fewer, richer features. Ways to do it:

- Merge features that say the same thing, as this challenge does.
- Drop features that repeat others.
- Project the data onto new combined axes. The methods **PCA** and **LDA** do this. Their maths is beyond this course.

Fewer dimensions also make the data possible to draw: you can plot 2 features on paper, but not 40.

### Worked example

```java
public class Example {
    public static void main(String[] args) {
        int bands = 10;
        int points = 1000;
        for (int features = 2; features <= 4; features++) {
            int cells = (int) Math.round(Math.pow(bands, features));
            System.out.println(features + " features: " + cells + " cells, points per cell " + points / cells);
        }
    }
}
```

Output:

```text
2 features: 100 cells, points per cell 10
3 features: 1000 cells, points per cell 1
4 features: 10000 cells, points per cell 0
```

### Walk through it

| features | cells (10 to the power features) | 1000 points / cells |
|---|---|---|
| 2 | 100 | 10 |
| 3 | 1000 | 1 |
| 4 | 10000 | 0 |

The data stays at 1000 points while the cells multiply by 10 with every new feature. By 4 features there are more cells than points, so the average cell is empty. The last line shows 0 because whole-number division drops the remainder.

### Watch out

- The power grows fast. With 12 features and 10 bands, an int overflows: use a long.
- With an odd number of columns, the last column has no partner. Copy it, do not average it with a missing value.
- Build the new table with the right size first: (columns + 1) / 2 columns per row.
