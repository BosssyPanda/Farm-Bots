# Improving Scores

A field's scores improved if no score is lower than the one before it. Two equal scores in a row still count as improved. Write two methods. The farm calls them with a different list of scores each time, from 1 score up to 12.

- improved(scores) returns true when the scores improved, and false when some score is lower than the one before it.
- finalAverage(scores) returns a whole-number average. If the scores improved, it averages only the back half: the scores from index scores.length / 2 to the end. If not, it averages every score.

For the scores [20, 50, 50, 53, 80], improved returns true, and finalAverage returns (50 + 53 + 80) / 3 = 61.

Lesson: [Arrays](lesson:B2.2.2)
