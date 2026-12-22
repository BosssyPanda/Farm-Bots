# Tool Rack

The workshop keeps its tools on a rack. The farm calls three methods of Strategy, and Strategy builds your tools. Strategy.java and Tool.java are given. You write three classes that extend Tool. Kind codes are 0 for a Tool, 1 a Hammer, 2 a Saw and 3 a Drill.

- Hammer: work(minutes) is minutes * 2. label() is "hammer". Hammer with 5 minutes does 10.
- Saw: work(minutes) is minutes / 3, whole planks only. label() is "saw". Saw with 7 minutes does 2.
- Drill: work(minutes) is minutes * 4. label() is "drill". Drill also has a second method with the same name, work(int minutes, int speed), that returns minutes * speed. Drill with 5 minutes at speed 3 does 15.
- shift gives each tool's work for the minutes. fastDrill uses the two-number work. labels joins the labels with single spaces.

The starter has empty Hammer and Saw classes and a Drill with only the two-number method returning 0. Every tool on the rack does the plain Tool work, and every label says tool.

## Lesson: Polymorphism (B3.2.2)

### Why here

A rack holds many kinds of tool, yet the shift calls the same method on all of them. Each tool does its own kind of work. That is the workshop trick, and it is called polymorphism.

### Explain

**Polymorphism** means one call can give many behaviours. Java has two kinds.

- **Overriding** is **dynamic polymorphism**. A subclass writes a method with the same name and the same parameters as its superclass. A variable of the superclass type, such as Tool, can hold a Hammer. When you call work on it, Java looks at the real object while the program runs and picks the Hammer version. That is why one loop over a Tool[] can run different code for each tool.
- **Overloading** is **static polymorphism**. One class has two or more methods with the same name but different parameter lists, such as work(int) and work(int, int). Java picks one when it compiles the program, by looking at the arguments you pass.

Write **@Override** above every override. If the name or the parameters do not match a method in the superclass, the compiler stops you. Do not put it on an overload, because an overload is a new method.

A different return type alone does not make an overload. The parameter list must differ.

Why use them? Add a new tool class and the loop over the rack stays the same, so the code is reused. Overloading lets 1 name serve related jobs, so the code stays short.

### Worked example

```java
// File: Shape.java
public class Shape {
    public int sides() {
        return 0;
    }
}
// File: Square.java
public class Square extends Shape {
    @Override
    public int sides() {
        return 4;
    }

    public int sides(int count) {
        return 4 * count;
    }
}
// File: Example.java
public class Example {
    public static void main(String[] args) {
        Shape[] shapes = {new Shape(), new Square()};
        for (int i = 0; i < shapes.length; i++) {
            System.out.println(shapes[i].sides());
        }
        System.out.println(new Square().sides(2));
    }
}
```

Output:

```text
0
4
8
```

### Walk through it

| Call | Type on the variable | Real object | Version that runs | Result |
|---|---|---|---|---|
| shapes[0].sides() | Shape | Shape | Shape's sides() | 0 |
| shapes[1].sides() | Shape | Square | Square's sides() | 4 |
| new Square().sides(2) | Square | Square | sides(int count) | 8 |

The first two lines use overriding: the same call, a different object, a different answer, decided while the program runs. The last line uses overloading: the number of arguments picks the method, decided when the program is compiled.

### Watch out

- Overriding needs the same parameter list. sides(int) does not override sides(). It is a different method.
- Calling through the superclass type only lets you call methods the superclass has. shapes[1].sides(2) would not compile, because Shape has no sides(int).
- Do not forget @Override. Without it a typo in the name makes a new method and the old behaviour stays.
