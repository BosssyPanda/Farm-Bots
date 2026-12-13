int total = 0;
for (int i = 3; i < 6; i++) {
    total = total + i;
}
drone.watch("total", total);
