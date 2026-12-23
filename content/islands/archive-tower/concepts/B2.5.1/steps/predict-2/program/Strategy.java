import java.io.FileWriter;
import java.io.IOException;

public class Strategy {
    public void closeDay(int sold, int left) {
        try {
            FileWriter out = new FileWriter("ledger.txt");
            out.write("Sold: " + sold + "\n");
            out.write("Left: " + left + "\n");
            out.close();
        } catch (IOException e) {
            System.out.println("The ledger could not be written.");
        }
    }
}
