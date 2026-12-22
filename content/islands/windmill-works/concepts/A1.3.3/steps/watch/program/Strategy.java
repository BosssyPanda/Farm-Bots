// The CPU is the part of a computer that runs programs.
// CPU scheduling decides which process (a running program,
// here a job at the mill) gets the CPU next.
// First come, first served: processes run in arrival order.
// Round robin: each process gets a time slice (a short fixed time) in turn.
// Priority: the most important process goes first.
// A multilevel queue keeps 1 queue for each kind of process.
// Bossy moves 1 tile per minute, so his x is the clock.
// new int[n] makes an array of n zeros.
int[] minutes = {3, 2, 4};
int[] waits = new int[minutes.length];
int clock = 0;
for (int i = 0; i < minutes.length; i++) {
    waits[i] = clock;
    drone.watch("process", i);
    drone.watch("wait", waits[i]);
    for (int m = 0; m < minutes[i]; m++) {
        drone.moveEast();
    }
    clock = clock + minutes[i];
    drone.plant(Crop.WHEAT);
}
