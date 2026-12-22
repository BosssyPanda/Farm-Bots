# Panel Shop

The panel shop cuts and paints panels. The farm calls 2 methods of Strategy, and Strategy builds your panels. Only Strategy.java is given. You write all 3 panel classes.

- Panel (Panel.java) is an abstract class. It has an abstract method area(). It has 2 ordinary methods that every panel shares. paintCost() is area() * 3 + 5: 3 coins for each unit of area and a 5-coin setup fee. A panel with area 6 costs 23. bigger(Panel other) is true when this panel's area is larger than the other panel's area. Equal areas give false.
- RectPanel (RectPanel.java): constructor RectPanel(int width, int height). Its area is width * height.
- SquarePanel (SquarePanel.java): constructor SquarePanel(int side). Its area is side * side.
- cost builds a rectangle or a square and returns its paintCost. firstBigger asks whether a rectangle is bigger than a square.

The code you start with has the classes but every area is 0, paintCost returns 0 and bigger returns false.

## Lesson: Abstract classes (B3.2.3)

### Why here

A panel shop sells many shapes. Each shape finds its area its own way, but pricing and comparing work the same for all. Write that shared part once.

### Explain

**Abstraction** means keeping what the classes share and hiding the detail that differs. The shop code asks "how much is this panel?" and does not care how the area is found.

An **abstract class** is a class marked abstract. You cannot build one with new. It exists to be extended. It can hold:

- an **abstract method**: a method with no body, ended by a semicolon. Every non-abstract subclass must write it, or the program does not compile.
- ordinary methods and fields: **shared code**, written once and used by every subclass.

A subclass that extends an abstract class is a normal class. It writes the abstract method with @Override and can be built with new.

You can still use the abstract name as a type. A variable of type Panel can hold a RectPanel or a SquarePanel. Code that uses the variable treats every subclass alike: **the abstract type** is the one thing it needs to know.

### Worked example

```java
// File: Animal.java
public abstract class Animal {
    public abstract String sound();
    public String speak() {
        return "I say " + sound();
    }
}
// File: Cat.java
public class Cat extends Animal {
    @Override
    public String sound() {
        return "meow";
    }
}
// File: Cow.java
public class Cow extends Animal {
    @Override
    public String sound() {
        return "moo";
    }
}
// File: Example.java
public class Example {
    public static void main(String[] args) {
        Animal cat = new Cat();
        System.out.println(cat.speak());
        System.out.println(new Cow().speak());
    }
}
```

Output:

```text
I say meow
I say moo
```

### Walk through it

| Call | Where speak() is written | What sound() gives | Result |
|---|---|---|---|
| cat.speak() | Animal, once | Cat's version: "meow" | I say meow |
| new Cow().speak() | Animal, once | Cow's version: "moo" | I say moo |

speak is written one time, in Animal. It calls sound(), which has no body in Animal, so Java runs the version in the real object. new Animal() would not compile.

### Watch out

- You cannot write new on an abstract class. Build a subclass instead.
- A subclass that forgets to write the abstract method does not compile, unless it is abstract too.
- An abstract method has no braces. Write public abstract int area(); with a semicolon.
