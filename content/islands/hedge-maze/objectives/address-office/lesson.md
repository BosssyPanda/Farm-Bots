# Address Office

The farm network hands out numbers. An IPv4 address is made of 4 numbers. The farm gives you only the first 2 when it needs them. The farm calls 3 methods with its own numbers and checks what each returns.

- isPrivate: private addresses are for use inside 1 network only. Every address that starts with 10 is private. So is every address that starts with 172 and has a second number from 16 to 31, and every address that starts with 192 and has a second number of 168. Return true for a private address.
- addressCount: an address is made of bits, and each bit is 0 or 1. Return how many different addresses bits bits can make.
- natPort: a router hides the hosts of a private network behind 1 public address. The first host in the list hosts gets the public port 5000, the next gets 5001, and so on. Return the public port of host, or -1 when the host is not in the list.

Example: isPrivate with 172 and 20 returns true, and with 8 and 8 returns false. addressCount for 3 bits returns 8. For hosts {12, 7, 30}, natPort for host 7 returns 5001. Every test has between 1 and 20 bits, and the hosts in a list are all different.

The starter returns 0 and false.

## Lesson: IP Addresses (A2.3.1)

### Why here

Every device on the farm network needs an address, or no message can find it. Bossy must know which kinds of address exist, which ones the internet can reach and how a whole farm can share 1 of them.

### Explain

An **IP address** names a device on a network, so that data can find its way to it. There are 2 versions.

- **IPv4** has 32 bits. It is written as 4 numbers from 0 to 255, such as 192.168.1.20. It can make about 4.3 billion addresses, and these have run out.
- **IPv6** has 128 bits. It is written as 8 groups of hexadecimal digits (0 to 9 and a to f), such as 2001:db8:0:0:0:0:0:1. It can make far more addresses than there are devices, and it was made to replace IPv4.

Each added bit doubles the number of addresses, so 128 bits give much more than 32 bits.

An address can also be **public or private**.

- A **public** address is unique on the whole internet. Routers on the internet can send data to it.
- A **private** address is used inside 1 network. Many networks use the same private ranges, so the internet does not route them. Private ranges start with 10, with 172.16 to 172.31, or with 192.168.

An address can be **static or dynamic**.

- A **static** address is set by hand and never changes. Servers and printers use it, because other devices must always find them in the same place.
- A **dynamic** address is lent by a DHCP server for a lease, a set time. It may be different the next time. Laptops and phones use it, and nobody has to set it by hand.

**Network address translation (NAT)** lets a private network reach the public internet. The router swaps the private address of each outgoing message for its own public address and a port number. It keeps a table, so the reply goes back to the right host. NAT minimizes the use of IP addresses, because many hosts share 1 public address. It also lets private internal networks talk to the internet.

### Worked example

```java
public class Example {
    public static void main(String[] args) {
        int first = 172;
        int second = 20;
        boolean inside = first == 10 || (first == 172 && second >= 16 && second <= 31) || (first == 192 && second == 168);
        System.out.println(first + "." + second + " is private: " + inside);
        int bits = 8;
        int count = 1;
        for (int b = 0; b < bits; b++) {
            count = count * 2;
        }
        System.out.println(bits + " bits give " + count + " addresses");
        int[] hosts = {12, 7, 30};
        for (int i = 0; i < hosts.length; i++) {
            System.out.println("NAT: host " + hosts[i] + " leaves through public port " + (5000 + i));
        }
    }
}
```

Output:

```text
172.20 is private: true
8 bits give 256 addresses
NAT: host 12 leaves through public port 5000
NAT: host 7 leaves through public port 5001
NAT: host 30 leaves through public port 5002
```

### Walk through it

| Step | Working | Result |
|---|---|---|
| Private test | first is 172 and 20 is from 16 to 31 | private |
| 8 bits | 1 doubled 8 times: 2, 4, 8, 16, 32, 64, 128, 256 | 256 addresses |
| NAT table | host at place i gets port 5000 + i | 5000, 5001, 5002 |

An address of 32 bits would double 32 times and give 4,294,967,296. That is why IPv4 ran out and why IPv6 has 128 bits.

### Watch out

- The range 172.16 to 172.31 is private, but 172.15 and 172.32 are public. Check the second number as well as the first.
- IPv6 is not just a longer IPv4. It has more bits and a different way of writing the address.
- A private address is not secret. It only cannot be reached from the internet without the router.
- A NAT table keeps a different port for each host, so replies reach the host that asked.
