// Each feature is 1 dimension of the data. 3 features make a 3-dimensional space.
// Cut each feature's values into 2 bands, such as low and high. Each mix of bands is 1 cell. Data falls into cells.
// cells = 2 multiplied by itself once for each feature, called 2 to the power features.
// The curse of dimensionality: the cells grow far faster than the data that fills them.
// Most cells stay empty, so the data is sparse. A model can then overfit:
// it fits its training data too closely and predicts new data badly.
int cells = 1;
for (int features = 1; features <= 3; features++) {
    cells = cells * 2;
    drone.watch("features", features);
    drone.watch("cells", cells);
    for (int i = 0; i < cells; i++) {
        drone.plant(Crop.WHEAT);
        drone.moveEast();
    }
    for (int i = 0; i < cells; i++) {
        drone.moveWest();
    }
    drone.moveSouth();
}
