# Port Guard

The mill network has a firewall at its gate. Each packet that arrives carries a port, a number that names the service it wants. The farm gives you ports, where ports[i] is the port of packet i, and a list of ports. The farm calls 3 methods.

- passBlacklist: blocked names the ports to stop. It returns how many packets pass. A packet passes when its port is not on the list.
- passWhitelist: allowed names the only ports to let in. It returns how many packets pass. A packet passes when its port is on the list.
- slipThrough: attacks[i] is the port of attack packet i. It returns how many attacks a blacklist does not stop.

Example: blocked {3, 7} and ports {5, 3, 8, 7}: passBlacklist returns 2. Allowed {5, 8, 3} with the same ports: passWhitelist returns 3. Blocked {3, 7} and attacks {3, 9, 4, 7}: slipThrough returns 2.

The code you start with returns 0. A list may be empty.

## Lesson: Firewalls (A2.4.1)

### Why here

A network that is open to the whole internet is open to every attacker. A firewall is a guard at the gate. It does not make a network safe alone, but it removes a lot of danger cheaply.

### Explain

A **firewall** is hardware or software that inspects traffic between a network and the outside. It filters the traffic by rules. It checks incoming traffic, which arrives from outside, and outgoing traffic, which leaves. Each packet is checked for details such as its source address and the port it wants.

- A **whitelist** names what is allowed. Everything else is stopped. It is strict, and it stops unknown threats, but it may block something harmless.
- A **blacklist** names what is blocked. Everything else passes. It is flexible, but it cannot stop an attack that nobody has listed yet.
- **Rules** combine these tests, such as "allow port 443 to the web server, block the rest".

To **discuss** how well a firewall protects a network, weigh its strengths against its limits.

**Strengths**: it stops unwanted traffic before it reaches any device. It hides closed ports and keeps a log. It is a single place to set policy. Outgoing rules can stop malware from calling home.

**Limitations**: it cannot see inside traffic that it allows. A phishing email or a harmful file from an allowed port gets through. It cannot stop a threat that starts inside the network, such as an infected USB stick. Encrypted traffic hides its content. A wrong rule opens a hole, and old rules miss new attacks.

**NAT** (network address translation) lets many devices share 1 public address. The router keeps a table of connections and sends replies to the right device. Outside traffic that no inside device asked for has no entry, so it is dropped. The inside addresses stay hidden, which adds protection.

### Worked example

```java
public class Example {
    static boolean listed(int[] list, int port) {
        for (int i = 0; i < list.length; i++) {
            if (list[i] == port) {
                return true;
            }
        }
        return false;
    }

    public static void main(String[] args) {
        int[] blocked = {3, 7};
        int[] allowed = {5, 8};
        int[] ports = {5, 3, 8, 7, 4};
        int black = 0;
        int white = 0;
        for (int i = 0; i < ports.length; i++) {
            if (!listed(blocked, ports[i])) {
                black++;
            }
            if (listed(allowed, ports[i])) {
                white++;
            }
        }
        System.out.println("blacklist lets in " + black + " of " + ports.length);
        System.out.println("whitelist lets in " + white + " of " + ports.length);
    }
}
```

Output:

```text
blacklist lets in 3 of 5
whitelist lets in 2 of 5
```

### Walk through it

| Port | Blacklist {3, 7} | Whitelist {5, 8} |
|---|---|---|
| 5 | passes | passes |
| 3 | stopped | stopped |
| 8 | passes | passes |
| 7 | stopped | stopped |
| 4 | passes | stopped |

Port 4 shows the difference. The blacklist never heard of it, so it passes, and it could be an attack. The whitelist did not allow it, so it is stopped, and it could be harmless. The whitelist is safer and the blacklist is easier to live with.

### Watch out

- Do not mix the 2 lists. A blacklist passes what is not listed. A whitelist passes only what is listed.
- Check every port on the list, and not only the first one.
- An empty blacklist stops nothing. An empty whitelist stops everything.
- Passing the filter is not proof of a good packet. A firewall checks ports and addresses, not the intentions behind a request.
