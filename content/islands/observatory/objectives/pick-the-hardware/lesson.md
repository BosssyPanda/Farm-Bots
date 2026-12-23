# Pick the Hardware

The observatory trains its models on hardware of many sizes. The farm describes each job in whole numbers and calls 3 methods.

- roundsNeeded: a device does up to units operations at once, in rounds. It returns how many rounds work operations need. A part round still takes a whole round.
- machinesNeeded: a cloud platform adds machines as data grows. Each machine holds machineGb GB. It returns how many machines are needed to hold dataGb GB.
- bestDevice: the devices, cheapest first, are "laptop" with 4 units, "GPU" with 64 and "TPU" with 256. It returns the name of the first device that finishes the work in at most maxRounds rounds. When no device does, it returns "HPC", a high-performance computing centre.

Example: roundsNeeded with work 10 and units 4 returns 3. machinesNeeded with data 25 and machines of 10 returns 3. bestDevice with work 300 and maxRounds 6 returns "GPU": the laptop needs 75 rounds, and the GPU needs 5.

In every test, work and data are at least 1. A device that needs exactly maxRounds rounds is fast enough. The code you start with returns 0 from the numbers and an empty String from bestDevice.

## Lesson: Hardware for Learning (A4.1.2)

### Why here

The observatory trains models on large data, and the training can take hours or weeks. The hardware decides how long it takes, how much data fits and how far the system can grow. Bossy must pick hardware that fits the job.

### Explain

To **describe** the hardware, say what each kind is and what scenario it suits. The choice depends on 3 factors.

- **Processing**: how many operations the hardware does at once. Training repeats the same maths on huge amounts of data, so more parallel units mean fewer rounds.
- **Storage**: how much data and model the hardware holds, and how fast it reads them.
- **Scalability**: how far the system can grow when the job grows.

The range runs from a standard laptop to advanced infrastructure.

- **Standard laptop**: a few processor cores, a small memory. It suits small data, learning to code and trying out an idea. It is cheap and slow for large training.
- **GPU (graphics processing unit)**: thousands of small units that run the same maths in parallel. It trains **deep learning** models far faster than a laptop. It uses a lot of power.
- **TPU (tensor processing unit)**: a chip made for the maths of neural networks. It is faster and thriftier than a GPU for that work, and less general.
- **ASIC (application-specific integrated circuit)**: a chip built for 1 fixed job. It is very fast and efficient, but it cannot change, and it costs a lot to design. A TPU is a kind of ASIC.
- **FPGA (field-programmable gate array)**: a chip whose circuits can be rewired after it is made. It sits between a general chip and an ASIC. It suits an algorithm that changes, with a short delay.
- **Edge device**: a small device close to where data is made, such as a phone, camera or car. It runs a trained model on the spot, with a short delay, no network and more privacy. Power and memory are small.
- **Cloud-based platform**: computers rented over the internet. Storage and machines grow on demand, and the customer pays for use. It is flexible, but data must travel, and the bill can grow.
- **HPC (high-performance computing) centre**: thousands of powerful machines joined by fast networks. It suits the largest jobs, such as training a giant model. It costs the most.

### Worked example

The methods count rounds and machines, then pick the cheapest device that is fast enough.

```java
public class Example {
    static int roundsNeeded(int work, int units) {
        int rounds = work / units;
        if (work % units != 0) {
            rounds = rounds + 1;
        }
        return rounds;
    }

    static int machinesNeeded(int dataGb, int machineGb) {
        int machines = 1;
        int room = machineGb;
        while (room < dataGb) {
            machines++;
            room = room + machineGb;
        }
        return machines;
    }

    static String bestDevice(int work, int maxRounds) {
        String[] name = {"laptop", "GPU", "TPU"};
        int[] units = {4, 64, 256};
        String pick = "HPC";
        for (int i = name.length - 1; i >= 0; i--) {
            if (roundsNeeded(work, units[i]) <= maxRounds) {
                pick = name[i];
            }
        }
        return pick;
    }

    public static void main(String[] args) {
        System.out.println("rounds: " + roundsNeeded(10, 4));
        System.out.println("machines: " + machinesNeeded(25, 10));
        System.out.println("laptop rounds: " + roundsNeeded(300, 4));
        System.out.println("GPU rounds: " + roundsNeeded(300, 64));
        System.out.println("best device: " + bestDevice(300, 6));
    }
}
```

Output:

```text
rounds: 3
machines: 3
laptop rounds: 75
GPU rounds: 5
best device: GPU
```

### Walk through it

| Device | Units | Rounds for 300 operations | Within 6 rounds? |
|---|---|---|---|
| Laptop | 4 | 75 | No |
| GPU | 64 | 5 | Yes |
| TPU | 256 | 2 | Yes |

Both the GPU and the TPU are fast enough. The loop goes from the last device to the first, so the cheapest fit is picked last. The answer is the GPU. For storage, 25 GB on machines of 10 GB needs 3 machines, because 2 hold only 20.

### Watch out

- A faster device is not always the right one. It costs more, so pick the cheapest that finishes in time.
- A part round still takes a whole round. 10 operations on 4 units take 3 rounds, not 2.5.
- Training and running a trained model are different jobs. Edge devices usually run models and rarely train large ones.
- A TPU is an ASIC. It is built for neural networks, so it cannot do every job well.
- Cloud platforms scale on demand, but they add delay and running cost. An HPC centre has the most power and the highest price.
