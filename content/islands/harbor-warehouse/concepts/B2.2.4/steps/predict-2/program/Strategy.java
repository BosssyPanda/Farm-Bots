int[] trucks = {6, 1, 9, 4};
int[] queue = new int[6];
int head = 0;
int tail = 0;
for (int i = 0; i < 4; i++) {
    queue[tail] = trucks[i];
    tail = tail + 1;
    drone.moveEast();
}
head = head + 1;
head = head + 1;
drone.watch("front", queue[head]);
