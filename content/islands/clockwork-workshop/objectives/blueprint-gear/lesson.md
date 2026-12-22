# Blueprint Gear

The workshop draws every machine on paper before it builds it. Here is the drawing of the class Gear. You build the class from it, member for member, in Gear.java. The farm calls Strategy.spin, which builds a gear, turns it and reports. Strategy.java is given, so you do not change it.

```text
+--------------------------------+
| Gear                           |
+--------------------------------+
| - teeth: int                   |
| - turns: int                   |
+--------------------------------+
| + Gear(teeth: int)             |
| + turn(times: int): void       |
| + getTeeth(): int              |
| + getTurns(): int              |
| + teethPassed(): int           |
+--------------------------------+
```

- A new gear has made 0 turns. The constructor keeps the teeth. In a constructor, this.teeth is the object's variable and teeth is the parameter.
- turn(times) adds times to the turns made.
- teethPassed() is teeth times turns. A gear with 12 teeth that turned 3 times passes 36 teeth.

The code you start with has every member as an empty shell, so getTeeth() gives 0. Add the 2 private attributes and make the methods use them.

## Lesson: Class diagrams (UML) (B3.1.2)

### Why here

A workshop plans on paper first. A drawing of a class shows everyone the parts before any code exists, and it is cheaper to fix than a built machine.

### Explain

A **UML class diagram** is a drawing of a class. UML stands for Unified Modeling Language, a standard way to draw software. A class is drawn as a box with 3 parts, from top to bottom:

- the **name** of the class,
- the **attributes**: the data each object keeps,
- the **methods**: what each object can do.

2 signs mark who may use a member. A minus sign (-) means **private**: only the class itself can use it. A plus sign (+) means **public**: any code can use it.

Each member has a fixed way of being written:

| Part | Written as | Example |
|---|---|---|
| Attribute | name: type | - litres: int |
| Method | name(parameter: type): returnType | + add(more: int): void |
| Constructor | ClassName(parameter: type) | + Bucket() |

A method that gives nothing back has the return type void.

Lines between boxes show how the classes are related:

- A solid line with an empty triangle points from a subclass to its superclass. A subclass is a class built on another class.
- A filled diamond at the whole means composition: the part cannot exist without the whole.
- An empty diamond at the whole means aggregation: the part can exist on its own.

Here is a plan for a small class, Bucket:

```text
+------------------------+
| Bucket                 |
+------------------------+
| - litres: int          |
+------------------------+
| + add(more: int): void |
| + getLitres(): int     |
+------------------------+
```

To turn the box into Java, write the attribute as a private variable and each method as a public method with the same name, parameters and return type. Designing on paper first lets you spot a missing attribute before you write any code.

Try it. A Lamp keeps 1 yes or no value named lit. It can switch on and switch off. Draw its box on paper. Then check it: the name is Lamp, the attribute is - lit: boolean, and the methods are + on(): void and + off(): void.

### Worked example

```java
// File: Bucket.java
public class Bucket {
    private int litres;
    public void add(int more) {
        litres = litres + more;
    }
    public int getLitres() {
        return litres;
    }
}
// File: Example.java
public class Example {
    public static void main(String[] args) {
        Bucket pail = new Bucket();
        pail.add(4);
        System.out.println(pail.getLitres());
        pail.add(3);
        System.out.println(pail.getLitres());
        System.out.println("room left: " + (10 - pail.getLitres()));
    }
}
```

Output:

```text
4
7
room left: 3
```

### Walk through it

| Box part | Java line |
|---|---|
| - litres: int | private int litres; |
| + add(more: int): void | public void add(int more) |
| + getLitres(): int | public int getLitres() |

| Call | litres after it | Prints |
|---|---|---|
| new Bucket() | 0 | |
| pail.add(4) | 4 | |
| first getLitres() | 4 | 4 |
| pail.add(3) | 7 | |
| second getLitres() | 7 | 7 |
| last println | 7 | room left: 3 |

Each line of the box became one member of the class. The box has no code inside it: the diagram says what the class has, and the Java says how each method works.

### Watch out

- A minus sign means private. Writing an attribute as public breaks the diagram.
- The order in an attribute is name first, then the type: litres: int. Java writes it the other way round: int litres.
- Match every return type in the box. A method drawn as + add(more: int): void must be void in Java, and + getLitres(): int must return an int.
