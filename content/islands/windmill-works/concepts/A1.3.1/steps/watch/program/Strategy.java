// An operating system (OS) manages the resources of a computer.
// Apps never touch the hardware. They ask, and the OS decides.
// The resource here is 6 units of memory. wants[i] is what app i asks for.
// Bossy moves 1 tile east for each app.
int free = 6;
int[] wants = {2, 3, 4};
for (int app = 0; app < wants.length; app++) {
    if (wants[app] <= free) {
        free = free - wants[app];
        drone.plant(Crop.WHEAT);
    }
    drone.watch("app", app);
    drone.watch("free", free);
    drone.moveEast();
}
