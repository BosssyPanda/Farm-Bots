// Chart:  Process: n = 1, sum = 0
//         Decision: n < limit ?
//           Yes: Decision: n is even ?
//                  Yes: Process: sum = sum + n
//                Process: n = n + 1, then back to the first Decision
//           No:  Output sum
public class Strategy {
    public int total(int limit) {
        int n = 1;
        int sum = 0;
        while (n < limit) {
            if (n % 2 == 0) {
                sum = sum + n;
            }
            n = n + 1;
        }
        return sum;
    }
}
