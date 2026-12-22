import java.io.File;
import java.io.FileNotFoundException;
import java.io.FileWriter;
import java.io.IOException;
import java.util.Scanner;

public class Strategy {
    // The file named by fileName holds one harvest on each line: the number of crates it filled.
    // Add the numbers up, add 1 line "Total: " and the total to the end of log.txt, and return the total.
    // If the file is not in the folder, write nothing and return -1.
    public int logHarvest(String fileName) {
        int total = 0;
        try {
            Scanner in = new Scanner(new File(fileName));
            while (in.hasNextInt()) {
                total = total + in.nextInt();
            }
            in.close();
        } catch (FileNotFoundException e) {
            return -1;
        }
        try {
            FileWriter out = new FileWriter("log.txt", true);
            out.write("Total: " + total + "\n");
            out.close();
        } catch (IOException e) {
            return -1;
        }
        return total;
    }
}
