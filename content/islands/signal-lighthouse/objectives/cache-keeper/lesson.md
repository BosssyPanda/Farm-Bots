# Cache Keeper

The lighthouse CPU asks memory for addresses, 1 request at a time. A cache with some slots sits between the CPU and RAM. Each slot holds the copy of 1 address. Addresses are numbers from 1 up, and 0 means an empty slot. The cache starts empty. The farm calls 3 methods with the list requests and the number of slots.

- If a request finds its address in a slot, that is a hit. The CPU reads the copy.
- If not, that is a miss. The CPU reads RAM and saves a copy. Copies fill slot 0, then slot 1, and so on. After the last slot they start again at slot 0, so a new copy replaces the oldest one.
- countHits: returns how many requests are hits.
- countMisses: returns how many requests are misses.
- accessTicks: returns the ticks of all requests. A hit takes 1 tick and a miss takes 10.

Example: requests {1, 2, 1, 2, 3, 1} and 2 slots. There are 2 hits and 4 misses, so accessTicks returns 42. Every test has at least 1 request.

The code you start with returns 0 from all 3 methods.

## Lesson: Primary Memory (A1.1.4)

### Why here

The CPU can work only as fast as it gets its data. The lighthouse has several kinds of memory, and each has a job. Bossy must know which one to use and what a cache saves.

### Explain

**Primary memory** is the memory that the CPU reaches directly. It is fast and small.

- **RAM** (random-access memory) holds the programs and data in use now. Any place is read in the same time, which is why it is called random access. RAM can be read and written. It is volatile: it loses its content when the power goes off.
- **ROM** (read only memory) holds instructions that must stay, such as the program that starts the computer. It is normally only read. It is non-volatile: it keeps its content without power.
- **Cache** is a small memory between the CPU and RAM, faster than RAM. It holds copies of the data and instructions that will probably be needed again soon. It has levels. **L1** is the smallest and fastest, and sits inside each core. **L2** is larger and slower. **L3** is the largest of the 3 and is shared by the cores.
- **Registers** are the tiniest and fastest memory, inside the CPU. They hold the values in use at this moment.

| Memory | Size | Speed | Content |
|---|---|---|---|
| registers | tiny | fastest | values in use now |
| L1, L2, L3 cache | small | faster than RAM | copies of recent data |
| RAM | large | fast | programs and data in use |
| ROM | small | fast | start-up instructions |

**How the CPU uses them to work faster.** The CPU looks in the fastest memory first. If the data is not there, it looks in the next one, and so on to RAM. A program often uses the same data again, or data nearby. So a small cache answers most requests.

- A **cache hit** means the data is in the cache. The CPU reads it at once.
- A **cache miss** means the data is not in the cache. The CPU waits while RAM is read, and the cache saves a copy for next time.

The hit rate is the hits divided by all requests. A higher rate means a faster computer.

### Worked example

```java
public class Example {
    public static void main(String[] args) {
        int[] requests = {1, 2, 1, 2, 3, 1};
        int[] cache = new int[2];
        int next = 0;
        int hits = 0;
        for (int i = 0; i < requests.length; i++) {
            boolean found = false;
            for (int slot = 0; slot < cache.length; slot++) {
                if (cache[slot] == requests[i]) {
                    found = true;
                }
            }
            if (found) {
                hits++;
            } else {
                cache[next] = requests[i];
                next = (next + 1) % cache.length;
            }
        }
        int misses = requests.length - hits;
        System.out.println("hits " + hits + ", misses " + misses + ", ticks " + (hits * 1 + misses * 10));
    }
}
```

Output:

```text
hits 2, misses 4, ticks 42
```

### Walk through it

| Request | Result | Cache after it |
|---|---|---|
| 1 | miss | 1, empty |
| 2 | miss | 1, 2 |
| 1 | hit | 1, 2 |
| 2 | hit | 1, 2 |
| 3 | miss | 3, 2 |
| 1 | miss | 3, 1 |

The cache has 2 slots. The request for 3 replaces the oldest copy, which is 1. Then 1 is gone, so the last request is a miss. The 4 misses cost 40 ticks and the 2 hits cost 2.

### Watch out

- A hit needs the address to be in the cache already. The first request for an address is always a miss.
- A miss costs far more than a hit. Few misses matter more than a fast cache.
- A bigger cache gives more hits, but it costs more money and space.
- ROM and RAM are not the same. Unlike ROM, RAM loses its content when the power goes off.
