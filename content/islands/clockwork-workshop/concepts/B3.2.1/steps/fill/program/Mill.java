public class Mill ________ Machine {
    private int sails; // private: only Mill may use sails.
    public Mill(int power, int sails) {
        ________(power);
        this.sails = sails;
    }
    @Override
    public int output(int hours) {
        return ________.output(hours) * sails;
    }
}
