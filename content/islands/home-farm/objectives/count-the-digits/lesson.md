# Count the Digits

The sensor on Bossy's tile, (0, 0), shows a number, and drone.scan().moisture() reads it. The number is a whole number from 1 up to 2147483647, so it has 1 to 10 digits.

Plant one wheat for each digit of the number, in row 0 from (0, 0) east, and nothing else. The number 80435 has 5 digits, so it needs wheat on (0, 0) to (4, 0). You can't see how many digits a number has before you start: take digits off its end until none are left.

Lesson: [Loops](lesson:B2.3.3)
