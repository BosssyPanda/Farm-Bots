public class Strategy {
    public String swap(String text) {
        String out = text.replace("corn", "oats");
        out = out.replace("oats", "corn");
        return out;
    }
}
