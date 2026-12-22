import java.io.FileWriter;
import java.io.IOException;

public class Strategy {
    public void record(int crates) {
        try {
            FileWriter out = new FileWriter("log.txt", /*<edit>*/false/*</edit>*/);
            out.write("Crates: " + crates + "\n");
            out.close();
        } catch (IOException e) {
            System.out.println("The log could not be written.");
        }
    }
}
