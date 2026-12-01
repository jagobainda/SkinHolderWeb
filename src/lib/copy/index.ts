import { account } from "./account.ts";
import { activity } from "./activity.ts";
import { auth } from "./auth.ts";
import { charts } from "./charts.ts";
import { common } from "./common.ts";
import { composition } from "./composition.ts";
import { errors } from "./errors.ts";
import { evolution } from "./evolution.ts";
import { items } from "./items.ts";
import { markets } from "./markets.ts";
import { movers } from "./movers.ts";
import { nav } from "./nav.ts";
import { registros } from "./registros.ts";
import { summary } from "./summary.ts";

export const copy = {
    common,
    nav,
    errors,
    auth,
    summary,
    evolution,
    markets,
    items,
    movers,
    composition,
    registros,
    activity,
    account,
    charts,
} as const;
