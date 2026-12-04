import { useEffect, useState } from "react";

export const DEFAULT_CHART_WIDTH = 760;

export function useChartWidth() {
    const [element, setElement] = useState<HTMLElement | null>(null);
    const [width, setWidth] = useState(DEFAULT_CHART_WIDTH);

    useEffect(() => {
        if (!element) return;
        const measure = () => {
            const next = Math.round(element.clientWidth);
            if (next > 0) setWidth(next);
        };
        measure();
        const observer = new ResizeObserver(measure);
        observer.observe(element);
        return () => observer.disconnect();
    }, [element]);

    return { ref: setElement, width };
}
