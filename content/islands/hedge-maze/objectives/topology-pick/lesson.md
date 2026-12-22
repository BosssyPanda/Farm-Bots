# Topology Pick

Bossy's farm must link a number of devices, called nodes. The farm numbers the topologies: 1 is a star, 2 is a mesh and 3 is a hybrid. A star links each node to 1 central switch. A mesh links every node to every other node. In this game a hybrid is 2 stars of equal size whose centres are linked. The number of nodes is even. The farm calls 3 methods.

- links: how many links the topology needs for that many nodes. A star needs 1 for each node. A mesh needs 1 for each pair of nodes. A hybrid needs 1 more than a star.
- nodesLeft: how many nodes can still talk after the busiest device fails. In a star that device is the centre, and no node can talk without it. In a mesh it is any 1 node. In a hybrid it is 1 of the 2 centres: the star around it is cut off and the other star keeps talking.
- bestFor: the most reliable topology that needs at most budget links. A mesh is more reliable than a hybrid, and a hybrid more than a star. Return 0 when no topology fits.

Example: for 8 nodes a star needs 8 links, a hybrid 9 and a mesh 28. With a budget of 20, bestFor returns 3, the hybrid. nodesLeft returns 0, 7 and 4 for the 3 topologies.

The code you start with returns 0 from every method.

## Lesson: Topologies (A2.2.1)

### Why here

The farm must lay its cables before it can use them. The layout of the links, the topology, decides how many cables are needed and what happens when a part fails. Bossy needs to count both, because a cheap layout and a safe layout are rarely the same.

### Explain

A **network topology** is the layout of the links between the devices of a network. Compare topologies by 5 factors:

- **Reliability**: does the network keep working when a device or link fails?
- **Transmission speed**: how fast can data move?
- **Scalability**: how well does the network grow when devices are added?
- **Data collisions**: a collision happens when 2 devices send on the same link at the same moment, and both signals are spoiled. A shared link makes collisions likely.
- **Cost**: how many cables and devices are needed?

| Factor | Star | Mesh | Hybrid |
|---|---|---|---|
| Reliability | Centre is a single point of failure | Highest: many paths | Good: a fault stays in 1 part |
| Speed | Good: each device has its own link | High: direct links | Depends on the parts |
| Scalability | Good: 1 new cable | Poor: links grow fast | Good: add 1 more star |
| Collisions | Few with a switch | None: no shared link | Few |
| Cost | Low | Highest | In between |

A **star** joins every device to a central switch. It suits a home or a small office. There a low price matters, and the centre can be guarded in 1 place. A **mesh** joins every device to every other, or to several others. Use it where a failure is costly. Examples are the core routers of the internet and a wireless mesh over a campus. A **hybrid** mixes topologies. A company can use a star on each floor and a mesh between the floors. Large settings, such as corporations, government departments and college campuses, use hybrids.

### Worked example

```java
public class Example {
    public static void main(String[] args) {
        int nodes = 8;
        int star = nodes;
        int mesh = nodes * (nodes - 1) / 2;
        int hybrid = nodes + 1;
        System.out.println("star " + star + ", mesh " + mesh + ", hybrid " + hybrid);
    }
}
```

Output:

```text
star 8, mesh 28, hybrid 9
```

### Walk through it

A mesh has 8 nodes, and each node links to the 7 others. 8 * 7 is 56, but every link has 2 ends, so each link was counted twice. 56 / 2 is 28. The star needs 8 links and the hybrid 9. The mesh needs 3.5 times as many links for 8 nodes. For 20 nodes a mesh needs 190 links. A star needs 20.

### Watch out

- Divide the mesh count by 2. Counting from both ends gives twice the links.
- The cheapest topology is not the best. A star costs least and still stops when its centre fails.
- A hybrid is not 2 stars side by side. Their centres must be linked, or the 2 halves cannot talk.
- Check the cost and the reliability together. A budget decides which topologies are possible, and reliability picks among them.
