# Share the Load

The farm office must decide how its machines work together. In a client-server model, 1 machine, the server, answers every request. In a peer-to-peer model, every machine is a peer and the requests are shared out. The farm calls 3 methods with its own numbers and checks what each returns.

- busiestLoad: machine 0 is the server, and machines is the number of machines. When peerToPeer is false, the server answers all requests: return requests. When it is true, the peers share the requests as equally as they can. Return how many the busiest peer answers.
- stillWorks: up[m] is 1 when machine m works and 0 when it is down. A client-server service works only when machine 0 is up. A peer-to-peer service works when at least 1 machine is up. Return true when the service works.
- loadGap: return how many more requests the server answers than the busiest peer.

Example: 10 requests and 4 machines. The server answers 10. The peers answer 3, 3, 2 and 2, so the busiest peer answers 3 and loadGap returns 7. For up {0, 1, 1, 1}, stillWorks returns false for client-server and true for peer-to-peer. Every test has at least 6 requests and at least 2 machines.

The code you start with returns 0 and false.

## Lesson: Networking Models (A2.2.3)

### Why here

Bossy must choose how the farm's machines work together. The choice decides which machine is busy, what happens when one breaks and who stays in charge.

### Explain

A **networking model** describes how computers share work on a network. 2 models matter.

- **Client-server:** 1 or more servers hold the data and answer requests. The **clients** only ask. Clients do not answer each other.
- **Peer-to-peer (P2P):** every machine is a **peer**. Each peer is both client and server, so peers hold data and answer each other directly.

To **compare** the models is to say what they share: both let computers exchange data over a network. To **contrast** them is to say how they differ.

| | Client-server | Peer-to-peer |
|---|---|---|
| Control | 1 place to manage and secure | no central control |
| Load | the server can be overloaded | the load is shared |
| Failure | clients lose the service if the server fails | the other peers keep working |
| Cost | a strong server costs money | no special server is needed |

**Benefits of client-server:** it is simpler to manage, back up and secure, because the data sits in 1 place. **Drawbacks:** the server is a single point of failure, it can be overloaded and it costs money to run.

**Benefits of peer-to-peer:** it is cheap, it spreads the load and it survives when some peers fail. **Drawbacks:** nobody controls the whole network, each peer must protect itself and it is hard to keep data consistent.

Real-world applications show both models.

- Web browsing, email services and online banking are client-server. A browser asks a web server. A mail server holds the mail. A bank keeps accounts in 1 trusted place.
- File sharing is often peer-to-peer. Each peer that has a file can send pieces of it to others.
- VoIP services carry calls over the internet. Many let 2 users talk directly as peers, with a server only to help them find each other.
- A blockchain is peer-to-peer. Every peer keeps a copy of the record, so no 1 machine can change it alone.

### Worked example

```java
public class Example {
    public static void main(String[] args) {
        int requests = 10;
        int machines = 4;
        int[] server = new int[machines];
        int[] peers = new int[machines];
        for (int r = 0; r < requests; r++) {
            server[0]++;
            peers[r % machines]++;
        }
        int busiest = 0;
        for (int m = 0; m < machines; m++) {
            if (peers[m] > busiest) {
                busiest = peers[m];
            }
        }
        System.out.println("client-server: the server answers " + server[0]);
        System.out.println("peer-to-peer: the busiest peer answers " + busiest);
        int[] up = {0, 1, 1, 1};
        boolean peersWork = false;
        for (int m = 0; m < machines; m++) {
            if (up[m] == 1) {
                peersWork = true;
            }
        }
        System.out.println("machine 0 is down. client-server works: " + (up[0] == 1) + ", peer-to-peer works: " + peersWork);
    }
}
```

Output:

```text
client-server: the server answers 10
peer-to-peer: the busiest peer answers 3
machine 0 is down. client-server works: false, peer-to-peer works: true
```

### Walk through it

| Machine | Requests it answers | Why |
|---|---|---|
| 0 | 10 as server, 3 as peer | requests 0, 4 and 8 give 0 as r % 4 |
| 1 | 3 as peer | requests 1, 5 and 9 |
| 2 | 2 as peer | requests 2 and 6 |
| 3 | 2 as peer | requests 3 and 7 |

The sign % gives the leftover of a division. The leftover requests go to the first peers, so the busiest peer answers 3. When machine 0 goes down, client-server stops. Peer-to-peer keeps working on the other 3 machines.

### Watch out

- A peer-to-peer model shares the load, but the busiest peer still answers the rounded-up share, not the rounded-down one. 10 / 4 is 2 in Java, and 2 requests are left over.
- A peer-to-peer model has no single point of failure, but it is also harder to secure. Do not call it better in every case.
- A client-server model can be fast and safe when its server is strong and well kept. The drawbacks depend on the size of the network.
- In a blockchain every peer holds a copy. That is a benefit for trust, and a cost in storage.
