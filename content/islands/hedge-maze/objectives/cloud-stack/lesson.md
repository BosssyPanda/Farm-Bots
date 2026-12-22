# Cloud Stack

Bossy's farm no longer owns its machines. It rents them from a cloud provider. A cloud stack has 4 layers, counted from the bottom: layer 0 is the hardware, layer 1 the operating system, layer 2 the runtime and layer 3 the application. A service type decides which layers the provider manages and which the customer manages. The farm numbers the service types. 1 is infrastructure as a service (IaaS). 2 is platform as a service (PaaS). 3 is software as a service (SaaS). The farm calls 3 methods with these numbers.

- customerLayers: how many of the 4 layers the customer manages for that service.
- providerLayers: how many of the 4 layers the provider manages.
- chooseService: the service that leaves the provider the most work while the customer still manages every layer from lowestNeeded up. lowestNeeded is a layer from 1 to 4, and 4 means the customer needs to manage no layer.

Example: IaaS leaves layers 1, 2 and 3 to the customer, PaaS leaves layer 3 and SaaS leaves none. So customerLayers(1) is 3 and providerLayers(1) is 1. For lowestNeeded 3 the customer must manage layer 3 only, so chooseService returns 2, PaaS. For lowestNeeded 2 it returns 1, because only IaaS gives layer 2.

The code you start with returns 0 from every method.

## Lesson: Cloud Services (A1.1.9)

### Why here

The farm rents its computing, and every layer it manages costs time. Bossy needs a clear count of who manages what, because more control means more work. A count can be checked, and a feeling cannot.

### Explain

**Cloud computing** means using computers, storage and software that a provider runs elsewhere, and reaching them over the internet. The customer pays for what is used and does not buy machines.

A cloud stack has layers. This game uses 4: hardware, operating system, runtime (the software that runs programs) and application. A **service type** says which layers belong to the provider and which to the customer.

- **Infrastructure as a service (IaaS)**: the provider supplies virtual machines on its hardware. The customer installs and manages the operating system, the runtime and the application. Control and flexibility are the highest, and so is the work. It suits a team that needs its own operating system or special software.
- **Platform as a service (PaaS)**: the provider also manages the operating system and the runtime. The customer manages only the application. Developers deploy code and never patch a server. Flexibility is lower, because the customer cannot change the platform.
- **Software as a service (SaaS)**: the provider manages every layer. The customer uses the finished application, such as email, and can change only the settings the provider offers. Control is the lowest, and so is the work.

Control and flexibility decide **resource management**. The provider adds capacity, patches software and keeps backups for each layer it manages. The customer must do the same for the layers that stay with the customer. They also decide **resource availability**. If a layer fails and the provider manages it, only the provider can fix it. The customer waits.

Real scenarios: a school that needs email chooses SaaS. A studio that runs its own web code chooses PaaS. A lab that needs a special operating system chooses IaaS.

### Worked example

```java
public class Example {
    public static void main(String[] args) {
        int[] firstOwn = {1, 3, 4};
        String[] name = {"IaaS", "PaaS", "SaaS"};
        for (int service = 1; service <= 3; service++) {
            int customer = 4 - firstOwn[service - 1];
            int provider = firstOwn[service - 1];
            System.out.println(name[service - 1] + ": customer " + customer + ", provider " + provider);
        }
    }
}
```

Output:

```text
IaaS: customer 3, provider 1
PaaS: customer 1, provider 3
SaaS: customer 0, provider 4
```

### Walk through it

| Service | Customer manages | Provider manages | Control |
|---|---|---|---|
| IaaS | 3 layers: operating system, runtime, application | 1 layer: hardware | Highest |
| PaaS | 1 layer: application | 3 layers | Middle |
| SaaS | 0 layers | All 4 layers | Lowest |

Service numbers start at 1 and lists start at 0, so the code reads entry service - 1. firstOwn holds the lowest layer that the customer manages: 1, 3 and 4. The customer manages every layer from there up to layer 3, so the count is 4 minus firstOwn. The provider manages the layers below, so its count is firstOwn.

### Watch out

- Layers count from the bottom, and the hardware is layer 0. A firstOwn of 1 means the customer manages layers 1, 2 and 3.
- More control is not better. It is more work. Pick the service that gives control only where it is needed.
- The customer and the provider layers always add up to 4. If they do not, a layer was counted twice or not at all.
- The provider runs the machines, but the farm still decides who may use its data and its application.
