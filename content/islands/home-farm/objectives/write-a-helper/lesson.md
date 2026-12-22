# Write a Helper

Seeds ship in packs of 6. Write the method packs: the farm calls it with a number of crops, and it returns how many full packs of 6 those crops fill. Leftover crops don't make a pack, so packs(20) is 3.

The farm tests packs with many numbers of crops, from 0 up to 999.

Lesson: [Methods](lesson:B2.3.4)

## Lesson: Methods, modularization and scope (B2.3.4)

### Why here

The farm needs the same calculation again and again, with different numbers each time. A method holds the steps once, so the whole program can use them.

### Explain

A **method** is a named block of code that does 1 job. Some people call it a **function**. The code inside runs only when another line **calls** the method by its name.

A method gets its inputs through **parameters**. A parameter is a variable in the method's brackets, with a type and a name. The call gives it a value, called an **argument**.

The same method works with different inputs. `cost(4, 3)` and `cost(10, 5)` run the same lines.

A method can hand a value back with `return`. The type before the name says what comes back, such as `int`. A method marked `void` hands back nothing, as `report` does below.

**Modularization** means splitting a program into small methods, each with 1 job. It brings these benefits:

- **Reuse**: write the steps once, call them from many places.
- **Structure**: each method is short, with a name that says what it does.
- **Maintenance**: fixing or changing the program later. A change is made in 1 place, and every call gets it.
- **Testing**: 1 small method is checked alone.

**Scope** says where a variable can be used. A parameter or a variable made inside a method is **local**. It exists only during that call. A variable made outside every method is **global**. Every method can use it.

### Worked example

The `main` method is where a program starts. The word `static` only makes the example run: ignore it. The `*` sign means times. A `+` between text and a number joins them. `System.out.println(x)` shows `x` as 1 line of output.

```java
public class Example {
    static int fee = 2;

    static int cost(int crates, int pricePerCrate) {
        int sum = crates * pricePerCrate;
        return sum + fee;
    }

    static void report(String name, int crates, int price) {
        System.out.println(name + ": " + cost(crates, price));
    }

    public static void main(String[] args) {
        report("Wheat", 4, 3);
        report("Corn", 10, 5);
        System.out.println(cost(1, 1));
    }
}
```

Output:

```text
Wheat: 14
Corn: 52
3
```

### Walk through it

| Call | crates | pricePerCrate | sum (local) | fee (global) | Returned |
|---|---|---|---|---|---|
| cost(4, 3), from report | 4 | 3 | 12 | 2 | 14 |
| cost(10, 5), from report | 10 | 5 | 50 | 2 | 52 |
| cost(1, 1), from main | 1 | 1 | 1 | 2 | 3 |

`report` calls `cost`, so 1 method builds on another. Changing `fee` once changes all 3 results.

### Watch out

- Arguments go in the same order as the parameters. 2 ints that swap places give no error, only a wrong answer.
- A method that should give back a value needs a `return` line. Printing the value does not return it.
- `sum` exists only inside `cost`. `main` cannot use it, and a new call starts with a new `sum`.
- `return` ends the method at once, so each call hands back only 1 value.
