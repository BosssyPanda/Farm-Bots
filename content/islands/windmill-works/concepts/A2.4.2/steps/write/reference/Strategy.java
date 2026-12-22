public class Strategy {
    public boolean injection(String input) {
        //<edit>
        return input.indexOf("'") >= 0 || input.indexOf(";") >= 0 || input.indexOf("--") >= 0;
        //</edit>
    }
}
