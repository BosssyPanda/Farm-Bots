# 3 Ways to Learn

The observatory trains programs in 3 ways. The farm gives you the training data as lists of whole numbers and calls 3 methods.

- labelOf: size[i] is the size of example i and label[i] is its label, from 0 to 2. Given a new size, it returns the label of the example whose size is closest to the new one.
- countGroups: the values come in order, smallest first. It returns how many groups there are. The first value starts the first group. Each value more than maxJump above the value before it starts a new group.
- bestAction: action[i] is the action tried in trial i and reward[i] is the reward it earned. The actions are numbered from 0 up to actions minus 1. It returns the action with the largest total reward.

Example: size {2, 6, 9}, label {0, 1, 2} and new size 7. The closest example is size 6, so labelOf returns 1. For the values {1, 2, 3, 10, 11, 20} and maxJump 3, countGroups returns 3. For action {0, 1, 2, 0, 1, 2}, reward {1, 4, 2, 3, 5, 0} and 3 actions, the totals are 4, 9 and 2. So bestAction returns 1.

In every test, 1 example alone is closest and 1 action alone is best. A jump of exactly maxJump stays in the group. The code you start with returns 0 from all 3 methods.

## Lesson: Kinds of Learning (A4.1.1)

### Why here

The observatory must predict the harvest, and a machine can learn how to do that in different ways. The way depends on what the data offers: right answers, no answers, or only rewards. Bossy must know which way fits which job.

### Explain

**Machine learning** lets a program improve at a task from data instead of from rules that a person wrote. The IB asks you to **describe** the types and their uses. To describe is to give a detailed account of what each type is and how it differs.

- **Supervised learning** trains on **labelled** data: every example comes with its right answer. The program learns to give the right answer for new examples. Real uses: **medical imaging diagnostics**, where doctors label the scans. Also **sentiment analysis**, where reviews are labelled good or bad.
- **Unsupervised learning** uses data with no labels. The program finds structure for itself, such as groups of similar items or items that appear together. Real use: **market basket analysis**, which finds products that shoppers buy together.
- **Reinforcement learning** has an agent that tries actions in a setting and gets a reward or a penalty. It learns to choose actions that give the largest reward over time. Real use: **robotics navigation**, where a robot learns a route by trial and error.
- **Deep learning** uses neural networks with many layers. Each layer finds features in the layer before. So the network can learn from raw data such as pixels or words. It needs a lot of data and computing power. Real use: **object detection and classification** in images, and **natural language processing**, which is working with human language.
- **Transfer learning** starts from a model trained on 1 task. It trains the model a little more on a related task. This saves data and time. Real use: a model trained on everyday photos is adapted to find a disease in scans.

### Worked example

The 3 methods act out 3 kinds of learning. The first copies a label, the second finds groups and the third prefers the action that earned most.

```java
public class Example {
    static int labelOf(int[] size, int[] label, int newSize) {
        int near = 0;
        for (int i = 1; i < size.length; i++) {
            if (Math.abs(size[i] - newSize) < Math.abs(size[near] - newSize)) {
                near = i;
            }
        }
        return label[near];
    }

    static int countGroups(int[] values, int maxJump) {
        int groups = 1;
        for (int i = 1; i < values.length; i++) {
            if (values[i] - values[i - 1] > maxJump) {
                groups++;
            }
        }
        return groups;
    }

    static int bestAction(int[] action, int[] reward, int actions) {
        int[] score = new int[actions];
        for (int i = 0; i < action.length; i++) {
            score[action[i]] = score[action[i]] + reward[i];
        }
        int best = 0;
        for (int a = 1; a < actions; a++) {
            if (score[a] > score[best]) {
                best = a;
            }
        }
        return best;
    }

    public static void main(String[] args) {
        System.out.println("label: " + labelOf(new int[] {2, 6, 9}, new int[] {0, 1, 2}, 7));
        System.out.println("groups: " + countGroups(new int[] {1, 2, 3, 10, 11, 20}, 3));
        System.out.println("best action: " + bestAction(new int[] {0, 1, 2, 0, 1, 2}, new int[] {1, 4, 2, 3, 5, 0}, 3));
    }
}
```

Output:

```text
label: 1
groups: 3
best action: 1
```

### Walk through it

| Kind | What the program uses | What it finds |
|---|---|---|
| Supervised | Sizes with labels | The label of the closest size, 6, is 1 |
| Unsupervised | Values with no labels | 3 groups, split at 3 to 10 and 11 to 20 |
| Reinforcement | Actions with rewards | Action 1 earned 4 + 5 = 9, the most |

Supervised learning needs the labels to copy. Unsupervised learning needs none: the groups come from the data. Reinforcement learning has no labels either, only rewards that say how good each try was.

### Watch out

- Labelled and unlabelled are not about quality. They say whether each example comes with a right answer.
- Deep learning is not a separate kind of data. It is a way to build the model, and it can be supervised, unsupervised or reinforcement.
- Transfer learning needs a related task. A model for photos helps with scans, and rarely with music.
- A reward is not a label. A reward says how good an action was, not which action was right.
- Real systems often mix kinds. A shop may group customers first and then train a supervised model on each group.
