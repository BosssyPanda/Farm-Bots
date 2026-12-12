# Recursive Power

power(base, exp) multiplies base by itself exp times: power(2, 6) is 2 * 2 * 2 * 2 * 2 * 2 = 64. power(base, 0) is 1 for any base. Your method power gets base, which can be negative, and exp, which is 0 or more. The answer always fits in an int.

Write it as a method that calls itself: power(base, exp) is base * power(base, exp - 1).

Lesson: [Recursion](lesson:B2.4.5)
