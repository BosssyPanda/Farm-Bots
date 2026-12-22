public class Strategy {
    // pollWins is true when polling does less work than interrupts.
    // checks is how many polls the CPU makes. Each interrupt costs cost units.
    public boolean pollWins(int checks, int events, int cost) {
        int interruptWork = events * cost;
        boolean wins = false;
        //<edit>
        if (checks < interruptWork) {
            wins = true;
        }
        //</edit>
        return wins;
    }
}
