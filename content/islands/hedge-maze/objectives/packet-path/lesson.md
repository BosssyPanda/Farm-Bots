# Packet Path

Bossy's farm network has 7 kinds of devices. The farm numbers them: 1 modem, 2 network interface card, 3 switch, 4 wireless access point, 5 router, 6 hardware firewall and 7 gateway. The TCP/IP model splits network work into 4 layers: 1 network interface, 2 internet, 3 transport and 4 application. The farm calls 3 methods.

- layerOf: the layer that the device works on. Devices 1 to 4 work on layer 1. The router works on layer 2, the hardware firewall on layer 3 and the gateway on layer 4.
- switchPort: a switch keeps a table. table[i] is the address of the device on port i. Return the port whose entry equals address, or -1 when the address is not in the table. Ports count from 0.
- firewallAllows: blocked lists the ports that the firewall refuses. Return false when port is on that list, and true for every other port.

Example: for the table {12, 40, 7, 33} and the address 7, switchPort returns 2. For the address 99 it returns -1. For blocked {80, 443} and port 22, firewallAllows returns true.

The code you start with returns 0, 0 and false.

## Lesson: Network Devices (A2.1.3)

### Why here

Data on the farm network does not travel alone. Each device on the way does 1 job: it joins, it forwards, it filters or it translates. Bossy needs to know which device does which job, and on which layer of the TCP/IP model it works.

### Explain

The **TCP/IP model** describes network work as 4 layers. The network interface layer moves bits over 1 link. The internet layer moves packets between networks by IP address. The transport layer controls delivery between 2 programs by port number. The application layer holds the programs, such as a browser.

- **Network interface card (NIC)**: the part inside a device that joins it to a network. It has a unique hardware address. Layer 1.
- **Modem**: changes the digital signals of a computer into the signals of a phone, cable or fibre line, and back. It connects the farm to its internet provider. Layer 1.
- **Switch**: joins the devices of 1 LAN. It learns which address sits on which port and sends a frame only to that port. Layer 1.
- **Wireless access point**: lets wireless devices join a wired network. Layer 1.
- **Router**: joins different networks. It reads the destination IP address of each packet and forwards it towards the best next network. Layer 2.
- **Hardware firewall**: a device that checks traffic against rules, such as which ports and addresses may pass, and blocks the rest. It works on layer 3, where ports live.
- **Gateway**: joins networks that use different protocols and translates between them. It is the exit door of a network and can work up to layer 4.

A home box often holds a modem, a router, a switch, an access point and a firewall in 1 case.

### Worked example

```java
public class Example {
    public static void main(String[] args) {
        int[] table = {12, 40, 7, 33};
        int address = 7;
        int port = -1;
        for (int i = 0; i < table.length; i++) {
            if (table[i] == address) {
                port = i;
            }
        }
        if (port == -1) {
            System.out.println("unknown address: send to all " + table.length + " ports");
        } else {
            System.out.println("send the frame to port " + port);
        }
    }
}
```

Output:

```text
send the frame to port 2
```

### Walk through it

| Port | Entry | Match |
|---|---|---|
| 0 | 12 | no |
| 1 | 40 | no |
| 2 | 7 | yes, port is 2 |
| 3 | 33 | no |

port starts at -1, which means unknown. The loop changes it when an entry matches. If it is still -1 at the end, the address is unknown. A real switch then sends the frame to all its ports.

### Watch out

- Ports count from 0, so the third port is port 2.
- Start with -1, not 0. Port 0 is a real port, so 0 cannot mean unknown.
- A switch works inside 1 network, and a router works between networks. Do not swap them.
- A firewall blocks what the rules name and lets the rest pass. Returning false for a port that is not listed blocks everything.
