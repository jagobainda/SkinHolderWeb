# 0009 Custom TypeScript spring solver as the motion engine

## Status

Accepted.

## Context

SkinHolderWeb applies Apple Motion behavior over a Swiss Design visual language: immediate visual feedback on press, critically damped springs (`ζ = 1`, zero bounce) for reversible transitions (`SegmentedControl` indicator, `<dialog>` panels, `Toast`), velocity-preserving mid-flight retargeting, reactive `prefers-reduced-motion`, and clean teardown on React unmount.

The project scaffold pre-installed `animejs@5.0.0`. Inspection of its installed modules revealed two structural mismatches with Apple Motion's requirements:

1. `animejs/dist/modules/easings/spring/index.js` implements `Spring` as a time-normalized easing function (`ease(t)` over a precomputed `solverDuration`) rather than a stateful continuous integrator; it does not expose instantaneous physical velocity at an arbitrary interruption time.
2. `animejs/dist/modules/animatable/animatable.js` retargets mid-flight by capturing the current numeric value, resetting `tween._currentTime = 0`, and calling `animation.reset(true).resume()`, which discards current velocity and restarts from rest.
3. `animejs` introduces a global engine scheduler and bundle overhead for a small set of UI primitives that only need single-axis analytical springs and native CSS transitions.

## Decision

Implement a self-contained, zero-dependency second-order analytical spring solver in `src/lib/motion/spring.ts` paired with a reactive `prefers-reduced-motion` module in `src/lib/motion/reduced-motion.ts`.

- Each `Spring` instance holds only its own state (`value`, `target`, `velocity`, `frame`), runs no global loop, stops `requestAnimationFrame` immediately at rest, and exposes `dispose()` for React `useEffect` cleanup and Astro `pagehide` handlers.
- Retargeting via `spring.to(nextTarget)` preserves both current position and instantaneous velocity.
- All UI springs default to critically damped (`damping = 1`, `frequency = 26–28 rad/s`) so motion matches Swiss restraint with zero overshoot.
- Reactive `matchMedia("(prefers-reduced-motion: reduce)")` listeners call `spring.finish()` on active springs immediately if the user changes OS preference mid-transition.
- Remove `animejs` from `package.json` and update `.claude/skills/astro-implement/SKILL.md` to reference `src/lib/motion/` instead.

## Consequences

- Motion primitives have ~1.5 KB footprint, full TypeScript strict typing, deterministic unit tests via `spring.step(dt)`, and zero SSR inline `style` attributes (DOM `transform` is updated only in client effects via CSSOM).
- Removing `animejs` eliminates an unused runtime dependency and aligns project tooling with a single motion mechanism.
