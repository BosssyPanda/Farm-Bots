public class Strategy {
    public int vmsThatFit(int hostMemory, int perVm, int reserved) {
        int free = hostMemory - ________;
        int count = 0;
        while (free >= ________) {
            free = free - perVm;
            count++;
        }
        return count;
    }
}
