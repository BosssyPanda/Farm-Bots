# Seed Breeder

A seed's genes are a list of 0s and 1s, 4 to 8 of them. The breeder wants seeds that match a target list. The farm calls your 4 methods.

- fitness: return how many positions hold the same value in genes and target. fitness({1, 0, 1, 1}, {1, 1, 1, 0}) is 2.
- crossover: return a new array with mum's genes before index cut and dad's genes from index cut on. crossover({1, 1, 1, 1}, {0, 0, 0, 0}, 1) is {1, 0, 0, 0}. Cut runs from 0 to the length.
- mutate: return a copy of genes with the gene at position flipped, so 0 becomes 1 and 1 becomes 0. mutate({1, 0, 1}, 1) is {1, 1, 1}.
- fittest: population holds 2 to 5 seeds, one per row. Return the index of the row with the highest fitness. A tie goes to the lowest index.

The code you start with returns 0 or an empty array from every method.

## Lesson: Breeding answers (A4.3.7)

### Why here

Some problems have too many possible answers to check one by one. The breeder starts with a few guesses and improves them by breeding.

### Explain

A **genetic algorithm** finds good answers by copying how living things evolve.

- A **population** is a group of candidate answers. Each candidate is a list of genes, here 0s and 1s.
- A **fitness function** gives each candidate a score. A higher score means a better answer.
- **Selection** keeps the fitter candidates as parents.
- **Crossover** mixes 2 parents into a child. The child takes the front of one parent and the back of the other.
- **Mutation** makes a small random change, such as flipping one gene. It lets new ideas appear that no parent had.

The algorithm repeats this for many generations: score, select, cross, mutate. A **termination** rule says when to stop. Common rules are "a candidate is good enough" and "a set number of generations has passed".

A classic use is the travelling salesperson problem: find the shortest route that visits every town once. Each candidate is one route, and the fitness is how short it is.

### Worked example

```java
public class Example {
    static int fitness(int[] genes, int[] target) {
        int same = 0;
        for (int i = 0; i < genes.length; i++) {
            if (genes[i] == target[i]) {
                same++;
            }
        }
        return same;
    }

    public static void main(String[] args) {
        int[] target = {1, 0, 1, 1, 0};
        int[] a = {1, 1, 0, 0, 0};
        int[] b = {0, 0, 1, 1, 1};
        int[] child = {a[0], b[1], b[2], b[3], b[4]};
        System.out.println("a scores " + fitness(a, target));
        System.out.println("b scores " + fitness(b, target));
        System.out.println("child scores " + fitness(child, target));
    }
}
```

Output:

```text
a scores 2
b scores 3
child scores 4
```

### Walk through it

| Seed | Genes | Matches with the target {1, 0, 1, 1, 0} | Score |
|---|---|---|---|
| a | {1, 1, 0, 0, 0} | positions 0 and 4 | 2 |
| b | {0, 0, 1, 1, 1} | positions 1, 2 and 3 | 3 |
| child | {1, 0, 1, 1, 1} | positions 0, 1, 2 and 3 | 4 |

The child takes index 0 from a and indexes 1 to 4 from b, which is a crossover with cut 1. It scores higher than both parents, which is why breeding can work.

### Watch out

- crossover and mutate must return a new array. Changing a parent's array changes the seed in the population.
- A cut of 0 copies all of dad, and a cut equal to the length copies all of mum.
- In fittest, replace the best index only on a strictly higher score. That keeps the lowest index on a tie.
