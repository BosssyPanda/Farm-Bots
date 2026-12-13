# Threshold Flag

Three flags stand in the top row: the water flag on (0, 0), the range flag on (1, 0) and the cool flag on (2, 0). Raise a flag by planting wheat on its tile. Leave the tile empty to keep the flag down.

farm.moisture() holds the day's readings: [0] is the moisture and [1] is the temperature.

- Water flag: up when the moisture is below 30 or the temperature is above 35.
- Range flag: up when the moisture is from 30 to 60.
- Cool flag: up when the temperature is not above 35.

Lesson: [Selection](lesson:B2.3.2)
