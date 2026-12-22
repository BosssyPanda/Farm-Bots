# Pressure Tank

The workshop's pressure tank must never go below empty or above its limit. You build the class Tank in Tank.java. The farm calls Strategy.operate, which builds a tank and then asks it to fill and drain, even when the amounts make no sense. Strategy.java is given, so you do not change it.

Tank needs these members, with private variables behind them:

- public Tank(int capacity): an empty tank that holds up to capacity litres.
- public int fill(int litres): adds water but never past the capacity. A negative amount adds nothing. It returns the litres really added. In an empty tank of 20, fill(25) returns 20.
- public int drain(int litres): removes water but never below 0. A negative amount removes nothing. It returns the litres really removed. With 6 litres inside, drain(10) returns 6.
- public int getLevel(): the litres in the tank now.
- public int getCapacity(): the most the tank can hold.
- public boolean isFull(): true when the level equals the capacity.

The rule the class must keep, whatever is asked of it: the level is never below 0 and never above the capacity.

The code you start with has every method returning 0 or false. Make the tank guard its own level.

## Lesson: Encapsulation (B3.1.5)

### Why here

A tank that anyone can overfill is dangerous. Bossy wants the tank itself to refuse the bad requests, so the rules hold no matter who calls it.

### Explain

**Encapsulation** keeps an object's data together with the methods that guard it. The object looks after its own state.

**Information hiding** is how you do it. Mark the variables **private**, so no other class can read or change them directly. Other code must go through **public** methods.

2 common kinds of public method:

- A **getter** returns a private value. A getter such as getLevel lets others read the level and nothing more.
- A **setter** changes a private value. A setter can check the new value first.

A method can refuse a bad request, or trim it to something safe. The tank trims a fill that is too big, so the level never goes past the capacity. Because all changes pass through these methods, the object's rules always hold.

There is a second gain. Other code only knows the public methods. You can change the inside of the class later, with different variables or a different way of working, and nothing that uses the class breaks.

### Worked example

```java
// File: Thermostat.java
public class Thermostat {
    private int setting = 20;
    public void setTo(int degrees) {
        if (degrees < 10) {
            setting = 10;
        } else if (degrees > 30) {
            setting = 30;
        } else {
            setting = degrees;
        }
    }
    public int getSetting() {
        return setting;
    }
}
// File: Example.java
public class Example {
    public static void main(String[] args) {
        Thermostat hall = new Thermostat();
        hall.setTo(25);
        System.out.println(hall.getSetting());
        hall.setTo(99);
        System.out.println(hall.getSetting());
    }
}
```

Output:

```text
25
30
```

### Walk through it

| Call | Test that decides | setting after | Prints |
|---|---|---|---|
| new Thermostat() | | 20 | |
| setTo(25) | 25 is between 10 and 30 | 25 | |
| getSetting() | | 25 | 25 |
| setTo(99) | 99 is above 30 | 30 | |
| getSetting() | | 30 | 30 |

The variable setting is private, so the only way to change it is setTo. setTo trims every request to the range 10 to 30. A call such as setTo(-4) would leave the setting at 10. No caller can break the rule.

### Watch out

- A public variable defeats the idea: any code can set it to a bad value and skip your checks.
- A getter should return the value and change nothing.
- Guard every method that changes the data, not just one. A single unguarded path breaks the rule.
