import { describe, expect, it } from "vitest";
import activityFixture from "../../../../tests/fixtures/api/activity.json";
import type { ActivityDto } from "../../../lib/api/types.ts";
import {
    calendarBounds,
    hoursToDays,
    monthLabel,
    summarizeRegistros,
    toCalendarDays,
    toMonthlyBars,
} from "./activity-data.ts";

const activity = activityFixture as ActivityDto;

describe("toMonthlyBars", () => {
    it("covers every month between the first and last bucket and fills gaps with zero", () => {
        const bars = toMonthlyBars(activity.months);
        const first = activity.months[0].start.slice(0, 7);
        const last = activity.months[activity.months.length - 1].start.slice(0, 7);

        expect(bars[0].id).toBe(first);
        expect(bars[bars.length - 1].id).toBe(last);
        expect(bars.reduce((total, bar) => total + bar.value, 0)).toBe(
            activity.months.reduce((total, month) => total + month.count, 0),
        );
        for (const month of activity.months) {
            expect(bars.find(bar => bar.id === month.start.slice(0, 7))?.value).toBe(month.count);
        }
        expect(bars.filter(bar => bar.value === 0)).toHaveLength(bars.length - activity.months.length);
    });

    it("keeps the Madrid month of buckets that start with a summer offset and crosses years", () => {
        const bars = toMonthlyBars([
            { start: "2025-11-01T00:00:00+01:00", count: 2 },
            { start: "2026-02-01T00:00:00+01:00", count: 1 },
            { start: "2026-04-01T00:00:00+02:00", count: 4 },
        ]);

        expect(bars.map(bar => [bar.id, bar.value])).toEqual([
            ["2025-11", 2],
            ["2025-12", 0],
            ["2026-01", 0],
            ["2026-02", 1],
            ["2026-03", 0],
            ["2026-04", 4],
        ]);
        expect(bars[0].label).toBe("Nov 25");
    });

    it("returns no bars without buckets", () => {
        expect(toMonthlyBars([])).toEqual([]);
    });
});

describe("toCalendarDays", () => {
    it("maps each day bucket to its local date key and count", () => {
        const days = toCalendarDays(activity.days);

        expect(days).toHaveLength(activity.days.length);
        expect(days[0]).toEqual({ date: activity.days[0].start.slice(0, 10), value: activity.days[0].count });
        expect(days.every(day => /^\d{4}-\d{2}-\d{2}$/.test(day.date))).toBe(true);
    });
});

describe("calendarBounds", () => {
    it("uses the filter range and leaves the full history open", () => {
        expect(calendarBounds("30d", "2026-12-01")).toEqual({ fromDate: "2026-11-02", toDate: "2026-12-01" });
        expect(calendarBounds("ytd", "2026-12-01")).toEqual({ fromDate: "2026-01-01", toDate: "2026-12-01" });
        expect(calendarBounds("all", "2026-12-01")).toEqual({ fromDate: undefined, toDate: undefined });
    });
});

describe("summarizeRegistros", () => {
    it("counts registros, active days and active months", () => {
        const summary = summarizeRegistros(activity);

        expect(summary.registroCount).toBe(activity.days.reduce((total, day) => total + day.count, 0));
        expect(summary.activeDays).toBe(activity.days.length);
        expect(summary.activeMonths).toBe(activity.months.length);
    });
});

describe("month and hour helpers", () => {
    it("labels months in Spanish and converts hours to days", () => {
        expect(monthLabel("2026-05")).toBe("May 26");
        expect(hoursToDays(activity.longestGap?.hours ?? 0)).toBeCloseTo(1080.55 / 24);
    });
});
