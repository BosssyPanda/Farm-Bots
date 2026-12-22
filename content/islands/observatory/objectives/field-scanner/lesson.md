# Field Scanner

The observatory photographs the field as a grid of brightness numbers from 0 to 9. The farm calls your 2 methods.

- convolve: slide the square kernel over the field one cell at a time, without hanging over the edge. Each output cell is the sum of field times kernel over the cells the kernel covers: out[r][c] is the sum of field[r + i][c + j] * kernel[i][j]. If the kernel is k by k, the output has (rows - k + 1) by (columns - k + 1) cells. convolve({{1, 2}, {3, 4}}, {{1, 0}, {0, 1}}) is {{5}}, because 1 * 1 + 4 * 1 = 5.
- pool: 2 x 2 max pooling. Cut the map into 2 x 2 blocks and keep the largest number of each block. The map's rows and columns are both even. pool({{1, 5}, {2, 3}}) is {{5}}.

Kernel values can be negative. The field can be wider than it is tall, and the kernel is 2 x 2 or 3 x 3.

The code you start with returns an empty table from both methods.

## Lesson: Seeing patterns in a picture (A4.3.9)

### Why here

The observatory takes thousands of photos. Bossy cannot look at every one, so a program must spot shapes such as field edges and pests on its own.

### Explain

A **convolutional neural network** learns to spot shapes in images.

- A **convolution layer** slides a small grid of numbers, the **kernel** (also called a filter), over the picture. At each position it multiplies the kernel by the cells under it and adds the results.
- The grid of results is the **feature map**. It is large where the picture holds the pattern the kernel looks for.
- The **stride** is how far the kernel moves each step. Here it is 1 cell.
- An **activation** step keeps the positive signals and sets the rest to 0.
- A **pooling layer** shrinks the feature map. Max pooling keeps the strongest value of each block, so the shape is kept and the size drops.

Early layers find simple things, such as edges. Later layers combine them into shapes. **Fully connected** layers at the end look at all the shapes and decide, for example, "pest" or "no pest".

Training lowers the **loss function**: a number that measures how wrong the network is. The kernel values are the weights that training adjusts.

The settings of a network change how it sees images:

- A bigger kernel sees a wider patch, but gives a smaller feature map.
- A bigger stride skips cells, so the map is smaller and fine detail is lost.
- More layers can build more complex shapes, but they train slower.
- The activation function decides which signals pass on. A perceptron used a step. A CNN often keeps only positive values.
- The loss function sets what training tries to lower, so it shapes what the kernels learn.

### Worked example

```java
public class Example {
    public static void main(String[] args) {
        int[] row = {5, 5, 2, 2};
        int[] kernel = {1, -1};
        int[] out = new int[row.length - kernel.length + 1];
        for (int c = 0; c < out.length; c++) {
            int sum = 0;
            for (int j = 0; j < kernel.length; j++) {
                sum = sum + row[c + j] * kernel[j];
            }
            out[c] = sum;
            System.out.println("cell " + c + " = " + sum);
        }
        System.out.println("output cells: " + out.length);
    }
}
```

Output:

```text
cell 0 = 0
cell 1 = 3
cell 2 = 0
output cells: 3
```

### Walk through it

| Cell | Cells under the kernel | Sum |
|---|---|---|
| 0 | 5 * 1 + 5 * -1 | 0 |
| 1 | 5 * 1 + 2 * -1 | 3 |
| 2 | 2 * 1 + 2 * -1 | 0 |

The kernel {1, -1} subtracts the next cell from this one. It gives 0 where the brightness stays the same and 3 where it drops from 5 to 2. A row of 4 cells and a kernel of 2 give 4 - 2 + 1 = 3 output cells.

### Watch out

- The output is smaller than the field. Size the new table from the kernel's size, or the kernel runs off the edge.
- The field may have a different number of rows and columns. Do not use one length for both.
- In pool, the block for output cell (r, c) starts at row 2 * r and column 2 * c.
