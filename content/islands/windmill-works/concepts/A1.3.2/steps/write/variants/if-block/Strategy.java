public class Strategy {
    // canOpen is security. A user may open a file when the user's level is at least the file's.
    public boolean canOpen(int userLevel, int fileLevel) {
        boolean ok = false;
        //<edit>
        if (userLevel >= fileLevel) {
            ok = true;
        }
        //</edit>
        return ok;
    }
}
