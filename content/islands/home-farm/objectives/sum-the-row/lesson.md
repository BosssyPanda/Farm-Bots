# Sum the Row

Every tile of row 0 has a moisture reading from 0 to 9, and drone.scan().moisture() reads the tile under Bossy. Walk along row 0 from (0, 0) and add up all of its readings.

When Bossy reaches the last tile of the row, plant on it: wheat if the readings add up to 30 or more, or carrot if they add up to less. Plant nothing else. Rows are 3 to 12 tiles long.

Lesson: [Loops](lesson:B2.3.3)
