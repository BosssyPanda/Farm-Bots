# Route Planner

The farm network has several routes to the barn network. A router must choose which route the data takes. The farm calls 4 methods with its own numbers and checks what each returns.

- staticCost: costs[r] is the cost of route r, and up[r] is 1 when route r works. A static router always uses route fixed, whatever happens. Return the cost of that route, or -1 when it is down.
- dynamicCost: a dynamic router checks which routes work and uses the cheapest one. Return its cost, or -1 when no route works.
- routersInformed: a change in the network spreads from router to router, 1 hop in each round. hops[r] is how many hops router r is from the change. rounds is how many rounds have passed. Return how many routers know of the change by then. A router at 0 hops knows at once.
- entriesToSet: in a static network, every router needs 1 table entry for each other router, set by hand. Return how many entries all routers need together.

Example: costs {7, 4, 9, 6} and up {1, 0, 1, 1}. staticCost with fixed 1 returns -1, because route 1 is down. dynamicCost returns 6. For hops {0, 1, 2, 3, 4} and 2 rounds, routersInformed returns 3. For 5 routers, entriesToSet returns 20. Every test has at least 2 routes and every cost is 1 or more.

The code you start with returns 0 from every method.

## Lesson: Routing (A2.3.4)

### Why here

When the path to the barn network breaks, data must find another. Bossy must know how a router decides and who keeps its table up to date. It must also know what that costs.

### Explain

A **router** moves data between networks. It keeps a **routing table**, a list that says which link to use for each destination. There are 2 ways to fill and keep that table.

**Static routing:** a person types each route into each router by hand.

- **Process:** for each destination the table names 1 fixed route. The router uses it whatever happens.
- **Advantages:** it is simple, predictable and uses almost no processor time or bandwidth. No messages about routes can be attacked.
- **Disadvantages:** every change is done by hand, so configuration and maintenance take time. If a link fails, data stops until a person changes the table.

**Dynamic routing:** the routers talk to each other and build their tables themselves. A specific routing protocol is not needed for the syllabus.

- **Process:** each router tells its neighbours which networks it can reach, and the cost. Each router then picks the cheapest route that works. When a link fails, the news spreads and the tables change.
- **Advantages:** it adapts at once to a failure, needs little hand work and scales to large networks.
- **Disadvantages:** it is more complex and uses processor time, memory and bandwidth. **Convergence**, the time until all routers agree on the new routes, can leave short periods of wrong routes.

| Factor | Static | Dynamic |
|---|---|---|
| Configuration | by hand, for every router | automatic |
| Maintenance | every change by hand | updates itself |
| Complexity | low | higher |
| Resource usage | very low | higher |
| Convergence | none, no automatic change | takes some rounds |
| Scalability | poor: entries grow fast | good |
| Network size | small networks | large networks |

### Worked example

```java
public class Example {
    public static void main(String[] args) {
        int[] cost = {7, 4, 9, 6};
        int[] up = {1, 0, 1, 1};
        int fixed = 1;
        int staticCost = -1;
        if (up[fixed] == 1) {
            staticCost = cost[fixed];
        }
        int dynamicCost = -1;
        for (int r = 0; r < cost.length; r++) {
            if (up[r] == 1 && (dynamicCost == -1 || cost[r] < dynamicCost)) {
                dynamicCost = cost[r];
            }
        }
        System.out.println("static routing uses route " + fixed + ": cost " + staticCost);
        System.out.println("dynamic routing picks the cheapest route that works: cost " + dynamicCost);
        int routers = 5;
        System.out.println("static tables to set by hand: " + routers * (routers - 1));
        int[] hops = {0, 1, 2, 3, 4};
        int informed = 0;
        for (int r = 0; r < hops.length; r++) {
            if (hops[r] <= 2) {
                informed++;
            }
        }
        System.out.println("after 2 rounds " + informed + " of " + routers + " routers know the change");
    }
}
```

Output:

```text
static routing uses route 1: cost -1
dynamic routing picks the cheapest route that works: cost 6
static tables to set by hand: 20
after 2 rounds 3 of 5 routers know the change
```

### Walk through it

| Route | Cost | Works | Static uses it | Dynamic can use it |
|---|---|---|---|---|
| 0 | 7 | yes | no | yes |
| 1 | 4 | no | yes | no |
| 2 | 9 | yes | no | yes |
| 3 | 6 | yes | no | yes |

The static router is stuck with route 1, which is down, so its cost is -1 and its data stops. The dynamic router skips route 1 and takes the cheapest of the others, route 3 at cost 6. For 5 routers, each needs 4 entries, so a static network needs 5 * 4 = 20 entries. It grows fast with network size. After 2 rounds the news has travelled 2 hops. Only the routers 0, 1 and 2 hops away know of it.

### Watch out

- Static routing is not bad. It suits a small network that rarely changes.
- Dynamic routing picks the cheapest route that works, not the cheapest route. A route that is down must be skipped.
- Convergence takes time. Until the news has spread, some routers still use the old table.
- A static network needs a table entry for every pair of routers. The work grows much faster than the number of routers.
