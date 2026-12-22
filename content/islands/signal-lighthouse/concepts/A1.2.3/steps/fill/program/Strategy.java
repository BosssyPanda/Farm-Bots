public class Strategy {
    public boolean lampOn(boolean dark, boolean ship, boolean fog) {
        return (dark ________ ship) ________ ________;
    }

    // column() asks lampOn about all 8 rows and writes the answers as 1 and 0.
    public String column() {
        boolean[] dark = {false, false, false, false, true, true, true, true};
        boolean[] ship = {false, false, true, true, false, false, true, true};
        boolean[] fog = {false, true, false, true, false, true, false, true};
        String column = "";
        for (int row = 0; row < 8; row++) {
            if (lampOn(dark[row], ship[row], fog[row])) {
                column = column + "1";
            } else {
                column = column + "0";
            }
        }
        return column;
    }
}
