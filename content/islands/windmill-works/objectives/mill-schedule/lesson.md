# Mill Schedule

Jobs wait for the one millstone. They all arrive at time 0, in index order, and job i needs minutes[i] of grinding. The farm calls your 3 methods with many different job lists, from 1 to 6 jobs.

- fcfsWait: first come, first served. Return each job's waiting time before it starts. fcfsWait({5, 3, 2}) is {0, 5, 8}.
- roundRobinFinish: the jobs take turns in index order. A turn lasts up to slice minutes; a job that still needs time waits for its next turn, and finished jobs are skipped. Return the time each job finishes. roundRobinFinish({5, 3, 2}, 2) is {10, 9, 6}: job 0 runs to time 2, job 1 to 4, job 2 to 6 and is done, job 0 to 8, job 1 to 9 and is done, job 0 to 10 and is done.
- priorityOrder: return the order the jobs run in, as job indexes. The highest priority number goes first; equal priorities run in index order. priorityOrder({2, 5, 2}) is {1, 0, 2}.

The code you start with has the outer lines of all 3 methods written. 3 places are left for you: the 2 lines of fcfsWait, the turn length of roundRobinFinish and the if block of priorityOrder. Until they are done it fails on the first list.

## Lesson: Scheduling (A1.3.3)

### Why here

One millstone, many jobs. Someone must decide who grinds next. A computer has the same problem with its processor, and the operating system makes that call.

### Explain

The operating system shares the processor among waiting **processes**. A **scheduler** is the part that picks which process runs next. 4 common ways to pick:

- **First come, first served**: run the jobs in the order they arrived. It is simple, but one long job holds everyone up.
- **Round robin**: each process gets a short **time slice** in turn, then goes to the back of the line if it is not done. It is fair and the system stays responsive, but there is more switching between processes.
- **Priority**: each process has a priority and the most important runs first. A low priority process may wait a very long time.
- **Multilevel queue**: several queues, for example one for system jobs and one for user jobs, each with its own rule.

| Method | Good | Weak |
|---|---|---|
| First come, first served | simple, easy to follow | a long job blocks short ones |
| Round robin | fair, quick first response | more switching |
| Priority | important jobs first | low priority may wait too long |
| Multilevel queue | different rules for different kinds of job | harder to set up |

### Worked example

```java
public class Example {
    public static double averageWait(int[] minutes) {
        int clock = 0;
        int total = 0;
        for (int i = 0; i < minutes.length; i++) {
            total = total + clock;
            clock = clock + minutes[i];
        }
        return (double) total / minutes.length;
    }

    public static void main(String[] args) {
        int[] longFirst = {9, 3, 3};
        int[] shortFirst = {3, 3, 9};
        System.out.println("long job first: " + averageWait(longFirst));
        System.out.println("short job first: " + averageWait(shortFirst));
    }
}
```

Output:

```text
long job first: 7.0
short job first: 3.0
```

### Walk through it

| Order | Job | Waits (the clock) | Clock after |
|---|---|---|---|
| 9, 3, 3 | first | 0 | 9 |
| | second | 9 | 12 |
| | third | 12 | 15 |
| 3, 3, 9 | first | 0 | 3 |
| | second | 3 | 6 |
| | third | 6 | 15 |

The first order has total waiting 0 + 9 + 12 = 21, which is 7.0 on average. The second has 0 + 3 + 6 = 9, which is 3.0. The same jobs, in a different order, wait much less.

### Watch out

- In round robin a job may need several turns. Keep a count of the minutes it still needs, and do not stop after one pass.
- The clock moves by the minutes actually run: Math.min(slice, minutes left), not always slice.
- When priorities are equal, the job with the lower index goes first. Pick with a strict "higher than", not "higher or equal".
