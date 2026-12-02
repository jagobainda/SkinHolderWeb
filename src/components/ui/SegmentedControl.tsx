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
    const selectedLayerRef = useRef<HTMLSpanElement>(null);
    const syncRef = useRef<((instant: boolean) => void) | null>(null);
    const posRef = useRef({ x: 0, y: 0 });

    useEffect(() => {
        const group = groupRef.current;
        const indicator = indicatorRef.current;
        const selectedLayer = selectedLayerRef.current;
        if (!group || !indicator || !selectedLayer) return;

        const applyTransform = () => {
            const { x, y } = posRef.current;
            indicator.style.transform = `translate(${x}px, ${y}px)`;
            selectedLayer.style.transform = `translate(${-x}px, ${-y}px)`;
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

        const syncPosition = (instant: boolean) => {
            const checked = group.querySelector<HTMLInputElement>("input[type='radio']:checked");
            const activeLabel = checked?.parentElement;
            if (!activeLabel) return;

            indicator.style.width = `${activeLabel.offsetWidth}px`;
            indicator.style.height = `${activeLabel.offsetHeight}px`;
            selectedLayer.style.width = `${group.getBoundingClientRect().width - group.clientLeft * 2}px`;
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
        syncRef.current = syncPosition;

        const observer = new ResizeObserver(() => syncPosition(!xSpring.isActive && !ySpring.isActive));
        observer.observe(group);

        const unsubscribeMotion = subscribeReducedMotion(reduced => {
            if (reduced) {
                xSpring.finish();
                ySpring.finish();
            }
        });

        return () => {
            syncRef.current = null;
            delete group.dataset.springReady;
            observer.disconnect();
            unsubscribeMotion();
            xSpring.dispose();
            ySpring.dispose();
        };
    }, []);

    useEffect(() => {
        syncRef.current?.(false);
    }, [value, options.length]);

    return (
        <fieldset className={`m-0 border-0 p-0 ${className}`.trim()}>
            <legend className={hideLabel ? "sr-only" : "eyebrow mb-2.5"}>{label}</legend>
            <div
                ref={groupRef}
                className="segmented-group neu-raised-sm relative inline-flex flex-wrap rounded-row p-1.5"
            >
                <span
                    ref={indicatorRef}
                    aria-hidden="true"
                    className="segmented-indicator pointer-events-none absolute top-0 left-0 z-20 overflow-hidden bg-paper"
                >
                    <span ref={selectedLayerRef} className="absolute top-0 left-0 flex flex-wrap p-1.5 text-accent">
                        {options.map(option => (
                            <span
                                key={option.value}
                                data-label={option.label}
                                className={`segmented-copy inline-flex min-h-11 items-center justify-center px-4 py-2 text-[13px] whitespace-nowrap ${
                                    option.value === value ? "font-bold" : "font-medium"
                                }`}
                            />
                        ))}
                    </span>
                </span>
                {options.map(option => {
                    const checked = option.value === value;
                    return (
                        <label
                            key={option.value}
                            className="relative z-10 inline-flex min-h-11 cursor-pointer items-center justify-center rounded-full"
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
                            <span
                                className={`relative z-10 flex h-full w-full items-center justify-center px-4 py-2 text-[13px] whitespace-nowrap ${
                                    checked ? "font-bold text-accent" : "font-medium text-ink"
                                }`}
                            >
                                {option.label}
                            </span>
                        </label>
                    );
                })}
            </div>
        </fieldset>
    );
}
