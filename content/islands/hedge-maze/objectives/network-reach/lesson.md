# Network Reach

Bossy's farm links its devices, and every link has a length in metres. In this game a personal area network (PAN) reaches up to 10 metres around 1 person. A local area network (LAN) reaches up to 1000 metres, about 1 building or site. A wide area network (WAN) reaches farther. The farm numbers the kinds: 1 is a PAN, 2 is a LAN and 3 is a WAN. A virtual private network (VPN) is a private network built on a public one. It needs encryption, which scrambles data so that only the sender and the receiver can read it. The farm calls 3 methods.

- networkKind: the kind of network, from 1 to 3, for a link of that many metres. 10 is still a PAN and 1000 is still a LAN.
- isVpn: true when the data is encrypted and the link runs over a public network.
- farthestKind: the kind of the longest link in a list. A network is as wide as its longest link.

Example: for the links {4, 600, 700}, the longest is 700 metres, so farthestKind returns 2. The 3 links add up to more than 1000, but that sum is not a reach. isVpn(true, true) returns true, and isVpn(true, false) returns false.

The code you start with returns 0 and false.

## Lesson: What a Network Is (A2.1.1)

### Why here

The farm must decide what to build before it lays a single cable. A tractor shed, a village and a whole country need different networks. Bossy needs to name the kind from the reach. The kind decides the cost, the speed and who runs it.

### Explain

A **network** is a group of devices joined so they can exchange data. Its purpose is to share resources, such as files and printers. It also lets people and programs communicate. Its characteristics are its reach, its owner, its speed and how it is kept private.

- **Personal area network (PAN)**: reaches a few metres around 1 person. It joins a phone to earbuds or a watch. 1 person owns it, and it is usually wireless.
- **Local area network (LAN)**: covers 1 site, such as a home, a school or an office. 1 organization owns it and its cables, so it can set the rules. It is fast and cheap to run per device.
- **Wide area network (WAN)**: joins sites over a large area, such as cities or countries. It usually runs on lines rented from telecom companies, so it is slower and costs more. The internet is the largest WAN and has no single owner.
- **Virtual private network (VPN)**: makes a private network on top of a public one. Encryption wraps the data in a protected tunnel. A worker at home can then reach the school LAN as if on site. The benefit is security and remote access. The limits are slower speed, because of the encryption, and a dependence on the public network under it.

### Worked example

```java
public class Example {
    public static void main(String[] args) {
        int[] links = {4, 250, 5000};
        String[] name = {"PAN", "LAN", "WAN"};
        for (int i = 0; i < links.length; i++) {
            int kind = 3;
            if (links[i] <= 10) {
                kind = 1;
            } else if (links[i] <= 1000) {
                kind = 2;
            }
            System.out.println(links[i] + " metres: " + name[kind - 1]);
        }
    }
}
```

Output:

```text
4 metres: PAN
250 metres: LAN
5000 metres: WAN
```

### Walk through it

| Link | Test that matches | Kind |
|---|---|---|
| 4 metres | 4 <= 10 | 1, a PAN |
| 250 metres | 250 <= 1000 | 2, a LAN |
| 5000 metres | no test matches | 3, a WAN |

kind starts at 3. Each test runs in order, and the first one that matches sets the kind. A link of 4 metres also passes the second test, so the order of the tests matters.

A method that returns a boolean can return a test directly, as in `return encrypted && overPublic;`. The && joins 2 tests, and the result is true only when both are true. That is how isVpn needs both parts.

### Watch out

- Check the smallest limit first. If the LAN test runs first, every PAN link is called a LAN.
- Use <= and not <, or a link of exactly 10 metres is named wrongly.
- A VPN is not a cable. It is a private network made with encryption over a public one, so it needs both parts.
- Never add the links of a network. Its reach is the longest link, not the total.
