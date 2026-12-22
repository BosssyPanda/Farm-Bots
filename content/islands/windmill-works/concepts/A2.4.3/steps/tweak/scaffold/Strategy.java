public class Strategy {
    // StringBuilder builds a new text 1 piece at a time.
    // append adds a piece to the end. toString gives the finished text.
    // A backslash lets a char hold a quote: '\'' is the single quote.
    public String escape(String text) {
        StringBuilder out = new StringBuilder();
        for (int i = 0; i < text.length(); i++) {
            char c = text.charAt(i);
            if (c == '<') {
                out.append("&lt;");
            } else if (c == '>') {
                out.append("&gt;");
            } else if (c == '\'') {
                out.append("&#39;");
            } else {
                out.append(/*<edit>*/text/*</edit>*/);
            }
        }
        return out.toString();
    }
}
