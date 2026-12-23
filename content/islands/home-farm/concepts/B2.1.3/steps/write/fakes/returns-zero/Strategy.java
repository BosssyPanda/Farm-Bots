public class Strategy {
    public int rows(String text) {
        try {
            return Integer.parseInt(text);
        //<edit>
        } catch (NumberFormatException e) {
            return 0;
        }
        //</edit>
    }
}
