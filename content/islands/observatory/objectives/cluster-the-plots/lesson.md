# Cluster the Plots

The plots lie along one road. points[i] is the position of plot i, from 0 to 100. The observatory groups them round centres, one round at a time. The farm calls 2 methods.

- assign: return an int[] with one entry per point: the index of the nearest centre, by the smallest difference. When 2 centres are equally near, the lower index wins. assign({1, 9, 5}, {0, 10}) is {0, 1, 0}.
- update: groups[i] is the group of point i. Return an int[] with the new centre of each group 0 to k - 1: the sum of its points divided by how many there are, as a whole number. update({1, 9, 5}, {0, 1, 0}, 2) is {3, 9}.
- Every group has at least one point, so you never divide by 0.

The code you start with returns an empty array from both methods.

## Lesson: Finding groups (A4.3.4)

### Why here

Nobody has told the observatory which plots belong together. Bossy still wants fields grouped by how alike they are, so one crew can care for each group.

### Explain

Most learning in this island used **labelled data**. **Unsupervised learning** has no labels. The program looks for structure in the data on its own.

**Clustering** is the main job here: it groups items that are alike, so items in one group are closer to each other than to items in other groups.

**k-means** is a simple way to cluster. It has 4 steps:

1. Pick k centres to start with.
2. **Assign** each item to its nearest centre.
3. **Update** each centre: move it to the mean of the items assigned to it.
4. Repeat steps 2 and 3 until nothing changes.

You choose k yourself. Too few groups hide real differences. Too many split alike items apart. A real use is grouping shop customers by what they buy, so each group can get its own offers.

### Worked example

```java
public class Example {
    public static void main(String[] args) {
        int[] points = {2, 5, 9, 20, 26};
        int[] groups = {0, 0, 0, 1, 1};
        int[] centres = {5, 23};
        int[] spread = {0, 0};
        for (int i = 0; i < points.length; i++) {
            int gap = Math.abs(points[i] - centres[groups[i]]);
            if (gap > spread[groups[i]]) {
                spread[groups[i]] = gap;
            }
        }
        System.out.println("spread of group 0: " + spread[0]);
        System.out.println("spread of group 1: " + spread[1]);
        if (spread[0] < spread[1]) {
            System.out.println("group 0 is tighter");
        } else if (spread[1] < spread[0]) {
            System.out.println("group 1 is tighter");
        } else {
            System.out.println("same spread");
        }
    }
}
```

Output:

```text
spread of group 0: 4
spread of group 1: 3
group 1 is tighter
```

### Walk through it

| i | Point | Group | Centre | Gap | spread after this point |
|---|---|---|---|---|---|
| 0 | 2 | 0 | 5 | 3 | {3, 0} |
| 1 | 5 | 0 | 5 | 0 | {3, 0} |
| 2 | 9 | 0 | 5 | 4 | {4, 0} |
| 3 | 20 | 1 | 23 | 3 | {4, 3} |
| 4 | 26 | 1 | 23 | 3 | {4, 3} |

The spread of a group is the biggest gap between one of its points and its centre. Group 0 reaches 4 away at point 9, and group 1 reaches only 3, so group 1 is the tighter one. A tight group is a sign of a good cluster.

### Watch out
- Use Math.abs for the gap. A point left of a centre gives a negative difference.
- Use a strict less-than when you look for a closer centre, so a tie keeps the lower index.
- Reset sum and count to 0 for every group, or the groups bleed into each other.
