public class Strategy {
    // Precision and recall can disagree. A model that flags every plot has a high recall
    // but a low precision. F1 balances both in 1 number: it is high only when both are high.
    // Tuning means trying several settings of a hyperparameter, a setting chosen before
    // training such as k. Keep the one with the best F1 on validation data: data held
    // back from training, and kept apart from the final test data.
    // Overfitting means a model scores well on its training data but badly on new data.
    public double f1(int tp, int fp, int fn) {
        double precision = (________) tp / (tp + fp);
        double recall = (double) tp / (tp + fn);
        return ________ * precision * recall / (precision + ________);
    }
}
