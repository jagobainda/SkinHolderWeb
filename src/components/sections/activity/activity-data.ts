import type { BarDatum, CalendarDayDatum } from "../../charts/index.ts";
import type { ActivityBucketDto, ActivityDto } from "../../../lib/api/types.ts";
import { copy } from "../../../lib/copy/index.ts";
import { rangeToDates, type Range } from "../../../lib/filters.ts";

function monthKey(start: string): string {
    return start.slice(0, 7);
}

function nextMonthKey(key: string): string {
    const [year, month] = key.split("-").map(Number);
    return month === 12 ? `${year + 1}-01` : `${year}-${String(month + 1).padStart(2, "0")}`;
}

export function monthLabel(key: string): string {
    const [year, month] = key.split("-").map(Number);
    return `${copy.charts.monthsShort[month - 1]} ${String(year).slice(2)}`;
}

export function toMonthlyBars(buckets: readonly ActivityBucketDto[]): BarDatum[] {
    if (buckets.length === 0) return [];

    const counts = new Map(buckets.map(bucket => [monthKey(bucket.start), bucket.count]));
    const last = monthKey(buckets[buckets.length - 1].start);
    const bars: BarDatum[] = [];
    for (let key = monthKey(buckets[0].start); key <= last; key = nextMonthKey(key)) {
        bars.push({ id: key, label: monthLabel(key), value: counts.get(key) ?? 0 });
    }
    return bars;
}

export function toCalendarDays(days: readonly ActivityBucketDto[]): CalendarDayDatum[] {
    return days.map(day => ({ date: day.start.slice(0, 10), value: day.count }));
}

export function calendarBounds(range: Range, today?: string): { fromDate?: string; toDate?: string } {
    const { from, to } = rangeToDates(range, today);
    return { fromDate: from, toDate: to };
}

export function summarizeRegistros(activity: ActivityDto) {
    return {
        registroCount: activity.months.reduce((total, month) => total + month.count, 0),
        activeDays: activity.days.length,
        activeMonths: activity.months.length,
    };
}

export function hoursToDays(hours: number): number {
    return hours / 24;
}
