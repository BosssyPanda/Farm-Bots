public class Strategy {
    //  1 Start
    //  2 Input moisture
    //  3 minutes = 0
    //  4 moisture < 60 ?  yes: 5, no: 9
    //  5 moisture < 30 ?  yes: 6, no: 7
    //  6 moisture = moisture + 12, go to 8
    //  7 moisture = moisture + 7, go to 8
    //  8 minutes = minutes + 1, go to 4
    //  9 Output minutes
    // 10 End
    // Return what the sprinkler flowchart outputs for this moisture (0 to 99).
    // minutes(60) is 0, minutes(59) is 1 and minutes(0) is 7.
    public int minutes(int moisture) {
        return 0;
    }
}
