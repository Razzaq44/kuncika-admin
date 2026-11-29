# Design (back office)

Source of truth for the admin project, as the `ui-ux-rules` skill requires (S-02). Every value in the CSS comes from here (S-03).

## Style

**Corporate Functional**, chosen by the owner on 2026-11-30 (S-01). Why: the back office is a tool that staff use all day with tables, filters and forms, which is what this style is built for. It is a different style from the storefront (which is lighter and made for customers on a phone): different people, different task, so it is a separate project with its own design file [S-03, D-03].

Roots: Material Design and IBM Carbon style enterprise systems [MAT].

## Stack

Vite, React 19, TypeScript, react-router. No server rendering: every page is behind a sign-in, so there is nothing for a search engine to read (`noindex` is set), and a static bundle is the simplest thing to deploy. Plain CSS in `src/styles`, no Tailwind or component library, as in the storefront. The API types are generated from the API repository's `openapi.yaml` (`npm run api:types`) and the API commit is pinned in `.api-version`.

## Tokens

- **Type:** Inter (400 and 600), self-hosted through `@fontsource/inter`, fallback system-ui; one scale at ratio 1.25 from 16px: 14 (badge only), 16, 20, 25, 31 [T-01, T-05, T-07, T-09]. Body, table and helper text are never below 16px [T-02].
- **Spacing:** 4, 8, 12, 16, 24, 32, 48 [V-03, V-08].
- **Shape:** 4px controls, 8px panels, 1px borders [Corporate Functional]. One shadow level (`shadow-1`) for a resting panel; a second for menus and a third for dialogs are added when those components exist [D-01].
- **Control height:** 44px [A-02, B-01].
- **Motion:** 100ms background change on hover; `prefers-reduced-motion` shortens it to nothing [I-13, A-06].

## Color (C-01 to C-23)

Brief: a back office for a vehicle rental business, used by staff on desktop, for hours at a time; the mood is calm and exact. Starting point: the "Transport, rental, navigation" row of `references/color.md` (the storefront's road-information blue, hue about 210), shifted toward a deeper, quieter blue (hue about 255, low chroma) so the two products read as siblings but the back office is not mistaken for the storefront [C-11, C-16, C-22]. Neutrals carry a few percent of that hue [C-10]. Evidence: THEORY and PRA (the hue meaning is a hypothesis, to be checked with staff).

| Role | Light | Dark |
|---|---|---|
| `bg` | `#F2F5F9` | `#090D12` |
| `surface` | `#FFFFFF` | `#1A222C` |
| `text` | `#17202B` (16.43 on surface) | `#E6EBF2` (14.45) |
| `muted` | `#4A5666` (7.46) | `#AAB5C2` (8.33) |
| `line` (control borders) | `#8793A1` (3.13) | `#72808F` |
| `rule` (panel borders, dividers) | `#DDE3EA` | `#2F3A47` |
| `cta` | `#2B5FAE` (6.27 against `on-cta`) | `#5B97F5` (6.53) |
| `success` / `warning` / `danger` | `#0F6B3A` / `#7A4A00` / `#9B2C26` | `#72D699` / `#E7B369` / `#FFA194` |

The dark surface is set clearly lighter than its page after the storefront's dark cards read as flat at a smaller step. The tokens were measured with `scripts/audit.js` on the sign-in page and the overview: no contrast failures in either theme at 1280, 375 and 320px. The accent is used for the primary action only [C-05, C-09]; the active navigation item is a neutral tint. Semantic colors are for state only, never decoration: the permission list uses a neutral marker, not green [C-02].

## Signature (M-06)

A well-designed data table (one of this style's own options). It does not exist yet: the first screen with a table is the booking list, and the table gets its own entry here (sticky header, status labels with an icon and a word, right-aligned amounts, row actions behind one control) before it is built [M-06, D-03, B-07].

## Decisions with reasons (Z-01)

- **Staff only, checked twice.** The sign-in refuses a customer account before it stores any token, and a stored session is checked again when the page loads, because the API's `/auth/login` is the same for customers and staff [STD].
- **The navigation shows only what exists.** One entry (Overview) for now; an area is added when its page is built, never as a placeholder [N-04]. Which areas a person sees will follow the permissions that `/me` returns, not the role name, so a new role needs no change here.
- **The Overview shows the signed-in person's access** (their role and each permission in words), which is real information and lets the owner check a new account's role at a glance.
- **Language:** English only for now. The staff are the owner's own team; strings are not split into a message file until a second language is asked for [KISS].
- **Session:** the access token lives in memory and the refresh token in `localStorage` under its own key (`rentcar.admin.refresh`), so the storefront and the back office on the same machine never share or overwrite a session. Same mitigation as the storefront: a strict `Content-Security-Policy` when deployed and no third-party scripts [CONV].
- **Focus after a page change** moves to the page's `h1`, which is not a control, so it gets no outline (`tabindex="-1"`) [A-01].

## Never

Decorative display fonts, editorial layouts, playful shapes, gradients, a color used for decoration.
