# Server Desk

The farm office has a small network. Your Strategy gives it 3 helpers. The farm calls each method with its own lists and checks what it returns.

- lookup: a name server keeps 2 lists. names[i] is the number of a name and addresses[i] is its address. Return the address of the asked name, or -1 when the name is not listed.
- leaseAddress: taken[a] is 1 when address a is in use and 0 when it is free. Return the lowest free address, or -1 when every address is in use.
- serversNeeded: each server answers at most capacity requests at once. Return how many servers the requests fill, plus spares extra servers that wait in case one breaks.

Example: names {7, 3, 9} with addresses {40, 41, 42}. lookup for name 3 returns 41. The list taken {1, 1, 0, 1} gives the lease 2. For 10 requests, capacity 4 and 1 spare, serversNeeded returns 4: 3 carry the load and 1 waits. Every name in a test is different. Every test has at least 1 request and a capacity of at least 2.

The code you start with returns 0 from every method.

## Lesson: What Servers Do (A2.2.2)

### Why here

The farm office shares one network. Every machine asks for something: an address, a file, a page. Bossy needs to know which machine answers which question, and how many answers the network can give at once.

### Explain

A **server** is a computer that answers requests. The computers that ask are **clients**. A network has several kinds of server. Each has its own **function**, the job it does.

- **Domain name server (DNS):** keeps a table of names and addresses. It turns a name that people can read into the numeric address that computers use.
- **Dynamic host configuration protocol (DHCP) server:** lends addresses to devices that join the network. Nobody sets them by hand. It takes an address back when the device leaves.
- **File server:** stores shared files, so many users can open, save and back up files in one place.
- **Mail server:** receives email, stores it and sends it on until the user collects it.
- **Proxy server:** sits between users and the internet. It passes requests on, keeps copies of popular pages and can block sites.
- **Web server:** stores the pages of a website and sends them to any browser that asks.

4 factors decide whether a server fits its job.

- **Function:** does the server do the job that the network needs?
- **Scalability:** how well the service copes when requests grow. A group of servers that share the load scales better than 1 server.
- **Reliability:** how often the service works when it is needed. A spare server or a copy of the data keeps the service running when 1 server fails.
- **Security:** who may reach the server and what they may do. A server holds the data of many users, so it needs passwords, updates and a firewall, a filter that blocks unwanted traffic.

### Worked example

```java
public class Example {
    public static void main(String[] args) {
        int[] names = {7, 3, 9};
        int[] addresses = {40, 41, 42};
        int asked = 3;
        for (int i = 0; i < names.length; i++) {
            if (names[i] == asked) {
                System.out.println("DNS: name " + asked + " is at address " + addresses[i]);
            }
        }
        int[] taken = {1, 1, 0, 1};
        int lease = -1;
        for (int a = 0; a < taken.length; a++) {
            if (lease == -1 && taken[a] == 0) {
                lease = a;
            }
        }
        System.out.println("DHCP: lease address " + lease);
        int left = 10;
        int servers = 0;
        while (left > 0) {
            servers++;
            left = left - 4;
        }
        System.out.println("Servers: " + servers + " for the load, " + (servers + 1) + " with 1 spare");
    }
}
```

Output:

```text
DNS: name 3 is at address 41
DHCP: lease address 2
Servers: 3 for the load, 4 with 1 spare
```

### Walk through it

| Server | Working | Result |
|---|---|---|
| DNS | name 3 sits at place 1 of names, so read addresses[1] | 41 |
| DHCP | addresses 0 and 1 are in use, address 2 is the first free one | 2 |
| Web servers | left goes 10, 6, 2, then below 0: 3 rounds | 3, or 4 with the spare |

Each result shows one function. The count of web servers shows scalability: more requests need more servers. The spare shows reliability: when 1 server fails, the service stays up.

### Watch out

- A lookup returns -1 only after the loop has checked every name. Return the address at once when the names match.
- A lease is the lowest free address, not the last free one. Stop at the first 0.
- Round the number of servers up. 10 requests at 4 for each server need 3 servers, not 2. The last 2 requests still need a server.
- A spare is added after the load is counted. It does not answer requests while every other server works.
- Scalability and reliability are different. A big server can answer many requests, but when it fails there is no spare to take over.
