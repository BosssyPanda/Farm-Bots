# Resource Desk

The mill has a desk that shares memory between apps. The farm gives you wants: wants[i] is how many units of memory app i asks for. It also gives you free, the units the system has. The apps are served in order. The farm calls 3 methods.

- grant: returns an array with the units each app gets. An app gets all it asked for when that many units are still free, otherwise 0. After a refusal the next app is still tried.
- unused: returns how many units are still free after every app has been served.
- denied: returns how many apps got 0 units.

Example: wants {2, 3, 4} and free 6. grant returns {2, 3, 0}, unused returns 1 and denied returns 1. Every request is at least 1, so an app with 0 units was always refused.

The starter returns 0 or an array of zeros.

## Lesson: Operating Systems (A1.3.1)

### Why here

Every app on a computer wants the same things: memory, the processor, the disk, the screen. If each app grabbed them by itself, the apps would collide and the machine would crash. Something has to decide. That something is the operating system.

### Explain

An **operating system** (OS) is the program that sits between the hardware and the apps. Its role is to manage the **system resources**: the processor time, the memory, the storage and the devices.

- **Abstraction** means hiding a messy detail behind a simple one. Hardware is complicated: each disk, screen and keyboard works its own way. The OS hides this. An app says "save this file" and never needs to know which disk model is inside.
- **Managing resources** means the OS decides who gets what and when. Apps ask. They do not take.
- **Sharing** means many apps use the same hardware at the same time. The OS keeps their requests apart, so one app cannot overwrite the memory of another.
- **Device drivers** are small programs that teach the OS how to talk to one device. The OS carries them, so an app never needs one.
- **A simple interface** means every app uses the same few requests, such as open a file or draw a window. The same app then runs on many different machines.

Without an OS, every app would carry its own code for every device. With an OS, the hard part is written once.

The OS also protects. It keeps each app inside the memory it was given, so a bug in 1 app cannot damage another. The user sees the result as a computer that stays stable while many apps run.

### Worked example

```java
public class Example {
    public static void main(String[] args) {
        int[] wants = {2, 3, 4};
        int left = 6;
        for (int i = 0; i < wants.length; i++) {
            if (wants[i] <= left) {
                left = left - wants[i];
                System.out.println("app " + i + " asks " + wants[i] + ": granted, " + left + " left");
            } else {
                System.out.println("app " + i + " asks " + wants[i] + ": refused, " + left + " left");
            }
        }
    }
}
```

Output:

```text
app 0 asks 2: granted, 4 left
app 1 asks 3: granted, 1 left
app 2 asks 4: refused, 1 left
```

### Walk through it

| App | Asks | Free before | Result |
|---|---|---|---|
| 0 | 2 | 6 | granted, 4 left |
| 1 | 3 | 4 | granted, 1 left |
| 2 | 4 | 1 | refused |

The apps never touch the memory themselves. They ask, and the OS answers by looking at one number, left. That number is the resource the OS manages. App 2 is refused because 4 does not fit in 1, and the OS stays in charge of what remains. If app 2 had asked for 1 unit instead, the OS would have granted it and left 0.

### Watch out

- Use at most, written as <=. An app that asks for exactly what is left still fits. With free 5 and wants {5}, the app is granted.
- Do not stop at the first refusal. A later, smaller app may still fit, so the loop goes on to the next app.
- Take the request away from left only when you grant it. A refused app takes nothing.
- Reading the answer as a count of apps is a mistake. unused counts units, denied counts apps, and grant lists the units of each app.
- The OS does not make the hardware bigger. It shares what exists, so a refusal is a normal answer, not an error.
