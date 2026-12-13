# Pattern Bench

The pattern bench builds three small tools. The farm calls three methods of Strategy, and Strategy uses your three classes. Strategy.java, Listener.java, Counter.java, Gadget.java, Whistle.java and Lamp.java are given.

- Registry (Registry.java) is a singleton. Its constructor is private. public static Registry getInstance() always returns the same one Registry, made the first time it is asked for. public void add(int amount) adds to a count, and public int count() returns the sum of all amounts added. If the amounts 5, 7 and 2 go in through two names, count() must say 14.
- GadgetFactory (GadgetFactory.java): public Gadget make(int kind) returns a new Whistle for kind 1, a new Lamp for kind 2, and a plain Gadget for any other kind. Prices are 3, 8 and 1.
- Bell (Bell.java): public void addListener(Listener listener) keeps the listener (never more than 5 are added). public void ring(int rings) calls heard(rings) on every listener kept so far, in the order they were added.
- registry returns the first name's count. priceList adds up the prices of the gadgets made. bell returns each counter's total. A counter is added just before the ring with its own position, so counter 1 misses ring 0.

The starter hands out a new Registry on every call, so the two names hold two Registries. The factory always makes a plain Gadget, and the Bell tells nobody.

## Lesson: Design patterns (B3.2.5)

### Why here

Workshops meet the same problems again and again. Programmers have named good answers to them. Using a named answer saves time, and other programmers know what you mean.

### Explain

A **design pattern** is a named, tested way to solve a problem that keeps coming up. It is not a library. It is a shape for your classes. Three are common.

- **Singleton**: only one object of a class may exist, and any code can reach it through a static method. Make the constructor private, keep the one object in a private static field, and return it from getInstance(). Use it for something that must be shared, such as one settings object or one registry.
- **Factory**: one place decides which class to build. The rest of the code asks the factory for "a gadget" and does not name Whistle or Lamp. When a new kind appears, only the factory changes.
- **Observer**: a subject, here the Bell, keeps a list of listeners. When something happens, it tells each one by calling a method they all share, through an interface such as Listener. The subject does not need to know what the listeners do with the news.

One caution: do not force a pattern where plain code is clearer. A singleton is global state in disguise, and a factory for one class is extra work. Use a pattern when it solves the problem you actually have.

### Worked example

```java
// File: Sign.java
public class Sign {
    private static Sign instance;
    private int count;
    private Sign() {
    }
    public static Sign getInstance() {
        if (instance == null) {
            instance = new Sign();
        }
        return instance;
    }
    public int next() {
        count = count + 1;
        return count;
    }
}
// File: Example.java
public class Example {
    public static void main(String[] args) {
        Sign a = Sign.getInstance();
        Sign b = Sign.getInstance();
        System.out.println(a.next());
        System.out.println(b.next());
        System.out.println(a == b);
    }
}
```

Output:

```text
1
2
true
```

### Walk through it

| Step | instance | count | Printed |
|---|---|---|---|
| Sign.getInstance() for a | null, so a Sign is made | 0 | |
| Sign.getInstance() for b | already set, the same Sign comes back | 0 | |
| a.next() | the one Sign | 1 | 1 |
| b.next() | the one Sign | 2 | 2 |
| a == b | the same object | 2 | true |

a and b are two names for one object. That is why the second next() continued from 1. new Sign() cannot be written outside Sign, because the constructor is private.

### Watch out

- A public constructor lets other code build a second object and breaks the singleton.
- Write new inside getInstance() only when the field is still null. If you write it every time, you get a new object on every call, so nothing is shared.
- An observer must tell every listener kept, in the order they were added. Skipping the first or last one is a common loop mistake.
