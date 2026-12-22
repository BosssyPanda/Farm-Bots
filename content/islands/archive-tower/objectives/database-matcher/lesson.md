# Match the Database

The tower keeps records for many jobs. Each job needs the database type that suits it best. The farm names a job with 1 word.

- shop: an online shop. Each product has its own details, such as size, colour or weight.
- feed: a social media feed. Posts arrive in huge numbers and each post looks different.
- map: a map of the farm. People ask which places lie near a point.
- live: a live board of today's sales. Answers must come back in a blink.
- hosted: a service that a provider runs on its own servers for the farm.
- rented: software that the farm rents and opens in a web browser.

The 4 database types are "NoSQL", "cloud", "spatial" and "in-memory". The farm calls 2 methods.

- modelFor: returns the name of the type that suits 1 job, spelled as above.
- countModel: returns how many jobs in a list suit the type model.

Example: jobs {"map", "shop", "feed"} and model "NoSQL". 2 jobs suit NoSQL, so countModel returns 2. Every job in every test is 1 of the 6 words above.

The code you start with returns an empty String from modelFor and 0 from countModel.

## Lesson: Types of Databases (A3.4.1)

### Why here

The tower stores records for many jobs, and no single database suits all of them. Choosing a type is a decision about the shape of the data, its speed, its place and its cost. Bossy must match each job to the type that fits it.

### Explain

The IB asks you to **outline** the types. To outline is to give the main points without full detail. Each type below is a way of storing data, called a **database model**.

- **NoSQL** databases do not force data into fixed tables of rows and columns. Each record can hold its own fields, so products or posts that look different still fit. They also spread across many servers with ease. Real uses: **e-commerce platforms**, where each product has its own details. Also **social media platforms**, where posts arrive in huge numbers.
- **Cloud** databases run on a provider's servers and are reached over the internet. The provider can look after backups, updates and growth. This is a **managed service**. The customer pays for what is used and can add space fast. Real uses: managed services and **SaaS** (software as a service). SaaS is software that customers rent and open in a browser.
- **Spatial** databases store places: points, lines and areas with coordinates. They answer questions about places, such as how many stalls lie within 2 tiles of the farm. Real use: a **geographic information system (GIS)**, which draws and analyses maps.
- **In-memory** databases keep all data in the computer's main memory, not on a disk. Memory is much faster to read, so answers come back in a blink. Memory costs more, and a power cut can wipe it, so copies must be saved elsewhere. Real use: **real-time analytics**, where a live board must update at once.

### Worked example

The method modelFor matches a job to a type. The loop in main asks it about 5 jobs and counts the NoSQL ones.

```java
public class Example {
    static String modelFor(String job) {
        if (job.equals("map")) {
            return "spatial";
        }
        if (job.equals("live")) {
            return "in-memory";
        }
        if (job.equals("hosted") || job.equals("rented")) {
            return "cloud";
        }
        return "NoSQL";
    }

    public static void main(String[] args) {
        String[] jobs = {"map", "shop", "feed", "live", "hosted"};
        int nosql = 0;
        for (int i = 0; i < jobs.length; i++) {
            String model = modelFor(jobs[i]);
            System.out.println(jobs[i] + ": " + model);
            if (model.equals("NoSQL")) {
                nosql++;
            }
        }
        System.out.println("NoSQL jobs: " + nosql);
    }
}
```

Output:

```text
map: spatial
shop: NoSQL
feed: NoSQL
live: in-memory
hosted: cloud
NoSQL jobs: 2
```

### Walk through it

| Job | Real use | Type |
|---|---|---|
| map | GIS | spatial |
| shop, feed | e-commerce, social media | NoSQL |
| live | real-time analytics | in-memory |
| hosted, rented | managed service, SaaS | cloud |

Each job is matched on its own. The 2 jobs shop and feed share 1 type, because both hold records with changing fields. The count at the end is 2.

### Watch out

- Compare Strings with equals. The sign == asks if 2 names are the same object, not if they spell the same.
- NoSQL does not mean better. It trades fixed tables for flexibility, and a job with strict tables may still suit an SQL database.
- An in-memory database must save its data elsewhere, or a power cut loses it.
- A cloud database depends on a network and on the provider, so cost, speed and trust matter.
- One system often uses more than 1 type, each for the job it suits.
