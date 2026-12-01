import { describe, expect, it, vi } from "vitest";
import { Spring } from "./spring.ts";

describe("Spring", () => {
    it("converges critically damped without overshoot", () => {
        const samples: number[] = [];
        const spring = new Spring(0, value => samples.push(value), { damping: 1, frequency: 26 });
        spring.target = 100;

        let settled = false;
        for (let i = 0; i < 60 && !settled; i++) {
            settled = spring.step(1 / 60);
        }

        expect(settled).toBe(true);
        expect(spring.value).toBe(100);
        expect(spring.velocity).toBe(0);
        expect(Math.max(...samples)).toBeLessThanOrEqual(100);
    });

    it("preserves current position and velocity when retargeted mid-flight", () => {
        const values: number[] = [];
        const spring = new Spring(0, value => values.push(value), { damping: 1, frequency: 24 });
        spring.target = 200;

        for (let i = 0; i < 6; i++) {
            spring.step(1 / 60);
        }

        const midPosition = spring.value;
        const midVelocity = spring.velocity;
        expect(midPosition).toBeGreaterThan(0);
        expect(midVelocity).toBeGreaterThan(0);

        spring.target = 0;
        spring.step(1 / 60);

        expect(spring.value).toBeGreaterThan(midPosition - 25);
        expect(spring.velocity).toBeLessThan(midVelocity);
    });

    it("settles immediately on finish and invokes onRest", () => {
        const onUpdate = vi.fn();
        const onRest = vi.fn();
        const spring = new Spring(10, onUpdate, { onRest });
        spring.target = 80;
        spring.finish();

        expect(spring.value).toBe(80);
        expect(spring.velocity).toBe(0);
        expect(onUpdate).toHaveBeenLastCalledWith(80);
        expect(onRest).toHaveBeenCalledTimes(1);
    });
});
