public class Strategy {
    // Output encoding: change special characters so a page shows them as text.
    // This is called escaping. < becomes &lt; and & becomes &amp;.
    // The safe order is & first, then <.
    // This code does it the other way round, so it has a bug.
    // replace(old, new) returns a new text with every old part swapped for new.
    public String shield(String text) {
        String out = text.replace("<", "&lt;");
        out = out.replace("&", "&amp;");
        return out;
    }
}
