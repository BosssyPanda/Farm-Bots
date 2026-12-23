# Packet Delivery

Bossy's farm sends data in small pieces called packets. A protocol is a set of agreed rules for sending them. The farm gives you a list lost with one entry for each packet. lost[i] is 1 when packet i is lost on its first send, else 0. The farm calls 4 methods.

- udpArrived: how many packets arrive when the farm uses the user datagram protocol (UDP). UDP sends each packet once and never sends it again.
- tcpSends: how many sends the transmission control protocol (TCP) needs. TCP sends every packet once, and sends each lost packet once more, so that all of them arrive.
- webPort: the port number of the web protocol. Hypertext transfer protocol (HTTP) uses port 80. Its secure version, HTTPS, uses port 443. The method gets secure as true or false.
- leaseAddress: the dynamic host configuration protocol (DHCP) gives a new device an address. It is the lowest address from 1 that is not in the list taken.

Example: lost {0, 1, 0} gives udpArrived 2 and tcpSends 4. webPort(true) returns 443. For taken {1, 2, 4} the leaseAddress is 3.

The code you start with has the outer lines written, and isTaken is written for you. 4 places are left: the if of udpArrived, the line of tcpSends, the port in webPort and the lease in leaseAddress. Until they are done, it fails on the first list.

## Lesson: Network Protocols (A2.1.4)

### Why here

The farm sends orders, photos and live video over the same network. Not every message needs the same care. Bossy needs to count what each protocol sends and delivers, because the count shows the price of each promise.

### Explain

A **protocol** is a set of rules that both sides follow when they exchange data. The transport layer and the application layer each use their own protocols.

- **Transmission control protocol (TCP)** is a transport protocol. It opens a connection first. It numbers the packets, asks the receiver to confirm each one and sends a lost packet again. It also puts packets back in order. Data arrives complete, but with extra sends and delay. Web pages, email and file transfers use it.
- **User datagram protocol (UDP)** is a transport protocol with no connection, no confirmation and no resending. It has little overhead, so it is fast. A lost packet is gone. Live video, voice calls and games use it, because a brief glitch is better than a long wait.
- **Hypertext transfer protocol (HTTP)** is an application protocol. A browser sends a request, and the web server sends back a response. It uses port 80 and sends plain text that anyone on the path can read.
- **Hypertext transfer protocol secure (HTTPS)** is HTTP with encryption added. It uses port 443. It protects passwords and card numbers and shows that the server is the real one. It costs a little extra work.
- **Dynamic host configuration protocol (DHCP)** is an application protocol that sets up a device when it joins a network. A DHCP server leases it a free IP address, so no 2 devices share one.

### Worked example

```java
public class Example {
    public static void main(String[] args) {
        int[] lost = {1, 0, 0, 1, 0, 0, 0};
        int udp = 0;
        int tcp = 0;
        for (int i = 0; i < lost.length; i++) {
            tcp++;
            if (lost[i] == 0) {
                udp++;
            } else {
                tcp++;
            }
        }
        System.out.println("UDP delivered " + udp + " of " + lost.length);
        System.out.println("TCP delivered " + lost.length + " of " + lost.length + " with " + tcp + " sends");
    }
}
```

Output:

```text
UDP delivered 5 of 7
TCP delivered 7 of 7 with 9 sends
```

### Walk through it

| Protocol | Packets delivered | Sends | Price of the promise |
|---|---|---|---|
| UDP | 5 of 7 | 7 | None, but 2 packets are gone |
| TCP | 7 of 7 | 9 | 2 extra sends and a wait |

The loop counts 1 send for every packet. A packet that arrived counts for UDP. A lost packet costs TCP 1 more send, and TCP then delivers it.

### Watch out

- UDP does not resend. Do not add the lost packets back to its count.
- TCP counts sends, not packets. The 7 packets here need 9 sends.
- HTTPS is not a different protocol from scratch. It is HTTP with encryption, on port 443.
- A DHCP lease is the lowest free address. It is not the number of taken addresses plus 1, because a gap can open when a device leaves.
