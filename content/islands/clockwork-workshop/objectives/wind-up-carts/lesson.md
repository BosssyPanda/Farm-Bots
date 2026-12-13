# Wind-Up Carts

The workshop runs two wind-up carts on one rail. You build the class Cart. The farm calls Strategy.wind, which makes two carts and winds them. Strategy.java is given, so you do not change it. You write Cart.java.

Keep the cart's data in private variables and give it these public methods:

- void forward(int steps): the position goes up by steps.
- void back(int steps): the position goes down by steps, but never below 0. The cart stops at the wall.
- int position(): the cart's position.
- int moves(): how many forward and back calls this cart has had.

A new cart stands at position 0 and has made 0 moves. On a new cart, forward(5) and then back(8) leave position() at 0 and moves() at 2.

The starter has the four methods with empty bodies, so every cart reports 0. Give each cart its own two variables.

## Lesson: Objects: data and behaviour together (B3.1.1)

### Why here

The workshop is full of things that have a state and can do jobs: carts, gears, tanks. Bossy wants one plan for each kind of thing, and a separate cart built from that plan for every rail.

### Explain

Object-oriented programming models a real thing in code. You describe the thing once, then build as many copies as you need.

- A **class** is the plan. It says what a kind of thing knows and what it can do.
- An **object** is one thing built from the plan. Two carts are two objects of the class Cart.
- An **attribute** is a piece of data that an object keeps, such as a cart's position.
- A **method** is something an object can do, such as forward.

Each object keeps its own data. Winding one cart does not move the other. The class is shared, but the values are not.

Is it worth it? The syllabus asks you to weigh both sides.

Advantages:

- The code matches the real world, so it is easier to plan.
- A class is written once and reused wherever it is needed.
- Data is protected inside the object, and only its methods change it.
- A big program splits into parts that people can build one by one.

Disadvantages:

- A small job needs more code and more planning.
- It can run slower than plain code.
- It is harder to follow when many classes talk to each other.

Inheritance, encapsulation and polymorphism come later on this island.

### Worked example

```java
// File: Lamp.java
public class Lamp {
    private boolean lit;
    public void on() {
        lit = true;
    }
    public void off() {
        lit = false;
    }
    public boolean isOn() {
        return lit;
    }
}
// File: Example.java
public class Example {
    public static void main(String[] args) {
        Lamp desk = new Lamp();
        Lamp hall = new Lamp();
        desk.on();
        System.out.println(desk.isOn());
        System.out.println(hall.isOn());
        hall.on();
        desk.off();
        System.out.println(desk.isOn() + " " + hall.isOn());
    }
}
```

Output:

```text
true
false
false true
```

### Walk through it

| After this line | desk (its own lit) | hall (its own lit) | Prints |
|---|---|---|---|
| both lamps built | false | false | |
| desk.on() | true | false | |
| first println | true | false | true |
| second println | true | false | false |
| hall.on() and desk.off() | false | true | |
| last println | false | true | false true |

Lamp is the class. desk and hall are two objects built from it. lit is the attribute, and on, off and isOn are the methods. Each lamp has its own lit, so turning one on leaves the other alone.

### Watch out

- Do not mark a variable static to share it: then every object would use one value. Plain private variables give each object its own.
- A variable made inside a method is lost when the method ends. Data an object must remember belongs at the top of the class.
- A class is a plan, not a thing. Build an object with new before you call its methods.
