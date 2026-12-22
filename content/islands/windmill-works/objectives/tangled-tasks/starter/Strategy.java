public class Strategy {
    // Tasks share resources, such as a printer or a file. wants[i] is the resource that task i needs.
    // Return how many tasks need that resource. Wants {0, 1, 0, 2} and resource 0 give 2.
    public int contenders(int[] wants, int resource) {
        return 0;
    }

    // waitsFor[i] is the task that task i waits for, or -1 when it waits for none.
    // A task is in a deadlock when following the waits leads back to the task itself.
    // Waits {1, 0, -1} give true for task 0 and false for task 2.
    public boolean inDeadlock(int[] waitsFor, int task) {
        return false;
    }

    // Return how many tasks are in a deadlock. Waits {1, 2, 1, 0} give 2: tasks 1 and 2 wait for each other.
    public int deadlockedCount(int[] waitsFor) {
        return 0;
    }
}
