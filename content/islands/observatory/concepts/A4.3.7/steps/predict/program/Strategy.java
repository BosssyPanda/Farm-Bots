// Crossover mixes 2 parents into a child.
// The child takes mum's genes before index cut, then dad's genes from index cut on.
int[] mum = {1, 1, 1, 1, 0, 0};
int[] dad = {0, 0, 0, 1, 1, 1};
int cut = 2;
int[] child = new int[mum.length];
for (int i = 0; i < child.length; i++) {
    if (i < cut) {
        child[i] = mum[i];
    } else {
        child[i] = dad[i];
    }
}
int ones = 0;
for (int i = 0; i < child.length; i++) {
    ones = ones + child[i];
}
drone.watch("ones", ones);
