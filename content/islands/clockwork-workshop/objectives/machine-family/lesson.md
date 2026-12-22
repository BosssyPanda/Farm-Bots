# Machine Family

The workshop runs a line of machines. The farm calls 2 methods of Strategy, and Strategy builds your machines. Strategy.java and Machine.java are given. You write 2 classes that extend Machine.

- Press (Press.java): constructor Press(int power). Its output(hours) is the normal output plus 10 more for each hour. A press with power 4 for 3 hours makes 4 * 3 + 10 * 3 = 42. Its name() is "Press".
- Mill (Mill.java): constructor Mill(int power, int sails). Its output(hours) is the normal output times its number of sails. A mill with power 4 and 3 sails for 3 hours makes 4 * 3 * 3 = 36. Its name() is "Mill".
- total adds up the output of every machine in the line. names joins the name() of every machine with single spaces: "Machine Press Mill Mill".

The code you start with has both classes, but they override nothing. Every press and mill acts like a plain Machine, so the totals are too low and every name says Machine.

## Lesson: Inheritance (B3.2.1)

### Why here

The workshop has many machines that share most of their work. Writing the shared part once, in Machine, keeps every machine in step. Bossy only wants the new parts written.

### Explain

**Inheritance** lets one class take the fields and methods of another class. The class that gives is the **superclass** (here Machine). The class that receives is the **subclass** (Press and Mill). You write **extends** to link them. This is **reuse**: the subclass gets the superclass code for free.

A subclass can add new fields and methods of its own. It can also **override** a method: it writes a method with the same name and parameters, and that version is used instead. Put @Override above it. Then Java stops with an error if you got the name wrong.

2 uses of the word **super**:

- **super(...)** calls the superclass constructor. It must be the first line of the subclass constructor. If you do not write it, Java adds super() for you, and that fails when the superclass has no constructor without parameters.
- **super.method()** runs the superclass version of a method, from inside an override.

An **access modifier** says who may use a field or method:

| Modifier | Who can use it |
|---|---|
| private | this class only |
| (none, default) | classes in the same package |
| protected | the same package and every subclass |
| public | everyone |

A good test for inheritance is **is-a**. A press is a machine, so Press extends Machine. A press is not a sail, so do not make Press extend Sail.

### Worked example

```java
// File: Animal.java
public class Animal {
    protected int legs;
    public Animal(int legs) {
        this.legs = legs;
    }
    public String sound() {
        return legs + " legs";
    }
}
// File: Dog.java
public class Dog extends Animal {
    public Dog() {
        super(4);
    }

    @Override
    public String sound() {
        return super.sound() + " and woof";
    }
}
// File: Example.java
public class Example {
    public static void main(String[] args) {
        System.out.println(new Animal(2).sound());
        System.out.println(new Dog().sound());
    }
}
```

Output:

```text
2 legs
4 legs and woof
```

### Walk through it

| Step | What happens |
|---|---|
| new Animal(2) | legs is 2 |
| sound() on it | returns "2 legs" |
| new Dog() | Dog's constructor runs super(4), so legs is 4 |
| sound() on the dog | Dog's version runs: super.sound() gives "4 legs", then " and woof" is added |

Dog never declares legs or writes "legs" itself. It reuses both from Animal and adds only what is new.

### Watch out

- Forgetting super(...) when the superclass constructor needs arguments is a compile error.
- A private field of the superclass cannot be used in the subclass. Use protected, or call a method.
- If the name or the parameters differ even a little, you have written a new method, not an override. @Override catches this.
