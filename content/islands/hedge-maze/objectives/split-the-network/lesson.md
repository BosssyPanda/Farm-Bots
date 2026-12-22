# Split the Network

The farm office network has grown. Cutting it into smaller parts keeps the traffic of 1 part away from the others. Devices are numbered from 0. The farm calls 3 methods with its own numbers and checks what each returns.

- subnetOf: the addresses are cut into blocks of blockSize addresses. Block 0 holds the first blockSize addresses, block 1 the next ones, and so on. Return the number of the block that holds address.
- broadcastReach: segment[d] is the segment of device d. A broadcast goes to every device in the sender's own segment. Return how many other devices receive it.
- segmentSize: return how many devices are in the segment named wanted, the sender counted when it is there.

Example: segment {0, 1, 0, 1, 1, 0}. A broadcast from device 2 reaches devices 0 and 5, so broadcastReach returns 2. segmentSize for segment 1 returns 3. With blockSize 64, address 130 is in block 2, so subnetOf returns 2. Every test has at least 5 devices, a valid sender and a blockSize of at least 2.

The code you start with returns 0 from every method.

## Lesson: Segmentation (A2.2.4)

### Why here

The office network is 1 big space. Every broadcast reaches every device, and a virus that enters 1 device can reach them all. Bossy cuts the network into parts, so that each part has its own traffic and its own rules.

### Explain

**Network segmentation** means dividing 1 network into smaller parts, called **segments**. Traffic moves freely inside a segment. Traffic between segments passes a router, switch or firewall that can check it. Segmentation is used for 3 reasons.

- **Network performance:** a **broadcast** is a message sent to every device. In a small segment it reaches few devices. That gives less **congestion**, which is too much traffic for the links.
- **Security:** a break-in stays inside 1 segment. Guests, staff and payment systems can each have their own segment with their own rules.
- **Managing resources efficiently:** each segment gets the capacity and the rules it needs. A busy segment can be given faster links without paying for the whole network.

There are 3 ways to segment, and each has its own role.

- **Segmenting** is the general idea: splitting the network with separate switches, routers or firewalls.
- **Subnetting** divides a range of IP addresses into smaller ranges, called **subnets**. Each subnet is its own segment. A router carries traffic between subnets. In the farm model, address / blockSize gives the subnet. A broadcast stays inside its subnet, so each subnet carries less traffic.
- A **virtual local area network (VLAN)** is a segment made in switch software. Devices in different rooms can share 1 VLAN. A device moves to another VLAN by changing a setting, not a cable. Each device carries a VLAN number, like segment[d] in the code.

### Worked example

```java
public class Example {
    public static void main(String[] args) {
        int[] segment = {0, 1, 0, 1, 1, 0, 0, 1};
        int sender = 2;
        int flat = segment.length - 1;
        int reached = 0;
        for (int d = 0; d < segment.length; d++) {
            if (d != sender && segment[d] == segment[sender]) {
                reached++;
            }
        }
        System.out.println("one flat network: a broadcast reaches " + flat + " devices");
        System.out.println("2 segments: a broadcast from device " + sender + " reaches " + reached + " devices");
        int blockSize = 64;
        int[] address = {10, 70, 130, 200};
        for (int i = 0; i < address.length; i++) {
            System.out.println("address " + address[i] + " is in subnet " + address[i] / blockSize);
        }
    }
}
```

Output:

```text
one flat network: a broadcast reaches 7 devices
2 segments: a broadcast from device 2 reaches 3 devices
address 10 is in subnet 0
address 70 is in subnet 1
address 130 is in subnet 2
address 200 is in subnet 3
```

### Walk through it

| Network | Devices that get the broadcast | Count |
|---|---|---|
| 1 flat network | every device except 2 | 7 |
| segment 0 | devices 0, 5 and 6 | 3 |

Splitting the 8 devices into 2 segments cuts the broadcast traffic from 7 devices to 3. The segment numbers need not follow the device order: device 1 and device 3 are in segment 1 although device 2 sits between them. A VLAN works like that. The subnet lines show the other idea: 70 / 64 is 1, so address 70 belongs to subnet 1.

### Watch out

- The sender does not receive its own broadcast, so do not count it.
- Segments cut congestion only when the traffic stays inside them. If most traffic must cross segments, a router becomes the busy spot.
- A VLAN is separated by software, not by cables. A setting mistake can put a device in the wrong segment.
- Segmenting helps security, but it does not replace other protection such as a firewall.
