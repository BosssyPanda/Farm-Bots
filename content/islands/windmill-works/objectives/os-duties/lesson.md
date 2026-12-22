# OS Duties

The mill's operating system does many jobs. This challenge covers 3 of them, and the farm calls 3 methods.

- allowed: security. A user may open a file only when userLevel is at least fileLevel. It returns true or false.
- usage: accounting. owner[i] is the user who ran job i and minutes[i] is how long it ran. It returns the total minutes of the jobs that user userId ran.
- firstFit: memory management. holes[i] is the size of free hole i. It returns the index of the first hole that is at least size big, or -1 when none is.

Example: owner {0, 1, 0}, minutes {5, 3, 4}: usage for userId 0 returns 9. Holes {3, 9, 5} and size 4: firstFit returns 1. Hole 0 is too small and hole 1 is the first that fits. Levels 2 and 2: allowed returns true.

The code you start with returns false, 0 and -1.

## Lesson: What an OS Does (A1.3.2)

### Why here

An OS shares the machine between many apps and users, all at once. It cannot do that with 1 rule. It has a set of duties, and each duty is a small problem that Java can solve.

### Explain

The OS has 1 overall task: **maintaining system integrity**. It must keep the machine correct and safe while apps start, stop and fail. To do so it runs **background operations**. These are tasks that go on without the user asking, such as updating, logging and tidying memory.

These are the functions of an OS.

- **Memory management**: giving each program a part of memory and taking it back when the program ends. It stops one program from overwriting another.
- **File system**: organizing data on storage as named files in folders, so it can be found, saved and deleted.
- **Device management**: controlling devices such as keyboards, printers and disks through drivers.
- **Scheduling**: choosing which process uses the processor next.
- **Security**: deciding who may do what. Users log in, and each file has permissions.
- **Accounting**: recording how much of a resource each user or program has used, for limits or billing.
- **Graphical user interface (GUI)**: windows, icons and a pointer, so people do not have to type commands.
- **Virtualization**: making 1 physical machine act like several separate machines.
- **Networking**: connecting the machine to others and sharing files and devices.

### Worked example

```java
public class Example {
    public static void main(String[] args) {
        int[] holes = {3, 9, 5};
        int size = 4;
        int found = -1;
        for (int i = 0; i < holes.length; i++) {
            if (found == -1 && holes[i] >= size) {
                found = i;
            }
        }
        System.out.println("a program of size " + size + " goes into hole " + found);
        int[] owner = {0, 1, 0};
        int[] minutes = {5, 3, 4};
        int total = 0;
        for (int i = 0; i < owner.length; i++) {
            if (owner[i] == 0) {
                total = total + minutes[i];
            }
        }
        System.out.println("user 0 used " + total + " minutes");
        System.out.println("level 1 may open level 3: " + (1 >= 3));
    }
}
```

Output:

```text
a program of size 4 goes into hole 1
user 0 used 9 minutes
level 1 may open level 3: false
```

### Walk through it

| Duty | What the code does | Result |
|---|---|---|
| Memory management | Look at holes in order and keep the first that fits | hole 1 |
| Accounting | Add the minutes of the jobs that user 0 ran | 9 |
| Security | Compare the user's level with the file's | false |

First fit stops at the first hole that fits. Hole 2 would also fit, but it is not the first. The OS does these jobs in the background while apps run, which keeps the system stable.

### Watch out

- Security uses at least, written as >=. A user whose level equals the file's level may open it.
- Accounting adds only the jobs of 1 user. A user who ran no job has used 0 minutes.
- First fit takes the first hole that is big enough, not the smallest one. Return -1 only after every hole was too small.
- A duty is not the same as an app. The OS does these jobs for apps, so an app does not need its own copy.
