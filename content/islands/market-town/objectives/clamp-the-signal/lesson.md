# Clamp the Signal

A sound signal comes in an int[] array, and some of its values are too loud. Write clamp(signal), which changes the array it is given: a value above 2000 becomes 2000, and a value below -2000 becomes -2000. Values from -2000 to 2000, those two included, stay as they are. clamp returns how many values it changed.

The farm reads the same array after your method ends, so write the new values into signal itself. A signal holds from 1 to 12 values.

Lesson: [Arrays](lesson:B2.2.2)
