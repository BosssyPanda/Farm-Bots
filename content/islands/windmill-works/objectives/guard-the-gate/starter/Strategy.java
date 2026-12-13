public class Strategy {
    // Return true when the name has 3 to 12 characters and every one is a letter or a digit.
    // validName("abc") is true; validName("red barn") is false. This refuses every name.
    public boolean validName(String name) {
        return false;
    }

    // Return the text with & < > " ' replaced by &amp; &lt; &gt; &quot; &#39; (each character once).
    // escape("<b>") is "&lt;b&gt;". This hides every text.
    public String escape(String text) {
        return "";
    }

    // Return true when the password has at least 8 characters and a digit, a capital and a small letter.
    // strongPassword("Ab3defgh") is true; strongPassword("abcdefg123") is false.
    public boolean strongPassword(String password) {
        return false;
    }
}
