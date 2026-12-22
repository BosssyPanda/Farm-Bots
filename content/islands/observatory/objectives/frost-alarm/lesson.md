# Frost Alarm

A single artificial neuron decides whether to sound the frost alarm. The farm calls your 2 methods.

- fire: multiply each input by its weight, add them all up, then add the bias. Return 1 when the total is above 0, otherwise 0. fire({1, 2}, {3, -1}, -1) is 0, because 3 - 2 - 1 = 0, which is not above 0.
- learn: one training step. error is wanted minus what fire gives. Each new weight is the weight plus error times its input. The new bias is the bias plus error. Return the new weights followed by the new bias, so the array is one longer than weights. learn({1, 2}, {3, -1}, -1, 1) is {4, 1, 0}: fire gave 0, so error is 1.

When the neuron is already right, error is 0 and nothing changes. There are 2 to 4 inputs. Each input is a whole number from 0 to 5, never negative; the weights and the bias can be negative.

The code you start with returns 0 and an empty array, so the alarm never rings.

## Lesson: A neuron that learns (A4.3.8)

### Why here

Frost is hard to predict from one reading. Bossy wants an alarm that weighs several sensors and gets better when it is wrong.

### Explain

An **artificial neural network** is made of many simple units joined in layers. The simplest unit is the **perceptron**, a single artificial neuron.

- It takes several **inputs**, such as temperature or wind.
- Each input has a **weight**: a number that says how much that input matters. A negative weight pushes the answer down.
- It adds up each input times its weight, and then adds a **bias**: a number that shifts the total up or down.
- It passes the total through an **activation function**. Here it is a step: a total above 0 gives 1, and anything else gives 0.

**Training** adjusts the weights after each mistake. If the neuron says 0 but 1 was wanted, the weights of active inputs go up. If it says 1 but 0 was wanted, they go down. A right answer changes nothing.

One neuron can only split inputs with a straight line. A network joins neurons in layers: an **input layer** that receives the data, one or more **hidden layers** in the middle, and an **output layer** that gives the answer. A network like this is a **multi-layer perceptron**, and it can model patterns that one neuron cannot.

### Worked example

```java
public class Example {
    static int fire(int a, int b) {
        int weightA = 1;
        int weightB = 1;
        int bias = -1;
        int total = a * weightA + b * weightB + bias;
        if (total > 0) {
            return 1;
        }
        return 0;
    }

    public static void main(String[] args) {
        for (int a = 0; a <= 1; a++) {
            for (int b = 0; b <= 1; b++) {
                System.out.println(a + " AND " + b + " = " + fire(a, b));
            }
        }
    }
}
```

Output:

```text
0 AND 0 = 0
0 AND 1 = 0
1 AND 0 = 0
1 AND 1 = 1
```

### Walk through it

| a | b | total (a + b - 1) | Above 0? | Output |
|---|---|---|---|---|
| 0 | 0 | -1 | no | 0 |
| 0 | 1 | 0 | no | 0 |
| 1 | 0 | 0 | no | 0 |
| 1 | 1 | 1 | yes | 1 |

The bias of -1 means one active input is not enough. Only when both inputs are 1 does the total climb above 0, so this neuron works as an AND gate.

### Watch out

- A total of exactly 0 gives 0. The step needs a total above 0.
- Do not forget the bias in the total, and do not forget to change it in learn.
- learn returns a new array that is one longer than weights. The bias goes last.
