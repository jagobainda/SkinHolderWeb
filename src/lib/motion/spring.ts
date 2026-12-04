export interface SpringOptions {
    damping?: number;
    frequency?: number;
    restDelta?: number;
    restVelocity?: number;
    onRest?: () => void;
}

export interface SpringTargetOptions {
    velocity?: number;
}

export class Spring {
    value: number;
    target: number;
    velocity: number;
    damping: number;
    frequency: number;
    private readonly restDelta: number;
    private readonly restVelocity: number;
    private readonly onUpdate: (value: number) => void;
    private readonly onRest: () => void;
    private frame: number;
    private last: number;

    constructor(value: number, onUpdate: (value: number) => void, options: SpringOptions = {}) {
        this.value = value;
        this.target = value;
        this.velocity = 0;
        this.damping = options.damping ?? 1;
        this.frequency = options.frequency ?? 26;
        this.restDelta = options.restDelta ?? 0.08;
        this.restVelocity = options.restVelocity ?? 0.2;
        this.onUpdate = onUpdate;
        this.onRest = options.onRest ?? (() => {});
        this.frame = 0;
        this.last = 0;
    }

    get isActive(): boolean {
        return this.frame !== 0;
    }

    to(target: number, options: SpringTargetOptions = {}): void {
        this.target = target;
        this.velocity = options.velocity ?? this.velocity;
        if (typeof requestAnimationFrame === "undefined") {
            this.finish();
            return;
        }
        if (!this.frame) {
            this.last = performance.now();
            this.frame = requestAnimationFrame(this.tick);
        }
    }

    step(dtSeconds: number): boolean {
        const dt = Math.min(Math.max(dtSeconds, 0), 0.064);
        const w = this.frequency;
        const z = this.damping;
        const y = this.value - this.target;
        const v = this.velocity;

        if (z >= 1) {
            const c = v + w * y;
            const e = Math.exp(-w * dt);
            this.value = this.target + (y + c * dt) * e;
            this.velocity = (v - w * c * dt) * e;
        } else {
            const a = z * w;
            const b = w * Math.sqrt(1 - z * z);
            const c = (v + a * y) / b;
            const e = Math.exp(-a * dt);
            const cos = Math.cos(b * dt);
            const sin = Math.sin(b * dt);
            this.value = this.target + e * (y * cos + c * sin);
            this.velocity = e * ((c * b - a * y) * cos - (y * b + a * c) * sin);
        }

        const settled =
            Math.abs(this.value - this.target) < this.restDelta && Math.abs(this.velocity) < this.restVelocity;
        if (settled) {
            this.value = this.target;
            this.velocity = 0;
        }
        this.onUpdate(this.value);
        return settled;
    }

    private readonly tick = (now: number): void => {
        const dt = (now - this.last) / 1000;
        this.last = now;
        const settled = this.step(dt);
        if (settled) {
            this.frame = 0;
            this.onRest();
        } else {
            this.frame = requestAnimationFrame(this.tick);
        }
    };

    stop(): void {
        if (this.frame && typeof cancelAnimationFrame !== "undefined") {
            cancelAnimationFrame(this.frame);
        }
        this.frame = 0;
    }

    jump(value: number): void {
        this.stop();
        this.value = value;
        this.target = value;
        this.velocity = 0;
        this.onUpdate(value);
    }

    finish(): void {
        this.jump(this.target);
        this.onRest();
    }

    dispose(): void {
        this.stop();
    }
}
