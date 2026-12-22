public class Strategy {
    // A program has lines lines, counted from 0. errorLine is the line with an error, or -1 for none.
    // A compiler translates the whole program before it runs anything. An interpreter runs 1 line at a time.
    // Return how many lines run before the program stops. With a compiler, an error means 0 lines run.
    // Lines 6 and errorLine 3 give 0 for a compiler and 3 for an interpreter. With no error both give 6.
    public int linesRun(int lines, int errorLine, boolean compiler) {
        if (errorLine == -1) {
            return lines;
        }
        if (compiler) {
            return 0;
        }
        return errorLine;
    }

    // A compiler translates each line once for 3 units. Then each run costs 1 unit for each line.
    // Return the total units for runs runs. Lines 5 and runs 4 give 35.
    public int compiledTime(int lines, int runs) {
        int translate = 3 * lines;
        int execute = runs * lines;
        return translate + execute;
    }

    // An interpreter translates and runs each line again on every run: 4 units for each line.
    // Return the total units for runs runs. Lines 5 and runs 4 give 80.
    public int interpretedTime(int lines, int runs) {
        return 4 * lines * runs;
    }
}
