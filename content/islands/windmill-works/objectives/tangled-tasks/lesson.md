# Tangled Tasks

The mill runs many tasks at once, and they share machines. The farm calls 3 methods.

- contenders: wants[i] is the resource that task i needs, such as 0 for the grindstone. It returns how many tasks need the resource you are given.
- inDeadlock: waitsFor[i] is the task that task i waits for, or -1 when it waits for none. It returns true when following the waits from task leads back to task.
- deadlockedCount: it returns how many tasks are in a deadlock.

Example: wants {0, 1, 0, 2} and resource 0: contenders returns 2. Waits {1, 2, 1, 0}: tasks 1 and 2 wait for each other, so deadlockedCount returns 2. Task 0 waits into that circle but is not in it, so inDeadlock returns false for task 0.

The code you start with returns 0 or false.

## Lesson: Multitasking (A1.3.5)

### Why here

A computer seems to do many things at once: music, a download, a document. The OS makes that happen, and it must also stop the tasks from fighting over what they share.

### Explain

**Multitasking** means the OS keeps several tasks in progress at the same time. On 1 processor, the OS switches between them so fast that they seem to run together.

- **Task scheduling** decides which task gets the processor next and for how long. A task that is ready but not running waits its turn. The OS must be fair and also keep the machine busy.
- **Resource allocation** means handing out memory, files and devices to tasks. Each grant must be recorded, and each resource must be given back when the task ends.
- **Resource contention** happens when 2 or more tasks need the same resource at the same time, such as 1 printer. The OS lets 1 task use it and makes the others wait. Heavy contention slows everyone down.
- **Deadlock** happens when tasks wait for each other in a circle. Task A holds the printer and waits for the scanner. Task B holds the scanner and waits for the printer. Neither can go on, and nothing ever changes.

The OS can handle deadlock in a few ways. It can hand out resources in a fixed order so a circle cannot form. It can detect a circle by looking at who waits for whom. It can then end a task, or take a resource back, to break the circle.

### Worked example

```java
public class Example {
    public static void main(String[] args) {
        int[] waitsFor = {1, 2, 0, 1};
        for (int task = 0; task < waitsFor.length; task++) {
            int current = task;
            boolean deadlock = false;
            for (int step = 0; step < waitsFor.length; step++) {
                current = waitsFor[current];
                if (current == task) {
                    deadlock = true;
                }
            }
            System.out.println("task " + task + " waits for " + waitsFor[task] + ", in a deadlock: " + deadlock);
        }
    }
}
```

Output:

```text
task 0 waits for 1, in a deadlock: true
task 1 waits for 2, in a deadlock: true
task 2 waits for 0, in a deadlock: true
task 3 waits for 1, in a deadlock: false
```

### Walk through it

| Task | Follow the waits | Back at the start? |
|---|---|---|
| 0 | 1, 2, 0 | yes |
| 1 | 2, 0, 1 | yes |
| 2 | 0, 1, 2 | yes |
| 3 | 1, 2, 0, 1 | no |

Tasks 0, 1 and 2 form a circle: each waits for the next. Task 3 waits for task 1, but nothing waits for task 3. It is stuck behind a deadlock without being part of it. It goes on only when the circle is broken.

### Watch out

- Stop after waitsFor.length waits. A task that waits into a circle without being in it would otherwise be followed forever.
- A wait of -1 ends the chain. Test for it before you read waitsFor again, or the index -1 crashes.
- Being stuck is not the same as being in a deadlock. Only the tasks in the circle are in the deadlock.
- Contention is normal and passes. Deadlock does not pass by itself.
