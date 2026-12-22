# Shared Nodes

Bossy's farm once lost every order when its 1 server broke. Now it spreads the work over several machines, called nodes. The farm gives you a list up with one entry for each node. up[i] is 1 when node i works and 0 when it is down. A central system runs on node 0 alone. A distributed system shares its work over all the nodes. The farm calls 3 methods with the list.

- centralWorks: true when node 0 is up, because a central system needs it.
- distributedWorks: true when at least 1 node is up.
- requestsHandled: how many requests the system takes in 1 second. Each working node takes perNode requests, the second argument. A node that is down takes none.

Example: up {1, 0, 1, 1} and perNode 25. Node 0 is up, so centralWorks returns true. 3 nodes are up, so distributedWorks returns true and requestsHandled returns 75.

The code you start with returns false and 0.

## Lesson: Digital Infrastructure (A2.1.2)

### Why here

One broken server stopped the whole farm. Bossy needs to know what shared systems gain and what they cost. Numbers show it: how many nodes can fail, and how many requests are left.

### Explain

A **digital infrastructure** is the set of networks, computers and services that digital life runs on. Each kind has a purpose, benefits and limits.

- **The internet** is a worldwide network of networks. Its purpose is to carry data between any 2 devices, and the worldwide web (WWW) shares pages on it. Benefit: it reaches almost everyone. Limit: nobody controls all of it, so it is open to attack, and its speed varies.
- **Cloud computing** is storage and computing that a provider rents out over the internet. Benefit: the farm pays for what it uses, and capacity grows with demand. Limit: it needs a connection and depends on the provider.
- **Distributed systems** make many computers act as 1 system. A cryptocurrency blockchain is one: many nodes keep copies, and no node is in charge. Benefits: if 1 node fails the others carry on (**reliability**), and adding nodes adds capacity (**scalability**). Limits: the nodes must agree, and more machines cost more and give more places to attack.
- **Edge computing** processes data near where it is made, not in a far data centre. Smart traffic lights decide on the spot. Benefit: a fast reply, because latency (the delay before a reply) is low, and less data travels. Limit: many small devices must be kept safe and up to date.
- **Mobile networks** join phones and other devices through radio towers. Benefit: access while moving. Limit: gaps in coverage, and the capacity is shared by all the users nearby.

A school may use several at once: a LAN in the building, the internet, and a cloud service for its email.

### Worked example

```java
public class Example {
    public static void main(String[] args) {
        int[] up = {0, 0, 1, 1, 0, 1, 1};
        int nodesUp = 0;
        for (int i = 0; i < up.length; i++) {
            nodesUp = nodesUp + up[i];
        }
        System.out.println("central system works: " + (up[0] == 1));
        System.out.println("distributed system works: " + (nodesUp > 0));
        System.out.println("requests handled: " + nodesUp * 25);
    }
}
```

Output:

```text
central system works: false
distributed system works: true
requests handled: 100
```

### Walk through it

| Check | Result | Why |
|---|---|---|
| Central | false | Node 0 is down, and it is the only node it uses |
| Distributed | true | 4 of the 7 nodes are up |
| Requests | 100 | 4 working nodes, each taking 25 |

The loop adds the entries of up. A working node adds 1 and a node that is down adds 0. So the total is the number of working nodes.

### Watch out

- A distributed system needs at least 1 node, not all of them. Test for more than 0, not for every node.
- Count only the nodes that are up when you work out capacity. Multiplying by up.length counts the broken ones too.
- More nodes do not remove every limit. They cost more, they must agree and they give more places to attack.
- Edge and cloud do not compete. Edge gives a quick local answer, and the cloud does the heavy shared work.
