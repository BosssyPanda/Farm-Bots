# Load the Warehouse

The tower keeps a warehouse of sales: 1 value for each day, counted in dollars. Each night, 2 kinds of shops send in new sales. Shops of the first kind count in dollars. Shops of the second kind count in cents, and 100 cents are 1 dollar. The farm gives you 3 lists and calls 2 methods.

- load: returns a new list with the old history first, then the dollars values, then each cents value turned into whole dollars. Whole dollars drop the leftover cents. The old history must stay exactly as it was.
- runningTotal: returns a list as long as the history. Place i holds the total of the history from place 0 up to place i.

Example: the history {5, 7}, the dollars {3} and the cents {450, 99}. The cents become 4 and 0, so load returns {5, 7, 3, 4, 0}. For that list, runningTotal returns {5, 12, 15, 19, 19}.

Every test sends at least 1 new value. Cents are never negative, so no value turns negative. The starter returns the old history from load and an empty list from runningTotal.

## Lesson: Data Warehouses (A3.4.2)

### Why here

The tower records every harvest, and the farm now wants to study years of them. The tables that run the daily work are built for fast changes, not for study. A warehouse is built for study, so Bossy must load it with care.

### Explain

A **data warehouse** is a large store of historical data, collected from many sources and kept for analysis. Its main job is **business intelligence**: using the data to see patterns and to make decisions. The IB asks you to **explain** its objectives, which means to give the reasons and the causes. The warehouse has 6 traits, and each one has a reason.

- **Append-only data**: new data is added at the end, and old data is not edited or deleted. This keeps the full history safe.
- **Subject-oriented data**: data is grouped by subject, such as sales or harvests, and not by the program that made it. A question about 1 subject finds all its data in 1 place.
- **Integrated data**: data from many sources is changed to 1 format, with the same units, names and codes. Without this, dollars and cents would be added together by mistake.
- **Time-variant data**: every record carries a time, such as the day. This shows how a value changes over time, so trends can be compared.
- **Non-volatile data**: once data is stored, normal use does not change it or remove it. Analysts get the same answer today and next month.
- **Data optimized for query performance**: the layout suits reading. Totals can be worked out ahead of time, so a question needs 1 lookup and not a long scan.

Together these make storage and analysis **efficient**: data is kept once, in 1 clean format, and is quick to read.

### Worked example

The method load builds a new array and never edits the old history. The method runningTotal works out every total once.

```java
public class Example {
    static int[] load(int[] history, int[] dollars, int[] cents) {
        int[] result = new int[history.length + dollars.length + cents.length];
        int next = 0;
        for (int i = 0; i < history.length; i++) {
            result[next] = history[i];
            next++;
        }
        for (int i = 0; i < dollars.length; i++) {
            result[next] = dollars[i];
            next++;
        }
        for (int i = 0; i < cents.length; i++) {
            result[next] = cents[i] / 100;
            next++;
        }
        return result;
    }

    static int[] runningTotal(int[] history) {
        int[] totals = new int[history.length];
        int sum = 0;
        for (int i = 0; i < history.length; i++) {
            sum = sum + history[i];
            totals[i] = sum;
        }
        return totals;
    }

    public static void main(String[] args) {
        int[] history = {5, 7};
        int[] now = load(history, new int[] {3}, new int[] {450, 99});
        System.out.println("old history still has " + history.length + " values");
        System.out.println("new history has " + now.length + " values");
        int[] totals = runningTotal(now);
        for (int i = 0; i < now.length; i++) {
            System.out.println("day " + i + ": " + now[i] + ", total " + totals[i]);
        }
    }
}
```

Output:

```text
old history still has 2 values
new history has 5 values
day 0: 5, total 5
day 1: 7, total 12
day 2: 3, total 15
day 3: 4, total 19
day 4: 0, total 19
```

### Walk through it

| Trait | Where it shows in the program |
|---|---|
| Append-only, non-volatile | The old values are copied, never changed |
| Integrated | The cents are turned into dollars first |
| Time-variant | Each place is 1 day, in order |
| Query performance | Totals are made once, then read |

The new history has 5 values. The cents 450 and 99 become 4 and 0, because 450 / 100 is 4 and 99 / 100 is 0. The totals are 5, 12, 15, 19 and 19. A question such as "what were the sales up to day 2?" now reads place 2.

### Watch out

- A warehouse does not replace old values. Writing into the old array would break the append-only trait.
- Dividing 2 ints drops the fraction, so 99 / 100 is 0. That is the rule for whole dollars here.
- Subject-oriented means grouped by subject, such as sales. It does not mean the data is about 1 person.
- A warehouse is not for the daily updates of the farm's shop. Those belong to the operational database, which keeps only current data.
- Time-variant data is kept for every period, so the warehouse grows. This is the cost of a full history.
