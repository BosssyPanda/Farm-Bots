public class Strategy {
    public int billed(int[] minutes, int free, int rate) {
        int used = 0;
        for (int i = 0; i < minutes.length; i++) {
            used = used + minutes[i];
        }
        int extra = used - free;
        if (extra < 0) {
            extra = 0;
        }
        return extra * rate;
    }
}
