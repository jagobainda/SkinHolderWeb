import { useEffect, useId, useRef } from "react";
import { prefersReducedMotion, subscribeReducedMotion } from "../../lib/motion/reduced-motion.ts";
import { Spring } from "../../lib/motion/spring.ts";

export interface SegmentedOption<T extends string = string> {
    readonly value: T;
    readonly label: string;
    readonly disabled?: boolean;
}

export interface SegmentedControlProps<T extends string = string> {
    name?: string;
    label: string;
    hideLabel?: boolean;
    options: readonly SegmentedOption<T>[];
    value: T;
    onChange?: (value: T) => void;
    className?: string;
}

export function SegmentedControl<T extends string = string>({
    name,
    label,
    hideLabel = false,
    options,
    value,
    onChange,
    className = "",
}: SegmentedControlProps<T>) {
    const generatedId = useId();
    const groupName = name ?? `segmented-${generatedId}`;
    const groupRef = useRef<HTMLDivElement>(null);
    const indicatorRef = useRef<HTMLSpanElement>(null);
    const springsRef = useRef<{ x: Spring; y: Spring } | null>(null);
    const posRef = useRef({ x: 0, y: 0 });
    const initializedRef = useRef(false);

    useEffect(() => {
        const group = groupRef.current;
        const indicator = indicatorRef.current;
        if (!group || !indicator) return;

        const applyTransform = () => {
            indicator.style.transform = `translate(${posRef.current.x}px, ${posRef.current.y}px)`;
        };

        const xSpring = new Spring(
            0,
            nextX => {
                posRef.current.x = nextX;
                applyTransform();
            },
            { damping: 1, frequency: 28 },
        );

        const ySpring = new Spring(
            0,
            nextY => {
                posRef.current.y = nextY;
                applyTransform();
            },
            { damping: 1, frequency: 28 },
        );

        springsRef.current = { x: xSpring, y: ySpring };

        const syncPosition = (instant: boolean) => {
            const checked = group.querySelector<HTMLInputElement>("input[type='radio']:checked");
            const activeLabel = checked?.parentElement;
            if (!activeLabel) return;

            indicator.style.width = `${activeLabel.offsetWidth}px`;
            indicator.style.height = `${activeLabel.offsetHeight}px`;
            group.dataset.springReady = "true";

            const targetX = activeLabel.offsetLeft;
            const targetY = activeLabel.offsetTop;

            if (instant || prefersReducedMotion()) {
                xSpring.jump(targetX);
                ySpring.jump(targetY);
            } else {
                xSpring.to(targetX);
                ySpring.to(targetY);
            }
        };

        syncPosition(true);
        initializedRef.current = true;

        const observer = new ResizeObserver(() => syncPosition(!xSpring.isActive && !ySpring.isActive));
        observer.observe(group);

        const unsubscribeMotion = subscribeReducedMotion(reduced => {
            if (reduced) {
                xSpring.finish();
                ySpring.finish();
            }
        });

        return () => {
            initializedRef.current = false;
            delete group.dataset.springReady;
            observer.disconnect();
            unsubscribeMotion();
            xSpring.dispose();
            ySpring.dispose();
            springsRef.current = null;
        };
    }, []);

    useEffect(() => {
        const group = groupRef.current;
        const indicator = indicatorRef.current;
        const springs = springsRef.current;
        if (!group || !indicator || !springs || !initializedRef.current) return;

        const checked = group.querySelector<HTMLInputElement>("input[type='radio']:checked");
        const activeLabel = checked?.parentElement;
        if (!activeLabel) return;

        indicator.style.width = `${activeLabel.offsetWidth}px`;
        indicator.style.height = `${activeLabel.offsetHeight}px`;

        const targetX = activeLabel.offsetLeft;
        const targetY = activeLabel.offsetTop;

        if (prefersReducedMotion()) {
            springs.x.jump(targetX);
            springs.y.jump(targetY);
        } else {
            springs.x.to(targetX);
            springs.y.to(targetY);
        }
    }, [value, options.length]);

    return (
        <fieldset className={`m-0 border-0 p-0 ${className}`.trim()}>
            <legend
                className={
                    hideLabel ? "sr-only" : "mb-1.5 text-[11px] font-bold tracking-[0.03em] text-muted uppercase"
                }
            >
                {label}
            </legend>
            <div
                ref={groupRef}
                className="segmented-group relative inline-flex flex-wrap border border-rule bg-surface"
            >
                <span
                    ref={indicatorRef}
                    aria-hidden="true"
                    className="pointer-events-none absolute top-0 left-0 z-0 bg-accent"
                />
                {options.map(option => {
                    const checked = option.value === value;
                    return (
                        <label
                            key={option.value}
                            className="relative z-10 inline-flex min-h-11 cursor-pointer items-center justify-center"
                        >
                            <input
                                type="radio"
                                name={groupName}
                                value={option.value}
                                checked={checked}
                                disabled={option.disabled}
                                onChange={() => onChange?.(option.value)}
                                className="absolute inset-0 m-0 h-full w-full cursor-pointer opacity-0"
                            />
                            <span className="relative z-10 flex h-full w-full items-center justify-center px-3.5 py-2 text-[13px] font-medium whitespace-nowrap text-ink transition-colors">
                                {option.label}
                            </span>
                        </label>
                    );
                })}
            </div>
        </fieldset>
    );
}
