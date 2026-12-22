# Shared Depot

2 loaders in the workshop draw fuel from one depot. The farm calls one method of Strategy, and Strategy builds the depot and both loaders. Strategy.java, Depot.java and Meter.java are given. You write Loader.

- Depot has take(int wanted), which gives up to wanted units and never more than it has, and left(), which says how much is still there. Meter has add(int amount) and total().
- Loader(Depot depot): keep the depot it is handed, because the other loader uses the same one. Build a new Meter of its own.
- run(int units): take up to units from the depot and add what it got to the meter.
- moved(): the meter's total.
- Strategy returns {first loader's moved, second loader's moved, depot's left}. With fuel 10, the first loader running 4 and the second running 9 gives {4, 6, 0}: the second gets only the 6 that were left.

The code you start with keeps nothing and moves nothing, so each loader reports 0 and the depot never changes.

## Lesson: Composition and aggregation (B3.2.4)

### Why here

A workshop is full of parts that belong together. Some parts a machine owns alone. Others the machine only borrows from the shop. Knowing which is which keeps the loaders from mixing up their counts.

### Explain

Inheritance says "is a". 2 other links say "has a". Both mean an object holds another object in a field.

- **Composition**: the whole builds its parts and owns them. The parts are made inside the whole, usually with new in its constructor or field. They go when the whole goes. Nothing else uses them. This is a tight link: the part depends on the whole. A Loader and its Meter work like this.
- **Aggregation**: the whole uses parts that were made somewhere else and handed in, usually as constructor parameters. The parts live on without the whole, and many wholes can share one. This is a loose link: the part is independent. A Loader and the Depot work like this.

How to tell them apart in code: if the class writes new for the part, it is composition. If the part arrives as a parameter and the class only keeps it, it is aggregation.

Why it matters: the shared depot changes when any loader takes from it. A meter that is not shared changes only for its own loader.

### Worked example

```java
// File: Engine.java
public class Engine {
    public Engine() {
        System.out.println("engine built");
    }
}
// File: Garage.java
public class Garage {
    public Garage() {
        System.out.println("garage built");
    }
}
// File: Car.java
public class Car {
    private Engine engine = new Engine();
    private Garage garage;

    public Car(Garage garage) {
        this.garage = garage;
    }
}
// File: Example.java
public class Example {
    public static void main(String[] args) {
        Garage garage = new Garage();
        Car a = new Car(garage);
        Car b = new Car(garage);
    }
}
```

Output:

```text
garage built
engine built
engine built
```

### Walk through it

| Line in main | What prints | Why |
|---|---|---|
| new Garage() | garage built | the garage is made once, outside the cars |
| new Car(garage) for a | engine built | the car builds its own Engine with new |
| new Car(garage) for b | engine built | a second car builds a second Engine |

There are 2 engines and one garage. Each car owns its engine (composition). Both cars hold the same garage (aggregation). Nothing printed "garage built" a second time, because the cars never built one.

### Watch out

- If a class builds the shared part with new in its own constructor, nothing is shared any more. Every object gets its own copy.
- If a part that should be private to each object is made once and handed to all, they share it by mistake, and their numbers get mixed.
- Copying the parameter into a field keeps a reference to the same object. It does not make a new one.
