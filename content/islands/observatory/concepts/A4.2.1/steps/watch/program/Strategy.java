// Machine learning: a program learns from past data to make predictions.
// The past data is the training data. What the program learns is a model.
// Bad data makes a bad model, so the data goes through data cleaning first.
// Each sensor gives 1 column of data. A column is a feature: here, moisture.
// A good reading is 0 to 100. -1 is a missing value: the sensor missed it.
// A value above 100 is an outlier: it sits far outside the normal range.
// Deletion drops them. Only good readings stay.
int[] readings = {40, -1, 55, 250, 70, 30};
for (int i = 0; i < readings.length; i++) {
    drone.watch("reading", readings[i]);
    if (readings[i] >= 0 && readings[i] <= 100) {
        drone.plant(Crop.WHEAT);
    }
    drone.moveEast();
}
