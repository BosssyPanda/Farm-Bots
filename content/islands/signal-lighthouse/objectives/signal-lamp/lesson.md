# Signal Lamp

The lamp has to decide when to shine. The farm calls your 5 methods with every kind of input, true and false.

- nand(a, b): false only when both are true.
- nor(a, b): true only when both are false.
- xor(a, b): true when exactly one of them is true.
- xnor(a, b): true when both are the same.
- lampOn(dark, ship, fog): the lamp is on when it is dark AND a ship is near, OR when there is fog.

nand(true, true) is false. xor(true, false) is true. lampOn(true, false, true) is true, because of the fog.

The lesson builds each gate from Java's AND (&&), OR (||) and NOT (!), and any correct Java is accepted. The code you start with returns false every time, so it is wrong from the first input.

## Lesson: Logic gates (A1.2.3)

### Why here

The lamp decides with logic. Every choice a computer makes, and every sum it adds, is built from tiny circuits called gates. Bossy wants the lamp built from them.

### Explain

A **logic gate** takes 1 or 2 inputs that are 1 or 0 (true or false) and gives one output. A **truth table** lists the output for every row of inputs. There are 7 standard gates:

| Inputs (a b) | AND | OR | NAND | NOR | XOR | XNOR |
|---|---|---|---|---|---|---|
| 0 0 | 0 | 0 | 1 | 1 | 0 | 1 |
| 0 1 | 0 | 1 | 1 | 0 | 1 | 0 |
| 1 0 | 0 | 1 | 1 | 0 | 1 | 0 |
| 1 1 | 1 | 1 | 0 | 0 | 0 | 1 |

The seventh gate, **NOT**, has one input and flips it: NOT 0 is 1, and NOT 1 is 0.

- **AND** is 1 only when both inputs are 1. **OR** is 1 when at least one input is 1.
- **NAND** is NOT of AND. **NOR** is NOT of OR.
- **XOR** (exclusive OR) is 1 when exactly one input is 1. **XNOR** is NOT of XOR: it is 1 when the inputs match.

Java writes AND as &&, OR as || and NOT as !. You can join them to build any other gate, and you can put brackets around a part to say what goes first.

### Worked example

```java
public class Example {
    public static boolean alarm(boolean armed, boolean door, boolean window) {
        return armed && (door || window);
    }
    public static void main(String[] args) {
        System.out.println(alarm(true, true, false));
        System.out.println(alarm(true, false, false));
        System.out.println(alarm(false, true, true));
        System.out.println(alarm(true, false, true));
    }
}
```

Output:

```text
true
false
false
true
```

### Walk through it

| armed | door | window | door OR window | armed AND that | Printed |
|---|---|---|---|---|---|
| true | true | false | true | true | true |
| true | false | false | false | false | false |
| false | true | true | true | false | false |
| true | false | true | true | true | true |

The brackets make the OR happen first. The alarm rings only when it is armed and a door or a window is open.

### Watch out

- A single & or | is a different operator. Write && and || here.
- Without brackets, && is worked out before ||. Add brackets to show what you mean.
- XOR is not the same as OR. They differ on the row where both inputs are true.
