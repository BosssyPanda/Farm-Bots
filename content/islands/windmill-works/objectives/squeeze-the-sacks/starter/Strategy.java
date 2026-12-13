public class Strategy {
    // Run-length encoding: each run of the same letter becomes the run's length, then the letter.
    // compress("WWWWCCP") is "4W2C1P". An empty row gives "". The starter returns "" every time.
    public String compress(String row) {
        return "";
    }

    // The reverse: expand("4W2C1P") is "WWWWCCP". A length can have two digits: expand("12W") is twelve W.
    public String expand(String packed) {
        return "";
    }
}
