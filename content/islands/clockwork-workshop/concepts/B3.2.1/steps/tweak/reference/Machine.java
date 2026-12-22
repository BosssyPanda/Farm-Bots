// Access modifier: a word that says who may use a field or method.
// private: this class only. (no word): default, the same package (folder). protected: the same package and every subclass. public: every class.
public class Machine {
    /*<edit>*/protected/*</edit>*/ int power;
    public Machine(int power) {
        this.power = power;
    }
    public int output(int hours) {
        return power * hours;
    }
}
