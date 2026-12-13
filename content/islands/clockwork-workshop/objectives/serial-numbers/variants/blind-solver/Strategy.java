// The farm calls this file. You do not change it.
public class Strategy {
    // Builds one robot for each entry of charges, in order, then gives each robot work: jobs[i] jobs for robot i.
    // The answer is {robots built, then each robot's serial and charge, in order}: 1 + 2n numbers for n robots.
    public int[] report(int[] charges, int[] jobs) {
        Robot[] robots = new Robot[charges.length];
        for (int i = 0; i < charges.length; i++) {
            robots[i] = new Robot(charges[i]);
        }
        for (int i = 0; i < robots.length; i++) {
            robots[i].work(Robot.costOf(jobs[i]));
        }
        int[] report = new int[1 + 2 * robots.length];
        report[0] = Robot.built();
        for (int i = 0; i < robots.length; i++) {
            report[1 + 2 * i] = robots[i].serial();
            report[2 + 2 * i] = robots[i].charge();
        }
        return report;
    }
}
