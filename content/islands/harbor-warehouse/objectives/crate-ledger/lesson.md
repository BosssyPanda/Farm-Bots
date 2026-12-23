# Crate Ledger

The harbor ledger keeps crate numbers in a tree, so a number can be found fast. You write the CrateTree class in CrateTree.java. TreeNode.java is given: each node has a value, a left link and a right link. The driver, Strategy, builds trees with your methods and reads them back. An empty tree is null.

Your CrateTree has 3 public methods. CrateTree.java already holds insert and most of remove. You write the end of contains and the 2-children case of remove:

- TreeNode insert(TreeNode root, int value): smaller values go left, larger go right. A value already in the tree changes nothing. Return the root. The tree never holds a value twice, so remove has at most one node to take out.
- boolean contains(TreeNode root, int value): true when some node holds the value.
- TreeNode remove(TreeNode root, int value): return the root. A leaf is unlinked. A node with one child is replaced by that child. A node with 2 children takes the SMALLEST value of its right subtree, and that value is then removed from the right subtree. A value not in the tree changes nothing.

The driver has 2 methods. shape inserts every value in inserts, then removes every value in removes, and returns the tree in pre-order: the node, then its left subtree, then its right subtree. Inserting 5, 2, 8 gives 5, 2, 8. lookups inserts the values and returns 1 or 0 for each query, 1 when the tree contains it.

The code you start with makes contains find nothing and leaves a node with 2 children in the tree. Write the 2 missing parts.

## Lesson: Binary search trees (B4.1.4)

### Why here

The harbor ledger holds thousands of crate numbers. Scanning them all each time is slow. A balanced tree lets the clerk skip about half of what is left at every step.

### Explain

A **binary tree** has nodes with at most 2 children, a left one and a right one. A **binary search tree (BST)** adds one rule for every node: all values in its left subtree are smaller, and all values in its right subtree are larger.

```text
      50
     /  \
   30    70
  /  \
 20   40
```

**Search** and **insert** follow one path down from the root. Smaller than the node: go left. Larger: go right. The cost is the tree's **height**, the number of levels on the path.

**Delete** has 3 cases:

- A leaf, which has no children: unlink it.
- A node with one child: replace the node by its child.
- A node with 2 children: copy in the smallest value of its right subtree, then delete that value from the right subtree.

A **traversal** visits every node:

- **In-order**: left subtree, node, right subtree. It gives the values sorted.
- **Pre-order**: node, left subtree, right subtree.
- **Post-order**: left subtree, right subtree, node.

A tree that leans to one side, for example from values inserted in rising order, has a height equal to its size. It is as slow as a list.

### Worked example

```java
// File: TreeNode.java
public class TreeNode {
    public int value;
    public TreeNode left;
    public TreeNode right;
    public TreeNode(int value) {
        this.value = value;
    }
}
// File: Example.java
public class Example {
    static void show(TreeNode node) {
        if (node != null) {
            show(node.left);
            System.out.println(node.value);
            show(node.right);
        }
    }
    public static void main(String[] args) {
        TreeNode root = new TreeNode(5);
        root.left = new TreeNode(2);
        root.right = new TreeNode(8);
        root.left.left = new TreeNode(1);
        show(root);
    }
}
```

Output:

```text
1
2
5
8
```

### Walk through it

| Call | Does | Prints |
|---|---|---|
| show(5) | goes left first | |
| show(2) | goes left first | |
| show(1) | its left is null, so nothing; prints 1; its right is null | 1 |
| back in 2 | prints 2; right is null | 2 |
| back in 5 | prints 5; goes right | 5 |
| show(8) | left is null; prints 8; right is null | 8 |

Every smaller value sits to the left, so visiting left first, then the node, then right, gives 1, 2, 5, 8 in order.

### Watch out

- Always check for null before you read node.value. A null node has no value.
- Deleting a node with 2 children means you delete a second time, inside the right subtree. Do not forget that step.
- insert and remove can change the root. Return the root and store what comes back.
