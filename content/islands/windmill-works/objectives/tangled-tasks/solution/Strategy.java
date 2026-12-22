public class Strategy {
    // Tasks share resources, such as a printer or a file. wants[i] is the resource that task i needs.
    // Return how many tasks need that resource. Wants {0, 1, 0, 2} and resource 0 give 2.
    public int contenders(int[] wants, int resource) {
        int count = 0;
        for (int i = 0; i < wants.length; i++) {
            if (wants[i] == resource) {
                count++;
            }
        }
        return count;
    }

    // waitsFor[i] is the task that task i waits for, or -1 when it waits for none.
    // A task is in a deadlock when following the waits leads back to the task itself.
    // Waits {1, 0, -1} give true for task 0 and false for task 2.
    public boolean inDeadlock(int[] waitsFor, int task) {
        int current = task;
        for (int step = 0; step < waitsFor.length; step++) {
            current = waitsFor[current];
            if (current == -1) {
                return false;
            }
            if (current == task) {
                return true;
            }
        }
        return false;
    }

    // Return how many tasks are in a deadlock. Waits {1, 2, 1, 0} give 2: tasks 1 and 2 wait for each other.
    public int deadlockedCount(int[] waitsFor) {
        int count = 0;
        for (int task = 0; task < waitsFor.length; task++) {
            if (inDeadlock(waitsFor, task)) {
                count++;
            }
        }
        return count;
    }
}
