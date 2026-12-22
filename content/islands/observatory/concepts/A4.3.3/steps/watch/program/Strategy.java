// A model checks 4 plots. 1 means diseased, 0 means healthy.
// actual is the truth. predicted is what the model said.
// Positive means the model said 1. True means the model was right.
// A confusion matrix counts the 4 outcomes:
//              predicted 1          predicted 0
// actual 1     TP (true positive)   FN (false negative)
// actual 0     FP (false positive)  TN (true negative)
int[] actual = {1, 0, 1, 0};
int[] predicted = {1, 1, 0, 0};
for (int i = 0; i < actual.length; i++) {
    if (actual[i] == 1 && predicted[i] == 1) {
        drone.watch("outcome", "TP");
    } else if (actual[i] == 0 && predicted[i] == 1) {
        drone.watch("outcome", "FP");
    } else if (actual[i] == 1 && predicted[i] == 0) {
        drone.watch("outcome", "FN");
    } else {
        drone.watch("outcome", "TN");
    }
    drone.moveEast();
}
