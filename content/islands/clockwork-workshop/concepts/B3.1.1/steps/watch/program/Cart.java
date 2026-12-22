// Object-oriented programming (OOP): a program made of objects that model real things. A class is a plan for 1 kind of thing.
public class Cart {
    // An attribute is a variable that each object keeps.
    // private is an access modifier: a word that says who may use something. Only code inside Cart may use it.
    private int position;
    // A method is a job an object can do. public: any code may call it. void: it returns nothing.
    public void forward(int steps) {
        position = position + steps;
    }
    public int position() {
        return position;
    }
}
