# Mine the Cube

The warehouse holds the farm's sales as a table of numbers. sales[shop][month] is how many crates 1 shop sold in 1 month. Each row is a shop and each column is a month. The farm calls 3 methods.

- slice: returns the total of 1 month across all shops. The month is the second argument.
- rollUp: returns the total of 1 shop across all months. The shop is the second argument.
- countAnomalies: returns how many values in a list lie more than maxGap away from the average. The average is the total divided by how many values there are, as a whole number.

Example: sales {{3, 1, 4}, {2, 5, 1}}. slice with month 1 returns 6, and rollUp with shop 0 returns 8. For the values {20, 22, 21, 80, 19, 20} the average is 30. With maxGap 15 only 80 lies that far away, so countAnomalies returns 1.

Every test has at least 2 shops and 3 months, and the table is never square. No value lies exactly maxGap away from the average. The starter returns 0 from all 3 methods.

## Lesson: OLAP and Data Mining (A3.4.3)

### Why here

The warehouse holds years of sales, and nobody can read them all. The farm needs summaries for quick answers and a way to find what nobody thought to ask. Bossy needs both skills: summing a table in different directions, and spotting the odd value.

### Explain

**Online analytical processing (OLAP)** is a set of tools for answering analysis questions quickly on the large data of a warehouse. The data is viewed as a **cube**: each **dimension** is a way to group the data, such as shop, month or product, and each cell holds a measure, such as crates sold. OLAP supports **business intelligence** because managers can look at the same data from many sides within seconds. Its main moves are these.

- **Roll up**: summarise to a higher level, such as total sales of a shop over all months.
- **Drill down**: the reverse. Go from a total to finer detail, such as a month, then a day.
- **Slice**: fix 1 dimension at a value, such as all shops in month 2.
- **Dice**: fix a range on several dimensions, such as 2 shops and 3 months.
- **Pivot**: turn the cube to swap rows and columns, to see it from another side.

**Data mining** searches a large data set for patterns that no one asked for. To **explain** its role, say what each technique finds and what the finding is worth.

- **Classification** puts an item into 1 of the known groups, learned from items already labelled. Use: spotting a likely buyer.
- **Clustering** groups similar items without labels. Use: finding types of customers.
- **Regression** predicts a number from other numbers. Use: forecasting next month's sales.
- **Association rule discovery** finds items that occur together. Use: shoppers who buy bread often buy butter.
- **Sequential pattern discovery** finds events that follow each other in time. Use: a login, then a big purchase.
- **Anomaly detection** finds values far from normal. Use: fraud and faulty sensors.

Data mining extracts meaningful information from large data sets: facts that are true, new and useful. It links to machine learning.

### Worked example

The 3 methods work on a table of 2 shops and 3 months. The list in main has 1 value far from the rest.

```java
public class Example {
    static int slice(int[][] sales, int month) {
        int total = 0;
        for (int shop = 0; shop < sales.length; shop++) {
            total = total + sales[shop][month];
        }
        return total;
    }

    static int rollUp(int[][] sales, int shop) {
        int total = 0;
        for (int month = 0; month < sales[shop].length; month++) {
            total = total + sales[shop][month];
        }
        return total;
    }

    static int countAnomalies(int[] values, int maxGap) {
        int sum = 0;
        for (int i = 0; i < values.length; i++) {
            sum = sum + values[i];
        }
        int average = sum / values.length;
        int odd = 0;
        for (int i = 0; i < values.length; i++) {
            if (Math.abs(values[i] - average) > maxGap) {
                odd++;
            }
        }
        return odd;
    }

    public static void main(String[] args) {
        int[][] sales = {{3, 1, 4}, {2, 5, 1}};
        System.out.println("slice of month 1: " + slice(sales, 1));
        System.out.println("roll up of shop 0: " + rollUp(sales, 0));
        int[] values = {20, 22, 21, 80, 19, 20};
        System.out.println("anomalies: " + countAnomalies(values, 15));
    }
}
```

Output:

```text
slice of month 1: 6
roll up of shop 0: 8
anomalies: 1
```

### Walk through it

| Call | Cells added | Result |
|---|---|---|
| slice, month 1 | sales[0][1] + sales[1][1] = 1 + 5 | 6 |
| rollUp, shop 0 | 3 + 1 + 4 | 8 |

The values add up to 182, and 182 / 6 is 30 in whole numbers. The distances from 30 are 10, 8, 9, 50, 11 and 10. Only 50 is more than 15, so 1 value is an anomaly.

### Watch out

- A slice adds down a column, so the shop changes. A roll up adds along a row, so the month changes. Mixing them gives the other total.
- Write the row first in sales[shop][month]. Swapping the 2 indexes reads the wrong cell or runs off the table.
- An anomaly is a warning, not an error. A big sale can be real, so a person must look at it.
- The average is pulled toward odd values. A very large value moves it, so check how the limit is chosen.
- OLAP answers questions people ask. Data mining finds patterns nobody asked for.
