import { MARKET_CHART_TOKEN } from "../../lib/markets.ts";

export const CHART_TOKENS = {
    ...MARKET_CHART_TOKEN,
    invested: "var(--color-invested)",
    neutral: "var(--color-series-neutral)",
    positive: "var(--color-positive)",
    negative: "var(--color-negative)",
    accent: "var(--color-accent)",
    ink: "var(--color-ink)",
    muted: "var(--color-muted)",
    rule: "var(--color-rule)",
    paper: "var(--color-paper)",
    surface: "var(--color-surface)",
} as const;

export type ChartStatus = "ready" | "loading" | "empty" | "error";

export type ChartValuePreset = "number" | "money" | "signedMoney" | "percent" | "signedPercent" | "integer";

export interface ChartBaseProps {
    title: string;
    description?: string;
    meta?: string;
    status?: ChartStatus;
    errorMessage?: string;
    emptyMessage?: string;
    onRetry?: () => void;
    className?: string;
}

export interface ChartTableColumn {
    key: string;
    label: string;
    align?: "left" | "right";
}

export interface ChartTableRow {
    id: string;
    cells: Record<string, string>;
}

export interface ChartLegendItem {
    id: string;
    label: string;
    colorToken: string;
    variant: "line" | "dashed" | "dotted" | "rect" | "area";
    isApproximation?: boolean;
    note?: string;
    interactive?: boolean;
    hidden?: boolean;
}

export interface ChartTooltipEntry {
    id: string;
    label: string;
    value: string;
    colorToken: string;
    dashed?: boolean;
    dotted?: boolean;
    isApproximation?: boolean;
}

export interface LinePoint {
    x: string | number | Date;
    y: number | null;
    key?: string;
    label?: string;
}

export interface LineSeries {
    id: string;
    label: string;
    colorToken: string;
    points: readonly LinePoint[];
    dashed?: boolean;
    dotted?: boolean;
    area?: boolean;
    curve?: "linear" | "stepAfter";
    isApproximation?: boolean;
    note?: string;
}

export interface ReferenceLine {
    id?: string;
    value: number;
    label: string;
    colorToken?: string;
    dashed?: boolean;
    isApproximation?: boolean;
}

export interface PointAnnotation {
    x: string | number | Date;
    y: number;
    label: string;
    colorToken?: string;
}

export interface LineChartProps extends ChartBaseProps {
    series: readonly LineSeries[];
    referenceLines?: readonly ReferenceLine[];
    annotations?: readonly PointAnnotation[];
    formatX?: (value: Date | number) => string;
    formatY?: (value: number) => string;
    formatTooltipX?: (value: Date | number) => string;
    valuePreset?: ChartValuePreset;
    xAxisLabel?: string;
    yAxisLabel?: string;
    xMode?: "time" | "linear";
    includeZero?: boolean;
    height?: number;
    fit?: boolean;
}

export interface BarDatum {
    id: string;
    label: string;
    value: number;
    secondaryValue?: string;
    colorToken?: string;
}

export interface BarChartProps extends ChartBaseProps {
    data: readonly BarDatum[];
    orientation?: "vertical" | "horizontal";
    colorMode?: "single" | "polarity" | "custom";
    colorToken?: string;
    positiveColorToken?: string;
    negativeColorToken?: string;
    formatValue?: (value: number) => string;
    valuePreset?: ChartValuePreset;
    valueAxisLabel?: string;
    categoryLabel?: string;
    positiveLabel?: string;
    negativeLabel?: string;
    showValues?: boolean;
    height?: number;
}

export interface CalendarDayDatum {
    date: string;
    value: number;
}

export interface CalendarHeatmapProps extends ChartBaseProps {
    days: readonly CalendarDayDatum[];
    fromDate?: string;
    toDate?: string;
    colorToken?: string;
    formatValue?: (value: number) => string;
    unitLabel?: string;
}

export type WaterfallStepKind = "start" | "delta" | "residual" | "total";

export interface WaterfallStep {
    id: string;
    label: string;
    value: number;
    kind: WaterfallStepKind;
    isApproximation?: boolean;
}

export interface WaterfallBarLayout {
    id: string;
    label: string;
    kind: WaterfallStepKind;
    value: number;
    from: number;
    to: number;
    min: number;
    max: number;
    isApproximation: boolean;
}

export interface WaterfallChartProps extends ChartBaseProps {
    steps: readonly WaterfallStep[];
    formatValue?: (value: number) => string;
    formatSignedValue?: (value: number) => string;
    valuePreset?: ChartValuePreset;
    yAxisLabel?: string;
    height?: number;
}

export interface ParetoItemInput {
    id: string;
    label: string;
    value?: number;
    sharePercent?: number;
    cumulativePercent?: number;
}

export interface ParetoComputedPoint {
    id: string;
    index: number;
    label: string;
    value: number | null;
    sharePercent: number;
    cumulativePercent: number;
}

export interface ParetoChartProps extends ChartBaseProps {
    items: readonly ParetoItemInput[];
    barColorToken?: string;
    lineColorToken?: string;
    formatValue?: (value: number) => string;
    formatPercent?: (value: number) => string;
    thresholdPercent?: number;
    height?: number;
}
