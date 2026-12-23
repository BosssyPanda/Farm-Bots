/** The player's own clock for the daily goal and the streak (a day starts at 04:00 local time): epoch ms and the device's UTC offset in minutes, east positive. */
export const wallNow = (): number => Date.now();
export const wallOffset = (): number => -new Date().getTimezoneOffset();
