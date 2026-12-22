public class Strategy {
    // indexOf returns 0 for a match at the very start and -1 for no match.
    public boolean injection(String input) {
        return input.indexOf("'") >= 0 || input.indexOf(";") /*<edit>*/!=/*</edit>*/ 0;
    }
}
