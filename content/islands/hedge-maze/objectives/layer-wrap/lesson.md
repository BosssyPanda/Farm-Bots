# Layer Wrap

Bossy's farm sends a message to a far barn. The TCP/IP model splits the job into 4 layers: application, transport, internet and network interface. On the way down, each layer adds its own header, a small note with the facts that layer needs. The farm calls 3 methods.

- segments: bytes is how long a message is. The transport layer cuts it into numbered segments of at most size bytes. Return how many segments there are. The last one may be shorter, and it still counts.
- wireBytes: the message has payload bytes. headers holds the header size of each of the 4 layers, in this order: application, transport, internet, network interface. Return the total size on the wire.
- nextExpected: arrived lists the segment numbers that have arrived, in any order. Numbers start at 0. Return the lowest number that has not arrived. That is the segment the receiver asks for.

Example: 250 bytes with the size 100 give 3 segments. A payload of 100 with the headers {5, 4, 3, 2} gives 114. The numbers {2, 0} give 1.

The code you start with returns 0 from every method.

## Lesson: TCP/IP Layers (A2.1.5)

### Why here

A message to a far barn crosses many links and devices. Some of it is lost or arrives out of order. Bossy needs to know which layer does which job. Then a fault can be traced to the layer that owns it.

### Explain

The **TCP/IP model** is a stack of 4 layers. Each layer does 1 job and talks only to the layer above it and the layer below it.

- **Application layer**: the programs and their protocols, such as HTTP for the web. It makes the message that the user wants to send.
- **Transport layer**: cuts the message into segments, numbers them and adds port numbers, which name the program that must get the data. TCP also checks that every segment arrived, asks for the missing ones again and puts the segments in order. This layer gives reliable transmission.
- **Internet layer**: adds the source and destination IP addresses and so makes packets. Routers read this address to choose the path.
- **Network interface layer**: wraps each packet for 1 link and adds the hardware addresses of the 2 devices on that link. It then sends the bits as signals.

Sending goes down the stack. Each layer wraps what it got in its own header. This is called **encapsulation**. Receiving goes up the stack. Each layer removes its header and passes the rest up. Because each layer only needs its own header, a layer can change without the others noticing.

Reliability comes from the interaction of the layers. The lower layers send packets without a promise: a packet can be lost or arrive late. The transport layer on the receiving side sees the segment numbers. When number 3 is missing, it asks again for 3, and it holds the later segments until 3 arrives.

### Worked example

```java
public class Example {
    public static void main(String[] args) {
        int bytes = 250;
        int size = 100;
        int count = bytes / size;
        if (bytes % size > 0) {
            count++;
        }
        System.out.println(bytes + " bytes need " + count + " segments of up to " + size);
        int[] header = {5, 4, 3, 2};
        int onWire = size;
        for (int layer = 0; layer < header.length; layer++) {
            onWire = onWire + header[layer];
            System.out.println("layer " + layer + " adds " + header[layer] + ": " + onWire);
        }
    }
}
```

Output:

```text
250 bytes need 3 segments of up to 100
layer 0 adds 5: 105
layer 1 adds 4: 109
layer 2 adds 3: 112
layer 3 adds 2: 114
```

### Walk through it

| Layer | Job | Adds | Size so far |
|---|---|---|---|
| Application | The message | 5 | 105 |
| Transport | A numbered segment | 4 | 109 |
| Internet | A packet with IP addresses | 3 | 112 |
| Network interface | A frame for 1 link | 2 | 114 |

250 / 100 is 2 in whole numbers, and 50 bytes are left over, so a third segment is needed. The receiver removes the headers in the opposite order, and the size falls back to 100.

### Watch out

- Count the leftover bytes as 1 more segment. Without it, the end of the message is lost.
- Segment numbers start at 0. The lowest missing number is the first gap, not the number of segments that arrived.
- A layer never skips another. Data goes through all 4 layers on the way down and all 4 on the way up.
- TCP makes the transmission reliable. The internet layer and the network interface layer do not promise delivery.
