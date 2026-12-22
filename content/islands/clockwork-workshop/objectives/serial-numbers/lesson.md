# Serial Numbers

Every robot that leaves the workshop gets a serial number: the first robot built gets 1, the next gets 2, and so on. You build the class Robot in Robot.java. The farm calls Strategy.report, which builds robots, gives them work and reports. Strategy.java is given, so you do not change it.

Robot needs these members, with private variables behind them:

- public Robot(int charge): counts one more robot as built. This robot's serial number is the new count. It keeps its charge.
- public int serial(): this robot's serial number.
- public int charge(): this robot's charge.
- public void work(int cost): the charge goes down by cost, but never below 0.
- public static int built(): how many robots have been built so far.
- public static int costOf(int jobs): each job costs 3 charge, so the answer is jobs times 3.

On a fresh farm, build a robot with charge 10 and a second with charge 5. The first has serial 1, the second serial 2, and built() is 2. After work(7) on the second robot, its charge is 0.

The code you start with has every member as an empty shell, so everything reports 0. Decide which variable is shared by the whole class and which belongs to each robot.

## Lesson: Static and instance members (B3.1.3)

### Why here

A serial number needs 2 kinds of data: a count that the whole workshop shares, and a number that each robot keeps for itself. Java has a word for each kind.

### Explain

A **variable** inside a class is one of 2 kinds.

- An **instance variable** belongs to one object. Every object gets its own copy, so changing one leaves the others alone. A robot's charge is an instance variable.
- A **static variable**, also called a **class variable**, belongs to the class. There is only one copy, and every object shares it. The count of robots built is a static variable.

Methods come in the same 2 kinds.

- An **instance method** works on one object's data. You call it on an object: robot.charge().
- A **static method** belongs to the class. You call it on the class name: Robot.built(). It needs no object, so it cannot use instance variables. It may use static variables.

How to choose: if the data or the job is about one object, make it an instance member. If it is about the whole class, such as a counter, or it is a helper that needs no object, make it static.

### Worked example

```java
// File: Ticket.java
public class Ticket {
    private static int sold = 0;
    private int number;
    public Ticket() {
        sold = sold + 1;
        number = 100 + sold;
    }
    public int number() {
        return number;
    }
    public static int sold() {
        return sold;
    }
}
// File: Example.java
public class Example {
    public static void main(String[] args) {
        Ticket a = new Ticket();
        Ticket b = new Ticket();
        System.out.println(a.number());
        System.out.println(b.number());
        System.out.println(Ticket.sold());
    }
}
```

Output:

```text
101
102
2
```

### Walk through it

| Step | sold (one copy, shared) | a.number | b.number |
|---|---|---|---|
| start | 0 | | |
| new Ticket() for a | 1 | 101 | |
| new Ticket() for b | 2 | 101 | 102 |

Each new ticket adds 1 to the one shared sold, then copies it into its own number. The old ticket keeps its number, because number is an instance variable. Ticket.sold() is called on the class and reads the shared count, so it prints 2.

### Watch out

- A static method cannot read an instance variable. There is no object for it to ask.
- Do not make the serial number static. Then every robot would show the same number.
- Call a static method on the class, as in Robot.built(), not on a robot.
