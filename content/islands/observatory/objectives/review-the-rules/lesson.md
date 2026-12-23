# Review the Rules

The observatory's rules for its machines were written years ago, and the machines have changed since. Rules must be looked at again as technology grows. The farm calls 3 methods.

- yearsToReview: a technology has users people now and gains growth more people each year. Its guidelines must be reassessed once it has more than reviewAt users. It returns how many years pass until then. It returns 0 when the users are above reviewAt already.
- countPervasive: reach[i] is how many people technology i touches. A technology is pervasive when it reaches more than reviewAt people. It returns how many technologies are pervasive.
- accessGap: access[i] is the percent of group i that can use a technology. It returns the largest percent minus the smallest percent. A big gap means unequal access.

Example: yearsToReview with 3 users, growth 4 and reviewAt 20 returns 5. The users are 3, 7, 11, 15, 19 and then 23. countPervasive with reach {50, 900, 300, 1200} and reviewAt 400 returns 2. accessGap with {70, 20, 55} returns 50.

More than means more: exactly reviewAt users is not enough yet, and a reach of exactly reviewAt does not count. The code you start with returns 0 from all 3 methods.

## Lesson: Technology and Society (A4.4.2)

### Why here

The observatory's machines now watch, predict and decide in many parts of daily life. Guidelines that suited the first machines may not suit the new ones. Bossy must know when a rule needs a fresh look, and who is affected.

### Explain

To **discuss** is to give a balanced review. It has arguments for and against, from more than 1 point of view, and a conclusion. The question here is how far computer technology belongs in daily life.

**Why guidelines must be reassessed.** Technology changes faster than rules. A guideline written for an old tool can miss a new risk, such as a camera that now recognizes faces. More users also change the stakes. A harm to 10 people is small, and the same harm to 10 million is not. So guidelines need review dates and triggers, such as growth past a set number of users. People who are affected should have a voice in the review.

**Emerging technologies** and their effects on society, individual rights, privacy and equity:

- **Quantum computing** uses the rules of quantum physics to solve some problems far faster. For: new medicines and better planning. Against: it may break the codes that protect private data today, so privacy and security need new methods. Few groups can afford it, which raises a question of equity.
- **Augmented reality (AR)** adds digital items to the real view. **Virtual reality (VR)** replaces the view with a digital world. For: training, teaching and visiting places from afar. Against: headsets can record eye movement, body movement and surroundings, which is private data. Cost can leave some people out, and long use can harm health.
- **Pervasive use of AI** means AI inside most services and devices. For: faster, cheaper services that reach more people. Against: bias can spread to millions of decisions at once. Jobs can change, and people can be watched all the time. Someone must stay accountable for the decisions.

**Individual rights** include privacy, consent and freedom from unfair treatment. **Equity** means fair access and fair results, not the same treatment for all.

### Worked example

The 3 methods count the years to a review, find widely used technologies and measure the gap in access.

```java
public class Example {
    static int yearsToReview(int users, int growth, int reviewAt) {
        int years = 0;
        while (users <= reviewAt) {
            users = users + growth;
            years++;
        }
        return years;
    }

    static int countPervasive(int[] reach, int reviewAt) {
        int pervasive = 0;
        for (int i = 0; i < reach.length; i++) {
            if (reach[i] > reviewAt) {
                pervasive++;
            }
        }
        return pervasive;
    }

    static int accessGap(int[] access) {
        int most = 0;
        int least = 100;
        for (int i = 0; i < access.length; i++) {
            if (access[i] > most) {
                most = access[i];
            }
            if (access[i] < least) {
                least = access[i];
            }
        }
        return most - least;
    }

    public static void main(String[] args) {
        System.out.println("years to review: " + yearsToReview(3, 4, 20));
        System.out.println("pervasive: " + countPervasive(new int[] {50, 900, 300, 1200}, 400));
        System.out.println("access gap: " + accessGap(new int[] {70, 20, 55}));
    }
}
```

Output:

```text
years to review: 5
pervasive: 2
access gap: 50
```

### Walk through it

| Method | What happens | Result |
|---|---|---|
| yearsToReview | Users go 3, 7, 11, 15, 19, then 23 | 5 years |
| countPervasive | Only 900 and 1200 are above 400 | 2 |
| accessGap | The largest is 70 and the smallest is 20 | 50 |

After 5 years the technology has more than 20 users, so its guidelines are due for review. 2 of the 4 technologies are pervasive, and they matter most for society. A gap of 50 points shows that 1 group has far less access than another.

### Watch out

- A number can flag a problem, but it cannot judge it. A person must weigh the benefits against the harms.
- Reassessing is not a 1 time job. New technology brings new questions, so reviews repeat.
- Equity is not equality. Fair access can mean extra help for the group with the least.
- A technology with a harm for some can still be good for many. A discussion shows both sides.
- Rights can pull against each other, such as privacy and safety. The guideline must say how to choose.
