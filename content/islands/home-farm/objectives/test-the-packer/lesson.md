# Test the Packer

The farm has a new packing press. Here is its specification:

- Problem: the press puts crops into packs of a fixed size.
- Inputs: size, the pack size, a whole number from 2 to 9. crops, a whole number from 0 to 10 times size.
- Output: the number of full packs, which is crops / size as a whole number. Left-over crops make no pack.
- Limits: size is never below 2 or above 9; crops is never above 10 times size.
- Success: the answer is right for every allowed input.

You do not write the packer. You write the test plan. The farm calls your method tests with a pack size. Return 1 to 8 tests, separated by single spaces, each written crops:packs. For size 4, "0:0 3:0 4:1" has 3 tests: 0 crops make 0 packs, 3 make 0, 4 make 1. Every test must be right by the spec.

The farm then runs a hidden packer with one bug in it. Your plan passes when at least one of its tests gets a different answer from that packer. The code you start with has one test, and it misses most bugs.

## Lesson: Writing a problem specification (B1.1.1)

### Why here

Bossy will not run a machine that nobody has tested. A test needs a clear spec first: you cannot say what the right answer is until the problem is written down.

### Explain

A **specification** is a precise written description of a problem. It says what to build, not how. A good spec has these parts:

- **Problem statement:** what the program must do, in 1 or 2 lines.
- **Inputs:** what goes in, and what values are allowed.
- **Outputs:** what comes out, for each input.
- **Constraints and limits:** the edges of the allowed inputs, such as the smallest and the largest value.
- **Goals and success criteria:** how you decide that the program is right.

A **success criterion** becomes a **test case**: an input together with the output the spec says it must give. A program passes when every test case gives its expected output.

Bugs hide at edges. A **boundary value** is a value at the edge of a range. Test the smallest value, the largest value, and each side of every edge: one below, the edge itself, one above. Programs written with a wrong sign, a wrong plus or minus one, or a wrong limit fail exactly there.

### Worked example

The spec for this ticket office: under 13 pays 5, 13 to 64 pays 10, 65 and over pays 7.

```java
public class Example {
    public static int price(int age) {
        if (age < 13) {
            return 5;
        }
        if (age < 65) {
            return 10;
        }
        return 7;
    }

    public static void check(int age, int expected) {
        System.out.println("age " + age + ": expected " + expected + ", got " + price(age));
    }

    public static void main(String[] args) {
        check(12, 5);
        check(13, 10);
        check(64, 10);
        check(65, 7);
    }
}
```

Output:

```text
age 12: expected 5, got 5
age 13: expected 10, got 10
age 64: expected 10, got 10
age 65: expected 7, got 7
```

### Walk through it

The spec has 2 edges, at 13 and at 65.

| Test | Which side of an edge | Expected | Got |
|---|---|---|---|
| 12 | just below 13 | 5 | 5 |
| 13 | on the edge | 10 | 10 |
| 64 | just below 65 | 10 | 10 |
| 65 | on the edge | 7 | 7 |

Each test sits next to an edge. If price used age <= 13 by mistake, the test at 13 would show it at once.

### Watch out

- Do not test only the easy middle values. A bug at an edge slips past them.
- A test is only useful if its expected answer is right by the spec. Work it out from the spec, not from the program.
- Check the limits. A test with an input the spec does not allow proves nothing.
