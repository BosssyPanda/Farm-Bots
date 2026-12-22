// A model predicts the harvest of plots. Its error says how far it misses.
// Test a model on held-out data: plots it was not trained on.
// A model that only fits its training data overfits. One too simple underfits.
int[] actual = {10, 20, 30};
int[] predicted = {12, 17, 30};
long total = 0;
for (int i = 0; i < actual.length; i++) {
    int miss = actual[i] - predicted[i];
    total = total + miss * miss;
    drone.watch("miss", miss);
    drone.watch("squared", miss * miss);
    drone.moveEast();
}
// Squared error adds up each miss times itself. A big miss costs far more.
// A long is a whole-number type, like int, that holds far bigger numbers. Squares add up fast.
// The model with the smallest error on held-out data wins.
