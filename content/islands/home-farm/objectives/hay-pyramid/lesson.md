# Hay Pyramid

Bossy stacks hay bales in a pyramid. The top layer has 1 bale, the next layer has 2, the next has 3, and so on. Here are some small pyramids:

| Layers | 1 | 2 | 3 | 4 |
|---|---|---|---|---|
| Bales needed | 1 | 3 | 6 | 10 |

Find the rule, then write two methods. The farm calls them with many different sizes.

- balesNeeded: return the bales a pyramid with that many layers needs. The layers run from 0 to 200. balesNeeded(0) is 0, balesNeeded(3) is 6 and balesNeeded(200) is 20100.
- fullLayers: return the most complete layers you can build with that many bales, from 0 to 20000. fullLayers(6) is 3, fullLayers(7) is 3 (one bale is left over), fullLayers(5) is 2 and fullLayers(0) is 0.

The starter returns 0 from both methods.

## Lesson: Using computational thinking (B1.1.3)

### Why here

Bossy cannot test every pyramid by stacking it. She needs a rule that works for 4 layers and for 200. Computational thinking is how you find one.

### Explain

**Computational thinking** is a way to solve a problem so that a computer, or a person, can carry out the answer. It has four parts:

- **Pattern recognition**: spot what repeats or follows a rule in examples. Here, each layer has one more bale than the one above.
- **Abstraction**: keep only the details that matter and drop the rest. Only the layer number matters. The color of the hay and the size of the field do not.
- **Decomposition**: split a big problem into smaller ones. Here there are two questions: how many bales for these layers, and how many layers for these bales.
- **Algorithm design**: write clear steps that work for any size, not just the examples. A loop is often the answer when the same step repeats.

Real jobs use these habits too. Examples are software development, data analysis, machine learning, database design and network security.

You can use these four parts without a computer. A person with pencil and paper can follow the same steps. Code just does it faster.

### Worked example

Fence posts: a fence of 1 section needs 2 posts, 2 sections need 3 posts, 3 sections need 4 posts.

```java
public class Example {
    public static int posts(int sections) {
        return sections + 1;
    }

    public static int sectionsFor(int posts) {
        return posts - 1;
    }

    public static void main(String[] args) {
        for (int sections = 1; sections <= 4; sections++) {
            System.out.println("sections " + sections + " -> posts " + posts(sections));
        }
        System.out.println("sections 12 -> posts " + posts(12));
        System.out.println("posts 20 -> sections " + sectionsFor(20));
    }
}
```

Output:

```text
sections 1 -> posts 2
sections 2 -> posts 3
sections 3 -> posts 4
sections 4 -> posts 5
sections 12 -> posts 13
posts 20 -> sections 19
```

### Walk through it

| Step of thinking | In the example |
|---|---|
| Pattern | Posts are always one more than sections |
| Abstraction | Ignore wood, length and price; keep only sections and posts |
| Decomposition | Two questions, two methods: posts for some sections, and sections for some posts |
| Algorithm | posts = sections + 1, which works for 12 as well as for 1 |

The method gives the right answer for 12 sections even though no example showed 12. That is the point of finding the rule.

### Watch out

- Check your rule against every example, not just the first one. A rule that fits 1 and 2 may fail at 3.
- Test the smallest case too: what should a pyramid with 0 layers need?
- Solve one small question at a time. Get the first method right before you start the second.
