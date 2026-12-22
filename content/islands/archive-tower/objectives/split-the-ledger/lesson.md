# Split the Ledger

The tower's ledger of accounts is too big for 1 computer. It is split over several computers, called nodes, that act together as 1 database. The farm calls 4 methods.

- nodeFor: returns the node that stores a key. It is the remainder of the key divided by the number of nodes.
- copyNode: returns the node that stores the backup copy of a key. It is the node after nodeFor. After the last node it goes back to node 0.
- transfer: moves amount from account from to account to in the list balance. When the account from holds less than amount, it returns false and changes nothing. Otherwise it moves all of the amount and returns true.
- globalTotal: node[n] is the list of values stored on node n. It returns the total of the values on all nodes.

Example: with 3 nodes, key 7 lives on node 1 and its copy on node 2. Key 5 lives on node 2 and its copy on node 0. With the balances {8, 3, 4}, transfer from 0 to 1 with amount 5 returns true and leaves {3, 8, 4}. With amount 9 it returns false and leaves {8, 3, 4}. For node {{1, 2}, {}, {4}} globalTotal returns 7.

Every test has at least 2 nodes. The accounts from and to are always different, and no transfer asks for exactly what the account holds. The starter returns 0 or false.

## Lesson: Distributed Databases (A3.4.4)

### Why here

The ledger grows every harvest, and 1 computer can break. The tower now keeps the ledger on several computers, and they must still behave as 1 ledger. Bossy needs to know how data is placed, copied and kept correct.

### Explain

A **distributed database** stores its data on several computers, called nodes, that are joined by a network and act as 1 database. To **describe** it, say what its features are and what each does.

- **Data partitioning**: the data is split into parts, and each part lives on 1 node. A key such as an account number decides the part.
- **Replication**: copies of the same data live on more than 1 node.
- **Fault tolerance**: when a node fails, the system keeps working, because another node holds a copy.
- **Scalability**: more nodes can be added to handle more data and more users.
- **Distribution transparency**: users and programs do not see that the data is spread out.
- **Location transparency**: a part of that. A user asks for data without knowing which node holds it.
- **Global query processing**: 1 question is split into parts, each node answers its own part, and the answers are joined.
- **Concurrency control**: many users change data at the same time, and rules such as locks stop them from spoiling each other's work.
- **Data security**: data is protected on every node and while it travels between nodes.
- **Data consistency**: every copy must hold the same value. Copies can differ for a short time when an update has reached 1 node and not another, so the system needs rules to keep them in step.

A **transaction** is a group of steps that must be treated as 1 job, such as taking money from 1 account and adding it to another. **ACID** names 4 properties that make transactions reliable.

- **Atomicity**: all of the steps happen, or none of them.
- **Consistency**: the data moves from 1 valid state to another and keeps its rules, such as an unchanged total.
- **Isolation**: transactions that run at the same time do not see each other's half-finished work.
- **Durability**: once a transaction is confirmed, its result survives a crash.

### Worked example

The methods place a key, find its copy, move money and total all nodes.

```java
public class Example {
    static int nodeFor(int key, int nodes) {
        return key % nodes;
    }

    static int copyNode(int key, int nodes) {
        return (nodeFor(key, nodes) + 1) % nodes;
    }

    static boolean transfer(int[] balance, int from, int to, int amount) {
        if (balance[from] < amount) {
            return false;
        }
        balance[from] = balance[from] - amount;
        balance[to] = balance[to] + amount;
        return true;
    }

    static int globalTotal(int[][] node) {
        int total = 0;
        for (int n = 0; n < node.length; n++) {
            for (int i = 0; i < node[n].length; i++) {
                total = total + node[n][i];
            }
        }
        return total;
    }

    public static void main(String[] args) {
        System.out.println("key 7: node " + nodeFor(7, 3) + ", copy on node " + copyNode(7, 3));
        System.out.println("key 5: node " + nodeFor(5, 3) + ", copy on node " + copyNode(5, 3));
        int[] balance = {8, 3, 4};
        System.out.println("move 5: " + transfer(balance, 0, 1, 5) + " " + balance[0] + " " + balance[1] + " " + balance[2]);
        System.out.println("move 9: " + transfer(balance, 0, 1, 9) + " " + balance[0] + " " + balance[1] + " " + balance[2]);
        System.out.println("global total: " + globalTotal(new int[][] {{1, 2}, {}, {4}}));
    }
}
```

Output:

```text
key 7: node 1, copy on node 2
key 5: node 2, copy on node 0
move 5: true 3 8 4
move 9: false 3 8 4
global total: 7
```

### Walk through it

| Idea | What the program shows |
|---|---|
| Partitioning | Key 7 goes to node 7 % 3 = 1 |
| Replication | Its copy goes to the next node, node 2 |
| Atomicity | The second transfer finds too little, so nothing changes |
| Global query | globalTotal adds the values of every node: 1 + 2 + 4 = 7 |

The first transfer moves 5, so the balances are {3, 8, 4}. Their total is still 15. The second asks for 9, and account 0 holds 3, so the method returns false and nothing moves.

### Watch out

- Keys that are alike do not stay together. With 3 nodes, keys 3, 4 and 5 land on 3 different nodes.
- A copy on the same node as the original protects nothing. The copy must live on another node.
- A transaction that stops halfway breaks atomicity. Check first, then change both accounts.
- Replication helps fault tolerance and speed, but it makes consistency harder, because every copy must be updated.
- Transparency hides the spread from users. The nodes still exist, and the system must find the right one.
