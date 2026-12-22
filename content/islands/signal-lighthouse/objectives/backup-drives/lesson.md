# Backup Drives

The lighthouse keeps its logs on drives. Sizes and capacities are in GB, whole numbers. The farm calls 3 methods.

- filesThatFit(sizes, capacity): the files come in order and go on 1 drive. A file is saved when it still fits in the free space, else it is skipped. A later, smaller file can still be saved. Returns how many files are saved.
- drivesNeeded(sizes, capacity): the files go on a drive in order. When the next file does not fit, a new drive starts and the file goes on it. The drive before is never used again. Returns how many drives are used. Every file is at most capacity.
- copySeconds(size, speed): returns the seconds to copy size GB at speed GB per second. A part of a second counts as a whole second.

Example: sizes {4, 3, 5, 2} and capacity 10. filesThatFit returns 3, because the 5 does not fit after 7 GB, and the 2 does. drivesNeeded returns 2: drive 1 holds 4 and 3, drive 2 holds 5 and 2. copySeconds(11, 5) returns 3. Every test has at least 1 file.

The code you start with returns 0 from all 3 methods.

## Lesson: Secondary Storage (A1.1.7)

### Why here

The lighthouse must keep its logs when the power goes out. RAM cannot do that. Bossy needs to know which drive suits which job.

### Explain

**Secondary storage** keeps data when the power is off, so it is non-volatile. It is larger and slower than primary memory, and it costs less for each GB. A program is first loaded from it into RAM.

**Internal** drives sit inside the computer.

- **HDD** (hard disk drive) stores data on spinning magnetic disks. A moving head reads and writes it. It has a big capacity and a low price for each GB. But it is slower, uses more power and can break when knocked.
- **SSD** (solid state drive) stores data in flash memory chips. It has no moving parts, so it is fast, silent and tough, and it uses less power. It costs more for each GB.
- **eMMC** (embedded multimedia card) is a small flash chip fixed on the main board. It is cheap and small, so it is used in phones, tablets and cheap laptops. It is slower than an SSD and cannot be replaced.

**External** drives connect to the computer by a cable or a network, and can be taken away.

- **External HDD and SSD** are portable drives for backups and big files.
- **Optical drives** read and write discs, such as a CD, a DVD or a Blu-ray, with a laser. Discs are cheap and last long, so they suit software and archives, but they are slow and scratch.
- **Flash drives** are small flash devices with a USB plug. They carry files from 1 computer to another.
- **Memory cards** are small flash cards, such as an SD card, in cameras, phones and game consoles.
- **NAS** (network attached storage) is a box of drives on a network. Many users share it, and it often holds the backups of a home or an office.

| Scenario | A good choice | Why |
|---|---|---|
| Run the system fast | internal SSD | speed |
| Store many videos cheaply | internal HDD | price for each GB |
| Carry a file to school | flash drive | small, portable |
| Back up a whole office | NAS | shared, big |
| Keep a film or old data for years | optical disc | cheap, long life |

### Worked example

```java
public class Example {
    public static void main(String[] args) {
        int[] sizes = {4, 3, 5, 2};
        int capacity = 10;
        int used = 0;
        int saved = 0;
        int drives = 1;
        int onDrive = 0;
        for (int i = 0; i < sizes.length; i++) {
            if (used + sizes[i] <= capacity) {
                used = used + sizes[i];
                saved++;
            }
            if (onDrive + sizes[i] > capacity) {
                drives++;
                onDrive = 0;
            }
            onDrive = onDrive + sizes[i];
        }
        System.out.println("files that fit on 1 drive: " + saved);
        System.out.println("drives for all files: " + drives);
        int ssd = 11 / 5;
        if (11 % 5 > 0) {
            ssd++;
        }
        System.out.println("copy 11 GB at 5 GB per second: " + ssd + " seconds");
    }
}
```

Output:

```text
files that fit on 1 drive: 3
drives for all files: 2
copy 11 GB at 5 GB per second: 3 seconds
```

### Walk through it

| File | On 1 drive (10 GB) | On a new drive when needed |
|---|---|---|
| 4 | saved, 4 used | drive 1 |
| 3 | saved, 7 used | drive 1 |
| 5 | skipped, 12 is too much | drive 2 |
| 2 | saved, 9 used | drive 2 |

11 GB at 5 GB per second is 2 seconds and 1 GB left over, so it takes 3 seconds. A slow drive with 1 GB per second needs 11 seconds.

### Watch out

- A file that fits exactly is saved. Use `<=`, not `<`, for the capacity.
- An external drive can be lost or stolen. Keep a backup somewhere else as well.
- Speed and price work against each other. The fastest drive is rarely the cheapest for each GB.
