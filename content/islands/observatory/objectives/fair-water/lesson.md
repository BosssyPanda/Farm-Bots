# Fair Water

The observatory runs a rule that decides which request gets water. The rule learned from past answers. The farm gives you 2 lists with one entry for each request. village[i] is 0 when request i came from Hill and 1 when it came from Dale. approved[i] is 1 when the rule gave that request water, else 0. The farm calls 3 methods with them.

- approvalRate: the share of the requests of one village that the rule approved, as a double from 0.0 to 1.0. The village is the third argument, group.
- gap: how far apart the rates of Hill and Dale are. A gap is never negative.
- isUnfair: true when the gap is more than limit, a double such as 0.2.

Example: village {0, 0, 1, 1} and approved {1, 1, 1, 0}. Hill's rate is 1.0, Dale's is 0.5, so the gap is 0.5. With the limit 0.2, isUnfair returns true. Both villages send at least 1 request in every test, so you never divide by 0. With a gap exactly equal to the limit, isUnfair returns false.

The code you start with returns 0.0 from approvalRate and gap, and false from isUnfair.

## Lesson: Is the Rule Fair? (A4.4.1)

### Why here

The observatory now has a rule that decides who gets water, and people cannot ask the rule why. A rule can work well for one village and badly for the other. Bossy needs a number that shows it, because a number can be checked and a feeling cannot.

### Explain

Machine learning builds a rule from examples. The examples are the **training data**, so the data is the first place to look when a rule treats people differently.

- **Bias** is a result that favours one group over another without a good reason. It often comes from the training data. If 6 of the 8 examples came from Hill, the rule learns Hill's requests well and Dale's badly. The data is unbalanced, and nobody had to mean any harm.
- **Algorithmic fairness** means the rule treats the groups equally in what matters. One way to measure it is to work out each group's approval rate and compare them. There is more than 1 way to define fair, so people must choose one and say which.
- **Accountability** means a named person or group answers for what the rule does and can put it right.
- **Transparency** means people can find out that a rule is used, what data it uses and why it decided. A rule that nobody can explain cannot be checked.
- **Consent** means people agreed, knowing what for, to their data being used to train the rule.
- **Privacy** is the right to keep personal facts to yourself. A model can give such facts away, even when names are removed.
- **Security** means protecting the data and the model from theft and from tampering, such as someone adding false examples to push the rule one way.
- **Effect on society and the environment.** A rule used at scale changes who gets jobs, services and help, and a biased one can widen a gap between groups. Training large models also uses a lot of electricity, cooling water and hardware.
- **Online communication.** Machine learning chooses which posts people see, filters spam and flags abuse. It can spread **misinformation** (false content), remove one group's posts more often (bias), power automatic accounts that carry out **online harassment**, and weaken **anonymity** and privacy by linking accounts to real people.

### Worked example

```java
public class Example {
    public static void main(String[] args) {
        int[] village = {0, 0, 1, 0, 0, 0, 1, 0};
        int[] approved = {1, 1, 0, 1, 1, 0, 1, 1};
        int[] asked = new int[2];
        int[] water = new int[2];
        for (int i = 0; i < village.length; i++) {
            asked[village[i]]++;
            water[village[i]] = water[village[i]] + approved[i];
        }
        for (int g = 0; g < 2; g++) {
            System.out.println("village " + g + ": " + water[g] + " of " + asked[g] + " approved = " + 100 * water[g] / asked[g] + "%");
        }
        int hill = 100 * water[0] / asked[0];
        int dale = 100 * water[1] / asked[1];
        System.out.println("gap: " + Math.abs(hill - dale) + " points");
    }
}
```

Output:

```text
village 0: 5 of 6 approved = 83%
village 1: 1 of 2 approved = 50%
gap: 33 points
```

### Walk through it

| Village | Requests | Approved | Rate |
|---|---|---|---|
| 0 (Hill) | 6 | 5 | 5 / 6 = 83% |
| 1 (Dale) | 2 | 1 | 1 / 2 = 50% |

The villages are rated one at a time: each rate divides by that village's own requests. The gap is 83 - 50 = 33 points. A person then decides whether 33 is too much, and checks the training data for the cause. Here Hill sent 3 times as many examples as Dale.

### Watch out

- Divide by the village's own requests, not by all the requests. Dividing by all 8 would give 62 and 12, and a gap of 50.
- Dividing 2 ints drops the fraction: 5 / 6 is 0. Make one side a double first, as in (double) water / asked.
- Take the absolute value of the difference with Math.abs, or the gap goes negative when Dale does better than Hill.
- A gap is a warning, not proof. People must still look at the data and ask who is accountable.
