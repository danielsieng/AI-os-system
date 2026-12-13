// day.js
// My day runs from about 5 PM to 10 AM, so "today" can't start at midnight.
// Instead, a new day starts at RESET_HOUR (4 PM). Anything done before 4 PM
// still counts for the day that started the evening before.

const Day = {
  RESET_HOUR: 16, // 16 = 4 PM. Change this one number to move the reset time.

  // Returns a label like "2026-12-13" for the "day" a moment belongs to.
  key(date = new Date()) {
    // Trick: step back RESET_HOUR hours, then read the calendar date.
    // 3 AM on the 14th -> 11 AM on the 13th -> counts as the 13th.
    const shifted = new Date(date.getTime() - this.RESET_HOUR * 3600 * 1000);
    const y = shifted.getFullYear();
    const m = String(shifted.getMonth() + 1).padStart(2, "0");
    const d = String(shifted.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  },

  // The day before a given day key.
  previous(key) {
    const [y, m, d] = key.split("-").map(Number);
    const date = new Date(y, m - 1, d - 1, 12); // noon avoids daylight-saving surprises
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  },

  // Exact time of the next reset.
  nextReset(now = new Date()) {
    const next = new Date(now);
    next.setHours(this.RESET_HOUR, 0, 0, 0);
    if (next <= now) next.setDate(next.getDate() + 1);
    return next;
  },

  // "5h 20m" until the next reset.
  timeLeft(now = new Date()) {
    const mins = Math.max(0, Math.round((this.nextReset(now) - now) / 60000));
    const h = Math.floor(mins / 60);
    return h > 0 ? `${h}h ${mins % 60}m` : `${mins}m`;
  },

  // A greeting that fits a night-shift schedule.
  greeting(now = new Date()) {
    const h = now.getHours();
    if (h >= 16 && h < 21) return "Good evening";
    if (h >= 21 || h < 4) return "Night shift";
    if (h >= 4 && h < 10) return "Almost there";
    return "Rest up";
  },

  // A readable label for the current day, e.g. "Sat, Dec 13".
  label(key = this.key()) {
    const [y, m, d] = key.split("-").map(Number);
    return new Date(y, m - 1, d, 12).toLocaleDateString(undefined, {
      weekday: "short", month: "short", day: "numeric",
    });
  },
};
