# Assembly Bench

The assembly bench builds tractors, one at a time. You build the class Tractor in Tractor.java. The farm calls 2 methods of Strategy, which build tractors in different ways and report on them. Strategy.java is given, so you do not change it.

Tractor needs these members, with private variables behind them:

- public Tractor(String name, int fuel): keeps the name and the fuel. A new tractor has driven 0 tiles.
- public Tractor(String name): a tractor built with no fuel amount starts with 10 fuel.
- public int drive(int tiles): each tile uses 1 fuel. It drives as many of the tiles as its fuel allows and returns how many it drove. With 5 fuel, drive(8) returns 5 and leaves 0 fuel.
- public int fuel(): the fuel left.
- public int tilesDriven(): the total tiles driven so far.
- public String describe(): the name, a space, then (fuel N). A tractor named Red with 7 fuel gives "Red (fuel 7)".

A trip is always 1 tile or more. The code you start with has both constructors empty and every method returning 0 or "". Give the tractor its data and its 2 ways to start.

## Lesson: Classes, objects and constructors (B3.1.4)

### Why here

Every tractor on the bench starts from the same plan, but each one leaves with its own name and its own tank. A constructor is the step that sets that starting state.

### Explain

A **class** is a blueprint. It lists the variables and methods that its objects will have. The class itself is not a tractor, just as a drawing is not a machine.

The word **new** builds an **object**, also called an **instance**: one real tractor made from the blueprint. Write new, then the class name, then the arguments in brackets: new Tractor("Red", 7). Each use of new builds a separate object.

A **constructor** is a special method that runs when new builds an object. It sets the starting state.

- It has the same name as the class.
- It has no return type, not even void.
- It usually stores its parameters in the object's variables.

When a parameter has the same name as a variable, **this** points to the object's own variable. Write this.name = name: the left side is the variable, the right side is the parameter.

A class may have more than one constructor, as long as their parameters differ. Java picks the one that matches the arguments in new. A class with no constructor gets an empty one for free.

### Worked example

```java
// File: Boat.java
public class Boat {
    private String name;
    private int seats;
    public Boat(String name, int seats) {
        this.name = name;
        this.seats = seats;
    }
    public Boat(String name) {
        this.name = name;
        seats = 4;
    }
    public String describe() {
        return name + " seats " + seats;
    }
}
// File: Example.java
public class Example {
    public static void main(String[] args) {
        Boat skiff = new Boat("Skiff");
        Boat ferry = new Boat("Ferry", 40);
        System.out.println(skiff.describe());
        System.out.println(ferry.describe());
    }
}
```

Output:

```text
Skiff seats 4
Ferry seats 40
```

### Walk through it

| Line | Constructor that runs | name | seats |
|---|---|---|---|
| new Boat("Skiff") | the one with one parameter | Skiff | 4 |
| new Boat("Ferry", 40) | the one with 2 parameters | Ferry | 40 |

Java chose each constructor by counting the arguments. skiff and ferry are 2 objects, and each keeps its own name and seats. describe then joins the name, the word seats and the number.

### Watch out

- Do not write a return type on a constructor. With one, Java treats it as an ordinary method.
- Without this, name = name copies the parameter onto itself, and the variable keeps its default value (0 for an int, null for a String).
- Each constructor must set every variable that the object needs, or some variables keep their default value.
