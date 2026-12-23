int product = ________;
for (int i = 1; i < ________; i++) {
    product = product * i;
    drone.watch("product", product);
}
drone.plant(Crop.WHEAT);
