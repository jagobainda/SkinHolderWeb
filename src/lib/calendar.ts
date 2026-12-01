const madridDate = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Madrid",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
});

export function madridDateKey(date: Date): string {
    return madridDate.format(date);
}

export function todayInMadrid(now = new Date()): string {
    return madridDateKey(now);
}

export function addCalendarYears(iso: string, years: number): string {
    const [year, month, day] = iso.split("-").map(Number);
    const targetYear = year + years;
    const daysInTargetMonth = new Date(Date.UTC(targetYear, month, 0)).getUTCDate();
    return new Date(Date.UTC(targetYear, month - 1, Math.min(day, daysInTargetMonth))).toISOString().slice(0, 10);
}

export function addCalendarDays(iso: string, days: number): string {
    const date = new Date(iso + "T00:00:00Z");
    date.setUTCDate(date.getUTCDate() + days);
    return date.toISOString().slice(0, 10);
}
