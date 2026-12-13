# Crop Oracle

Past seasons give pairs: rain[i] and harvest[i]. The Observatory fits the straight line harvest = slope * rain + intercept to them. With n pairs, x the rain values and y the harvests:

- slope = (n * sum(x * y) - sum(x) * sum(y)) / (n * sum(x * x) - sum(x) * sum(x))
- intercept = (sum(y) - slope * sum(x)) / n

The farm calls three methods, each with the rain list and the harvest list (2 to 8 pairs, with at least two different rain values):

- slope: the slope of the line. For rain {1, 2, 3} and harvest {5, 7, 9} it is 2.0.
- intercept: the intercept of the line. For the same data it is 3.0.
- predict: the harvest the line gives for the next rain, slope * nextRain + intercept. For the same data and nextRain 10 it is 23.0.

Do the sums and the divisions with doubles, so the decimals stay. The starter returns 0.0 from all three. Make them fit the line.

## Lesson: Fitting a line (A4.3.1)

### Why here

The Observatory wants next season's harvest before the seeds go in. If rain and harvest move together, a line through the past seasons gives a good guess.

### Explain

**Linear regression** predicts a number, a continuous outcome such as a harvest, from another number. The input is the **independent variable** (here the rain). The thing predicted is the **dependent variable** (here the harvest), because it depends on the rain.

The model is a straight line with two numbers:

- The **slope** is the extra harvest for each extra unit of rain.
- The **intercept** is the harvest at zero rain.

Many lines could pass near the points. **Least squares** picks the line whose errors are smallest in one sense: take each point's distance above or below the line, square it, and add them up. The best line has the smallest total.

How good is the line? **r squared** (r²) says how much of the variation in the harvest the line explains. It runs from 0 (none of it) to 1 (all of it).

### Worked example

```java
public class Example {
    public static void main(String[] args) {
        int[] sun = {1, 2, 3, 4};
        int[] melons = {3, 5, 5, 8};
        double n = sun.length;
        double sumX = 0;
        double sumY = 0;
        double sumXY = 0;
        double sumXX = 0;
        for (int i = 0; i < sun.length; i++) {
            sumX = sumX + sun[i];
            sumY = sumY + melons[i];
            sumXY = sumXY + sun[i] * melons[i];
            sumXX = sumXX + sun[i] * sun[i];
        }
        double slope = (n * sumXY - sumX * sumY) / (n * sumXX - sumX * sumX);
        double intercept = (sumY - slope * sumX) / n;
        System.out.println("slope " + slope);
        System.out.println("intercept " + intercept);
        System.out.println("prediction for 5 hours " + (slope * 5 + intercept));
    }
}
```

Output:

```text
slope 1.5
intercept 1.5
prediction for 5 hours 9.0
```

### Walk through it

| Quantity | Value |
|---|---|
| n | 4 |
| sum of x | 10 |
| sum of y | 21 |
| sum of x * y | 3 + 10 + 15 + 32 = 60 |
| sum of x * x | 1 + 4 + 9 + 16 = 30 |

The slope is (4 * 60 - 10 * 21) / (4 * 30 - 10 * 10) = 30 / 20 = 1.5. The intercept is (21 - 1.5 * 10) / 4 = 1.5. For 5 hours of sun the line gives 1.5 * 5 + 1.5 = 9.0 melons. Here the data is sun against melons, but the method is the same as for rain against harvest.

### Watch out

- Keep the sums in double. With int sums, the division drops the decimals and the line is wrong.
- The bottom of the slope fraction is 0 when every x is the same. A line needs at least two different x values.
- A line is a guess. Far outside the data it can predict nonsense, such as a negative harvest.
