// Round robin: each turn runs at most 1 time slice, here 2 minutes.
// left[i] is the minutes process i still needs.
// Math.min(2, left[i]) is the smaller of the 2 numbers.
// unfinished-- takes 1 away from unfinished.
// while repeats its block as long as its test is true.
int[] left = {3, 3};
int[] finish = new int[2];
int clock = 0;
int unfinished = 2;
while (unfinished > 0) {
    for (int i = 0; i < left.length; i++) {
        if (left[i] > 0) {
            int run = Math.min(2, left[i]);
            clock = clock + run;
            left[i] = left[i] - run;
            if (left[i] == 0) {
                finish[i] = clock;
                unfinished--;
            }
        }
    }
}
drone.watch("finish", finish[1]);
