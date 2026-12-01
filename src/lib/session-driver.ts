import { SESSION_DIR } from "astro:env/server";
import fsLite from "unstorage/drivers/fs-lite";
import { beginSessionWrite } from "./auth/session";

export default function sessionDriver() {
    const driver = fsLite({ base: SESSION_DIR });
    const operations = new Map<string, Promise<unknown>>();

    async function enqueue<T>(key: string, operation: () => T | Promise<T>): Promise<T> {
        const previous = operations.get(key);
        const next = (previous ? previous.catch(() => undefined) : Promise.resolve()).then(operation);
        operations.set(key, next);
        try {
            return await next;
        } finally {
            if (operations.get(key) === next) operations.delete(key);
        }
    }

    return {
        getItem: (key: string) => enqueue(key, () => driver.getItem!(key, {})),
        setItem: (key: string, value: string) => {
            const finish = beginSessionWrite(key);
            return enqueue(key, () => driver.setItem!(key, value, {})).finally(finish);
        },
        removeItem: (key: string) => enqueue(key, () => driver.removeItem!(key, {})),
    };
}
