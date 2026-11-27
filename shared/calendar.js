const hotelCalendar = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Qyzylorda",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export function hotelToday(now = new Date()) {
  return hotelCalendar.format(now);
}

export function addDays(date, days) {
  return new Date(Date.parse(date) + days * 86400000).toISOString().slice(0, 10);
}

export function countNights(arrival, departure) {
  return (Date.parse(departure) - Date.parse(arrival)) / 86400000;
}
