public class Strategy {
    // A backslash lets a char hold a quote: '\'' is the single quote.
    public String escape(String text) {
        StringBuilder out = new StringBuilder();
        for (int i = 0; i < text.length(); i++) {
            char c = text.charAt(i);
            if (c == '&') {
                out.append("&amp;");
            } else if (c == '<') {
                out.________("&lt;");
            } else if (c == '>') {
                out.append("&gt;");
            } else if (c == '"') {
                out.append("&quot;");
            } else if (c == ________) {
                out.append("&#39;");
            } else {
                out.append(c);
            }
        }
        return out.________();
    }
}
