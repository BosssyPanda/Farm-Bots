# Clean the Readings

The Observatory studies the moisture sensors. A good reading is 0 to 100. The sensor writes -1 when it missed a reading, and sometimes a wild value above 100. The farm calls your 3 methods with lists of 1 to 10 values.

- clean: drop every missing reading (-1) and every outlier (above 100). Keep the rest in order. clean({40, -1, 250, 55}) is {40, 55}. When nothing is good, return an empty array.
- fillGaps: the list holds good readings and -1 gaps, with at least one good reading. Replace each gap with the mean of the good readings (their sum divided by their count, whole-number division). The array keeps its length. fillGaps({40, -1, 55}) is {40, 47, 55}.
- rescale: all readings are good, and there is at least one. Stretch them onto 0 to 100: each becomes (value - min) * 100 / (max - min). When every value is the same, each becomes 0. rescale({20, 30, 40}) is {0, 50, 100}.

The code you start with has the outer lines of all 3 methods written. 3 places are left for you: the 2nd loop of clean, the if block of fillGaps and the scaling loop of rescale. Until they are done, the methods return arrays of zeros.

## Lesson: Cleaning data (A4.2.1)

### Why here

The Observatory predicts the harvest from sensor data. A model learns whatever is in its data, mistakes included. Bossy wants the readings cleaned before any prediction is made.

### Explain

Real data is messy. 6 common problems:

- **Missing values** are readings that were never recorded. Here the sensor writes -1.
- **Outliers** are values far outside the normal range. A moisture reading of 250 cannot be right.
- **Duplicates** are rows that appear twice and count twice.
- **Wrong values** are plain mistakes, such as 55 typed where 5 was meant.
- **Wrong format** means data in an odd shape, such as a date written 3 ways. Transform it into 1 format.
- **Irrelevant data** does not help the prediction. Filter it out.

2 ways to fix a bad value:

- **Deletion** drops the bad row. It is simple, but it throws away the good columns of that row too.
- **Imputation** fills the gap with a sensible value, such as the mean of the good values, or a value that a model predicts.

Features can also sit on very different scales. Rain may run 0 to 50 while sun runs 0 to 5000. A feature with big numbers can dominate one with small numbers. 2 fixes:

- **Normalization** rescales every feature onto the same range, such as 0 to 100.
- **Standardization** shifts and scales a feature so its mean is 0 and its standard deviation is 1.

### Worked example

```java
public class Example {
    public static void main(String[] args) {
        int[] sensor = {7, 7, 9, 9, 9, 4, 7};
        int[] kept = new int[sensor.length];
        int count = 0;
        for (int i = 0; i < sensor.length; i++) {
            if (i == 0 || sensor[i] != sensor[i - 1]) {
                kept[count] = sensor[i];
                count++;
            }
        }
        System.out.println("before: " + sensor.length);
        System.out.println("after: " + count);
        for (int i = 0; i < count; i++) {
            System.out.println("kept " + kept[i]);
        }
    }
}
```

Output:

```text
before: 7
after: 4
kept 7
kept 9
kept 4
kept 7
```

### Walk through it

| i | sensor[i] | same as the one before? | kept so far |
|---|---|---|---|
| 0 | 7 | first value, keep | 7 |
| 1 | 7 | yes, skip | 7 |
| 2 | 9 | no, keep | 7, 9 |
| 3 | 9 | yes, skip | 7, 9 |
| 4 | 9 | yes, skip | 7, 9 |
| 5 | 4 | no, keep | 7, 9, 4 |
| 6 | 7 | no (the one before is 4), keep | 7, 9, 4, 7 |

The loop removes repeated neighbours, so 7 values shrink to 4. The last 7 stays because it is not next to another 7. The array kept is as long as the input, and count says how much of it is used.

### Watch out

- Count first, or track how many you kept. A new array must be the right length, with no leftover zeros.
- Whole-number division drops the remainder. A mean of 47.5 becomes 47.
- Check for a range of zero before you divide by (max - min).
