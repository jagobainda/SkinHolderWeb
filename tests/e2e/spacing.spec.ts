import { expect, test, type Page } from "@playwright/test";
import { storageStatePath } from "./support/auth.ts";
import { dataPages, documentOverflow, sections, waitForHydration } from "./support/pages.ts";

const pageGap = 32;
const sectionGap = 40;
const tileGap = 20;
const bottomMargin = 24;

const fitPaths = [
    ...sections.filter(section => section.fit).map(section => section.path),
    "/?market=steam",
    "/movimientos?period=1y&limit=10",
];

function measureBlocks(page: Page) {
    return page.evaluate(() => {
        const main = document.querySelector("main")!;
        const filters = main.querySelector('section[aria-label="Filtros"]');
        const loose = (selector: string) =>
            [...main.querySelectorAll(selector)].filter(
                element => !element.parentElement!.closest(".neu-card") && !filters?.contains(element),
            );
        const groups = [
            { kind: "bar", elements: [document.querySelector("body > header")!] },
            { kind: "filters", elements: filters ? [filters] : [] },
            { kind: "tiles", elements: loose(".neu-inset-sm.rounded-row") },
            { kind: "filters", elements: loose("fieldset") },
            ...loose("section.neu-card").map(element => ({ kind: "card", elements: [element] })),
        ];
        const blocks = groups
            .filter(group => group.elements.length > 0)
            .map(({ kind, elements }) => {
                const boxes = elements.map(element => element.getBoundingClientRect());
                return {
                    kind,
                    top: Math.min(...boxes.map(box => box.top)),
                    bottom: Math.max(...boxes.map(box => box.bottom)),
                };
            })
            .sort((left, right) => left.top - right.top);
        return blocks.slice(1).map((block, index) => ({
            after: blocks[index].kind,
            gap: Math.round(block.top - blocks[index].bottom),
        }));
    });
}

function measureTileGaps(page: Page) {
    return page.evaluate(() => {
        const boxes = [...document.querySelectorAll("main .neu-inset-sm.rounded-row")].map(element => ({
            card: element.parentElement!.closest(".neu-card"),
            box: element.getBoundingClientRect(),
        }));
        const gaps = boxes.flatMap(({ card, box }) => {
            const others = boxes.filter(other => other.card === card).map(other => other.box);
            const beside = others.filter(
                other => other.left >= box.right && other.top < box.bottom && other.bottom > box.top,
            );
            const below = others.filter(
                other => other.top >= box.bottom && other.left < box.right && other.right > box.left,
            );
            return [
                ...(beside.length ? [Math.min(...beside.map(other => other.left)) - box.right] : []),
                ...(below.length ? [Math.min(...below.map(other => other.top)) - box.bottom] : []),
            ];
        });
        return [...new Set(gaps.map(Math.round))];
    });
}

function measureCards(page: Page) {
    return page.evaluate(() => {
        const cards = [...document.querySelectorAll("main section.neu-card")];
        const overflow = cards.map(card => {
            const limit = card.getBoundingClientRect().bottom - parseFloat(getComputedStyle(card).paddingBottom);
            const bottoms = [...card.querySelectorAll("*:not(svg *, thead, thead *, .sr-only *)")]
                .filter(element => getComputedStyle(element).position !== "absolute")
                .map(element => element.getBoundingClientRect().bottom);
            return Math.max(...bottoms) - limit;
        });
        const lastBottom = Math.max(...cards.map(card => card.getBoundingClientRect().bottom)) + window.scrollY;
        return {
            overflow: Math.max(...overflow),
            margin: Math.max(document.documentElement.scrollHeight, window.innerHeight) - lastBottom,
        };
    });
}

async function open(page: Page, path: string) {
    await page.goto(path);
    await waitForHydration(page);
    await documentOverflow(page);
}

test.use({ storageState: storageStatePath("web-demo") });

for (const [width, height] of [
    [1440, 900],
    [1920, 1080],
    [390, 844],
] as const) {
    test.describe(`at ${width}×${height}`, () => {
        test.use({ viewport: { width, height } });

        for (const target of dataPages) {
            test(`separates the blocks of ${target.name} with the shared values`, async ({ page }) => {
                await open(page, target.path);
                const gaps = await measureBlocks(page);
                expect(gaps.length).toBeGreaterThan(0);
                for (const { after, gap } of gaps) {
                    expect(gap, `gap after ${after}`).toBe(["bar", "filters"].includes(after) ? pageGap : sectionGap);
                }
                expect((await measureCards(page)).margin).toBeGreaterThanOrEqual(bottomMargin - 1);
            });
        }
    });
}

for (const target of dataPages.filter(({ name }) => !["movimientos", "registros"].includes(name))) {
    test(`separates the tiles of ${target.name} with the shared value`, async ({ page }) => {
        await open(page, target.path);
        expect(await measureTileGaps(page)).toEqual([tileGap]);
    });
}

for (const [width, height] of [
    [390, 844],
    [768, 1024],
    [1024, 768],
    [1279, 900],
    [1280, 720],
    [1440, 900],
] as const) {
    test.describe(`at ${width}×${height}`, () => {
        test.use({ viewport: { width, height } });

        test("keeps the content of the fit pages inside their cards", async ({ page }) => {
            for (const path of fitPaths) {
                await open(page, path);
                const cards = await measureCards(page);
                expect(cards.overflow, `content outside its card on ${path}`).toBeLessThanOrEqual(0.5);
                expect(cards.margin, `bottom margin on ${path}`).toBeGreaterThanOrEqual(bottomMargin - 1);
                expect((await documentOverflow(page)).horizontal).toBeLessThanOrEqual(0);
            }
        });
    });
}

test("keeps the summary within the viewport after resizing and with the chart table", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 1200 });
    await open(page, "/");
    await page.setViewportSize({ width: 1440, height: 900 });
    await expect.poll(async () => (await documentOverflow(page)).vertical).toBeLessThanOrEqual(0);

    await page.getByRole("button", { name: "Ver tabla" }).click();
    expect((await documentOverflow(page)).vertical).toBeLessThanOrEqual(0);
    expect((await measureCards(page)).margin).toBeCloseTo(bottomMargin, 0);
});
