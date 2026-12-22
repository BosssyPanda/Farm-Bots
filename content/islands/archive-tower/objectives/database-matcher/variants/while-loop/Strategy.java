public class Strategy {
    // The jobs are grouped by the place they hold: places, speed, a provider or flexible records.
    public String modelFor(String job) {
        String model = "NoSQL";
        if (job.equals("map")) {
            model = "spatial";
        } else if (job.equals("live")) {
            model = "in-memory";
        } else if (job.equals("hosted") || job.equals("rented")) {
            model = "cloud";
        }
        return model;
    }

    public int countModel(String[] jobs, String model) {
        int total = 0;
        int i = 0;
        while (i < jobs.length) {
            if (model.equals(modelFor(jobs[i]))) {
                total = total + 1;
            }
            i++;
        }
        return total;
    }
}
