# Bell or Look

A device at the mill sends events, such as a bell at the gate. The farm gives you signal: signal[i] is 1 when an event happens at tick i. The CPU can look for events by polling, or the device can ring a bell by interrupt. The farm calls 3 methods.

- pollChecks: the CPU polls at tick 0 and then every interval ticks. It returns how many polls happen in the whole signal. Each poll costs 1 unit.
- pollDelay: an event waits until the next poll at or after its tick. It returns the total ticks that all events wait.
- pollingCheaper: an interrupt costs cost units for each event and waits 0 ticks. It returns true when polling uses fewer units than interrupts.

Example: 9 ticks with events at ticks 1 and 6, and interval 3. pollChecks returns 3 and pollDelay returns 2. With cost 2, pollingCheaper returns true. With equal costs, pollingCheaper returns false.

The code you start with returns 0 or false.

## Lesson: Polling and Interrupts (A1.3.4)

### Why here

A computer must notice things that happen outside it, such as a key press or a finished disk read. It can look for them or be told. The choice changes speed, battery life and safety.

### Explain

**Polling** means the CPU checks a device again and again. It asks whether an event happened. **Interrupt handling** means the device sends a signal when an event happens. The CPU pauses its work and saves where it was. It runs a small routine called an **interrupt handler** and then goes back.

To **evaluate** is to weigh the strengths and limits and reach a judgement. These factors decide it.

- **Event frequency**: how often events happen. Frequent events make polling efficient, because most polls find something. Rare events waste polls.
- **CPU processing overheads**: the extra work. Polling spends a check even when nothing happened. An interrupt spends work to save and restore the CPU's place.
- **Power source**: a battery needs savings. Polling keeps the CPU awake, while interrupts let it sleep. Mains power makes the waste matter less.
- **Event predictability**: when events come at a steady rhythm, polling at that rhythm works well. Unpredictable events suit interrupts.
- **Controlled latency**: latency is the wait before an event is handled. Polling sets a worst case, which is the interval. Interrupts are fast but can bunch up.
- **Security concerns**: an interrupt handler runs with high privilege. A faulty or hostile device could flood the CPU with interrupts and stall the machine. Polling keeps the CPU in charge of when it looks.

Keyboards and mice are rare and unpredictable, so they use interrupts. A busy network card may switch to polling. Disk operations tell the CPU by interrupt when a transfer ends. Embedded and real-time systems pick by the latency they must guarantee.

### Worked example

```java
public class Example {
    public static void main(String[] args) {
        int[] signal = {0, 1, 0, 0, 0, 0, 1, 0, 0};
        int interval = 3;
        int cost = 2;
        int checks = 0;
        int events = 0;
        int delay = 0;
        for (int t = 0; t < signal.length; t++) {
            if (t % interval == 0) {
                checks++;
            }
            if (signal[t] == 1) {
                events++;
                delay = delay + (interval - t % interval) % interval;
            }
        }
        System.out.println("polling: " + checks + " units, total delay " + delay + " ticks");
        System.out.println("interrupts: " + events * cost + " units, total delay 0 ticks");
    }
}
```

Output:

```text
polling: 3 units, total delay 2 ticks
interrupts: 4 units, total delay 0 ticks
```

### Walk through it

| Tick | Event | Poll | What happens |
|---|---|---|---|
| 0 | no | yes | check finds nothing |
| 1 | yes | no | waits 2 ticks for the poll at tick 3 |
| 3 | no | yes | check finds the event |
| 6 | yes | yes | check finds it at once |

Polling made 3 checks for 2 events, and 1 event waited 2 ticks. Interrupts cost 4 units but nothing waited. With rarer events, the checks would stay the same and interrupts would get cheaper.

### Watch out

- A poll at tick 0 counts, so a signal of 9 ticks with interval 3 has 3 polls, not 2.
- An event that lands on a poll tick waits 0 ticks. Use % to find the rest, and add a wait only when the rest is not 0.
- Compare whole costs. Polling costs its checks, interrupts cost events times cost, and neither is better in every case.
- Lower delay is not free. A shorter interval cuts the wait but adds checks.
