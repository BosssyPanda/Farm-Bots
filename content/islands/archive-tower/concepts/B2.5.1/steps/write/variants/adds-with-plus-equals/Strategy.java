import java.io.File;
import java.io.FileWriter;
import java.io.IOException;

public class Strategy {
    public void saveTotal(int total) {
        try {
            //<edit>
            FileWriter out = new FileWriter(new File("log.txt"), true);
            out.write("Total: " + total + "\n");
            out.close();
            //</edit>
        } catch (IOException e) {
            System.out.println("The log could not be written.");
        }
    }
}
