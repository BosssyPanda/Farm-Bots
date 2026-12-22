# Packet Post

The farm sends a long message to the next farm. The network cuts the message into packets and sends each packet by its own route. The packets arrive in any order. Each carries a sequence number: its place in the message. The farm calls 3 methods with its own lists and checks what each returns.

- packetOf: the items of a message are numbered from 0 and cut into packets of packetSize items. Packet 0 holds the first packetSize items, packet 1 the next ones, and so on. Return the number of the packet that holds item.
- reassemble: sequence[i] is the sequence number of the packet that arrived i-th, and payload[i] is the data in it. Return the message: a list in which place s holds the data of the packet with sequence number s. The sequence numbers are 0 up to the length minus 1, each once.
- firstMissing: sequence lists the sequence numbers that have arrived. total packets were sent, numbered from 0. Return the lowest sequence number that has not arrived, or -1 when all have.

Example: with packetSize 4, item 9 is in packet 2. For sequence {2, 0, 3, 1} and payload {30, 10, 40, 20}, reassemble returns {10, 20, 30, 40}. For sequence {2, 0, 3} and total 4, firstMissing returns 1.

The code you start with returns 0 from packetOf and firstMissing, and an empty list from reassemble.

## Lesson: Packet Switching (A2.3.3)

### Why here

A long message does not travel as 1 piece. If it did, 1 slow route or 1 lost piece would spoil all of it. The farm network cuts it up, sends the pieces on their way and rebuilds the message at the other end.

### Explain

**Packet switching** sends data across a network as small units called **packets**. It works in 3 steps.

- **Segmenting:** the data is cut into packets of a fixed size. The last packet may be shorter.
- **Routing header:** each packet gets a header of control information. It holds the destination address, the source address and the sequence number. The header is control information: data about the packet, not part of the message. It travels with its packet, so each packet is sent independently and can take its own route.
- **Reassembly:** at the destination the packets are put in order by sequence number. Packets often arrive out of order. If one never arrives, the destination asks for that packet alone to be sent again.

2 kinds of device move packets.

- A **switch** connects the devices inside 1 local network. It reads the address of the device on each packet and forwards it only to the port of that device.
- A **router** connects different networks. It reads the destination address in the header and chooses the next link on the way to that network.

Packet switching shares the links among many users and avoids sending everything again when one packet is lost. A drawback is that packets can arrive late or out of order. The destination needs the sequence numbers to rebuild the data.

### Worked example

```java
public class Example {
    public static void main(String[] args) {
        int size = 10;
        int packetSize = 4;
        for (int item = 0; item < size; item = item + 3) {
            System.out.println("item " + item + " travels in packet " + item / packetSize);
        }
        int[] sequence = {2, 0, 3, 1};
        int[] payload = {30, 10, 40, 20};
        int[] message = new int[4];
        for (int i = 0; i < sequence.length; i++) {
            message[sequence[i]] = payload[i];
        }
        String order = "";
        for (int t = 0; t < message.length; t++) {
            order = order + message[t] + " ";
        }
        System.out.println("rebuilt message: " + order);
    }
}
```

Output:

```text
item 0 travels in packet 0
item 3 travels in packet 0
item 6 travels in packet 1
item 9 travels in packet 2
rebuilt message: 10 20 30 40 
```

### Walk through it

| Packet that arrived | Sequence number | Data | Place in the message |
|---|---|---|---|
| 1st | 2 | 30 | 2 |
| 2nd | 0 | 10 | 0 |
| 3rd | 3 | 40 | 3 |
| 4th | 1 | 20 | 1 |

The packets arrive as 30, 10, 40, 20. The sequence numbers put the data in the order 10, 20, 30, 40. The header made that possible. For the cut, 9 / 4 is 2, so item 9 travels in packet 2.

### Watch out

- The place of a packet comes from its sequence number, not from the time it arrived.
- Packet numbers start at 0, so the first missing packet can be packet 0.
- The last packet is often shorter than the others. Do not assume all packets are full.
- A switch works inside 1 network and a router works between networks. They do different jobs.
