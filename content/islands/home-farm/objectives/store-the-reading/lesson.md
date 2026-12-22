# Store the Reading

2 ripe crops grow side by side: one on Bossy's tile, (0, 0), and one on (1, 0). Swap them. The crop from (0, 0) goes to (1, 0), and the crop from (1, 0) goes to (0, 0). Every field grows a different pair.

drone.harvest() hands back the crop it picked. Store each one in a variable of type Crop, so you still have it when it is time to plant.

Lesson: [Variables and types](lesson:B2.1.1)

## Lesson: Variables and data types (B2.1.1)

### Why here

The drone hands back the crop it picked. If nothing keeps that crop, it is lost before the planting line runs. A variable is the place that keeps it.

### Explain

A **variable** is a named box that keeps 1 value. The value can change. The **declaration** gives the type and the name, as in `int crates = 4;`. The `=` stores the value on the right in the box on the left.

Every variable has a **data type**. The type says what kind of value fits, and it never changes. These 5 types are needed here:

| Type | Holds | Example |
|---|---|---|
| int | a whole number | 12 |
| double | a number with a point | 2.5 |
| boolean | true or false | true |
| char | 1 character, in single quotes | 'B' |
| String | text, in double quotes | "CORN" |

`Crop` is a type too. It is made for the farm, and `Crop saved = drone.harvest();` keeps a crop.

**Scope** says where a variable can be used. A method is a named job. A **local** variable is declared inside a method. Only that method sees it, and it is gone when the method ends. A **global** variable is declared outside every method. Every method can use it, and it keeps its value between calls.

To **trace** a program, go line by line. After each line, write down the value of every variable.

### Worked example

The call `addHarvest(4)` runs the method `addHarvest` and puts 4 in `crates`. The `main` method is where a program starts. The words `public class Example`, `static` and `void` only make the example run: ignore them. The `*` sign means times. `System.out.println(x)` shows `x` as 1 line of output.

```java
public class Example {
    static int total = 0;

    static void addHarvest(int crates) {
        char grade = 'B';
        double price = 2.5;
        boolean big = crates > 5;
        String note = "Crates: " + crates;
        total = total + crates;
        System.out.println(note + ", grade " + grade);
        System.out.println(crates * price + " coins, big: " + big);
    }

    public static void main(String[] args) {
        addHarvest(4);
        addHarvest(12);
        System.out.println("Total: " + total);
        System.out.println(7 / 2);
        System.out.println(7 / 2.0);
    }
}
```

Output:

```text
Crates: 4, grade B
10.0 coins, big: false
Crates: 12, grade B
30.0 coins, big: true
Total: 16
3
3.5
```

### Walk through it

| Moment | crates (local) | big (local) | total (global) |
|---|---|---|---|
| Before the first call | not there | not there | 0 |
| addHarvest(4) at its end | 4 | false | 4 |
| Between the calls | gone | gone | 4 |
| addHarvest(12) at its end | 12 | true | 16 |

The locals are made again for each call. The global keeps adding up.

### Watch out

- 'B' with single quotes is a char. "B" with double quotes is a String. They are different types.
- 2 ints divide to an int, so `7 / 2` is 3 and the .5 is dropped. Use `7 / 2.0` to keep it.
- A local variable cannot be used outside its method, or before it has a value. Java refuses to run such code.
- Pick the type from the value. A count of crops is an int. A price with cents is a double.
