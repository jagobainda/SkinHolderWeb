import { useEffect, useRef, useState } from "react";

export function useCooldown() {
    const [coolingDown, setCoolingDown] = useState(false);
    const timer = useRef<number | undefined>(undefined);

    useEffect(() => () => window.clearTimeout(timer.current), []);

    function startCooldown(seconds: number | undefined) {
        if (!seconds || seconds <= 0) return;
        window.clearTimeout(timer.current);
        setCoolingDown(true);
        timer.current = window.setTimeout(() => setCoolingDown(false), seconds * 1000);
    }

    return { coolingDown, startCooldown };
}
