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

A well-designed data table (one of this style's own options), first used by the booking list [M-06, D-03].

- **Structure:** a real `<table>` with a hidden caption, column headers (`th scope="col"`) and the booking code as the row header (`th scope="row"`) holding the only link of the row, a 44px target [A-02, A-05]. No zebra stripes: rows are separated by a 1px `rule` line, the header by a 1px `line` [D-03, M-01].
- **Alignment:** text left, money and counts right with tabular figures, so amounts line up in a column [PRA].
- **Status:** a tinted label with an icon and a word, never color alone, as in the storefront; a booking that needs a manual refund also carries a "Needs review" label in the same cell [C-20, C-02].
- **Row action:** one link (the code) opens the detail; other actions live on the detail page, behind the booking's state and the person's permissions [B-07].
- **Narrow screens:** the table scrolls inside its own region (`tabindex="0"`, labelled) instead of the page scrolling sideways, so reflow at 320px holds [A-07, STD].
- **Header row of a list:** the count ("1–20 of 37 bookings") sits at the end of the row next to the page-size choice, not on a line of its own [V-10]; the pager sits at the right under the table, with chevron icons for previous and next as in the storefront.

## Decisions with reasons (Z-01)

- **Staff only, checked twice.** The sign-in refuses a customer account before it stores any token, and a stored session is checked again when the page loads, because the API's `/auth/login` is the same for customers and staff [STD].
- **The navigation shows only what exists.** One entry (Overview) for now; an area is added when its page is built, never as a placeholder [N-04]. Which areas a person sees will follow the permissions that `/me` returns, not the role name, so a new role needs no change here.
- **The Overview shows the signed-in person's access** (their role and each permission in words), which is real information and lets the owner check a new account's role at a glance.
- **Language:** English only for now. The staff are the owner's own team; strings are not split into a message file until a second language is asked for [KISS].
- **Session:** the access token lives in memory and the refresh token in `localStorage` under its own key (`rentcar.admin.refresh`), so the storefront and the back office on the same machine never share or overwrite a session. Same mitigation as the storefront: a strict `Content-Security-Policy` when deployed and no third-party scripts [CONV].
- **Focus after a page change** moves to the page's `h1`, which is not a control, so it gets no outline (`tabindex="-1"`) [A-01].

- **A booking opens on "Next step".** The decision on the page is what to do with this booking now, so the first panel says in one sentence where the booking stands and holds the actions that fit its status: Record pickup (confirmed), Record return (picked up), Complete booking (returned), Record refund (a cancelled or expired booking with a late payment), and Cancel booking (held or confirmed). At most one of them is the filled primary; Cancel is an outline in the danger color [V-01, U-01, B-03].
- **Each action needs its permission, not just its status.** A button shows only when the status allows it and `/me` lists the permission (`booking.pickup`, `booking.return`, `booking.complete`, `booking.cancel`, `refund.override`); the refund amount field in the cancel dialog shows only with `refund.override`. The API still decides: a refused action shows the API's own message inside the dialog and keeps what was typed [I-05, STD].
- **A dialog shows the consequence in numbers before the button** (I-11): the return dialog shows the late fee as the days are typed (`late days x 1.5 x (daily rate + driver fee)`, rounded down, the API's rule, checked against the API's own result); the cancel dialog shows what the customer has paid and the most that may be refunded; the refund button names its figure ("Record refund of Rp 700.000") [I-11, I-20]. The dialogs are native `<dialog>` elements with a dimmed backdrop, Escape closes them, and the destructive confirm names the act ("Cancel this booking") with a plain "Keep the booking" beside it [I-14, I-04].
- **Totals follow the API:** `total_amount` is the amount paid online, after the discount; the late fee is paid on the spot and is listed below the total, never added into it [W-04].
- **On a narrow screen the filters fold behind one "Filters" button** (with a count of the active ones, open when any is active), because the whole form filled the first screen and pushed the results out of view; from 768px the form is always shown [V-06, A-07].
- **The table has five columns, not seven:** car and dates share a cell and the payment state sits under the status label, so the table fits a 1280px screen without scrolling sideways [V-06].

- **The product name is on the sign-in page and in the header, with a copyright line, on purpose.** Partners will use the back office under their own name later (white label), so the product's own name, what it is for and a copyright line must be visible at the door to build awareness [PRA]. The name "Go Rent" is a working name taken from the repositories, not a final brand: it lives in one place (`src/brand.ts`) together with the description and the two things the back office does today, and the copyright line uses the current year. The list of what it does must stay true: a line is added only when that area is built [N-04, M-08].
- **The sign-in page is one compact block, not a card floating in an empty page:** on a screen from 800px the product name and what it does sit beside the form and the block is centered; on a phone it starts near the top, so the form is in view at once and the copyright line stays at the bottom of the screen [V-06, F-01].
- **Wording:** the heading is "Sign in" (the product name above it already says where), with one line saying who it is for: "For staff accounts. Customers rent cars on the storefront." [W-02, M-08].


- **The shell is a sidebar, as in Notion or Linear, not a header with a link row** (owner preference, 2026-11-30). From 900px a 248px sidebar is fixed to the left for the whole height: the product name and "Back office" at the top, the destinations with an icon and a word each (Overview, Bookings; a new area is added when it is built), and at the foot a "Manage" group (Settings, only with `settings.manage`) and the account area. There is no top bar on desktop. On a phone a slim top bar holds the product name and a Menu button (the conventional icon, with a name, a tooltip and a 44px target), and the sidebar opens as a drawer over a dimmed page; it closes on Escape, on the dimmed area and after choosing a page [M-04, I-14, N-03, N-10, N-02].
- **The Menu button is the first item of the phone top bar, on the left, because the drawer opens from the left**: the control sits where the thing it opens comes from [N-03, V-07].
- **Theme:** the back office follows the system theme until a person chooses; the choice is a sun or moon icon button (the conventional icon, named "Switch to the dark theme" or "Switch to the light theme", with a tooltip and a 44px target), at the top right of the sidebar from 900px, at the right end of the top bar on a phone (so it is in reach without opening the drawer; only one of the two is rendered, and the check uses the same 900px as the sidebar's own breakpoint, so at any width where the sidebar is a drawer the switch is in the top bar); the sign-in page has no bar and no switch, it follows the device theme (removed on 2026-12-02: a bar with one icon pushed the form down and a visitor who is not signed in has no need to choose), kept in `localStorage` (`rentcar.admin.theme`) and set as `data-theme` on `<html>` before the first paint; the same tokens carry both themes and each was measured [C-06, M-04, A-02].
- **One clear line separates the sidebar from the page** (owner preference, 2026-11-30): a 1px line in the control-border color (3:1). The sidebar has no box around its groups; its only other line is the one above the account area, which sets the signed-in person apart from the Settings link above it (owner preference, 2026-11-30); the page and the sidebar differ by surface and by that line, so the edge is plain wherever the eye lands [M-01, M-02, D-03].
- **The account area is who is signed in plus Sign out.** An initials circle, the name above and the role below it in a smaller, muted line (the order of an account menu everywhere), then Sign out as a button across the width with a quiet neutral fill and no outline (owner preference, 2026-11-30; the fill, not a border, is what tells it apart from the destinations above it, and it gets an outline only on hover). The theme switch and the Menu button are borderless icon buttons that take a tint on hover, because an icon with a name and a tooltip needs no frame to be found [N-08, M-01]. Sign out is deliberately not red and not a row of the navigation: red is for destructive acts (C-02, I-04) and signing out is undone by signing in; and a command is a button, not a link among destinations (N-08). The role is a label for the name, not a status, so it has no background [C-02, I-04, N-08, M-01].
- **Settings is built from the API's own list, not a fixed form.** `GET /settings` describes each setting (key, type, value, default, range or maximum length, description), so the page groups them by the part of the key before the dot (Bookings, Refunds, Commission, Email, Storefront banner) and draws a number or text field for each; a new setting the API adds appears without a change here, with a readable label from a small map or, failing that, from its key. Each field shows the API's description and the allowed range, and the key in mono for support; a "Use the default" button appears only when the value differs from the default. "Reset changes" puts every unsaved edit back to the saved values in one tap (after a save, to the values just saved), without calling the API; it is a plain button before the primary Save (P-07), and disabled while nothing has changed. Discarding typed edits needs no confirmation because nothing saved is lost and the edits can be typed again [I-04, I-05]. Save sends only what changed, names the number ("Save 2 changes") and stays disabled when nothing changed; a number outside its range is refused before the call, and what the API refuses is shown as the API words it, with the typed value kept [I-20, I-05, A-03, M-08].

- **Actions of a form or panel sit at the right end of their row, the plain secondary first and the primary last** (the owner's preference P-07, 2026-11-29, which wins over the left alignment of B-08): Save changes in Settings, Clear filters then Apply filters on the booking list, the booking's Next step panel (Cancel booking, then the primary), and the dialogs (Close, then the primary). The first version of Settings and the filters put them at the left and in the other order, which was a miss: P-07 had not been read before B-08 [P-07, B-08, S-07].

- **Promotions are their own area, and the banner is a child of a promotion** (owner, 2026-11-30): it is no longer a setting. The list shows each promotion with its discount, the cars it applies to, its period, a phase (Live, Scheduled, Ended, Used up or Inactive, an icon-less tinted word, never only color) with how many bookings used it, and whether its banner is On, Off or None. The form has the promotion on top and, once it is saved, a Storefront banner panel under it with the banner's own switch ("Show this banner on the storefront"), so a promotion can be live without a banner and many promotions can be live while only some have a banner on. The panel says in words whether the banner is showing now (it must be on and its promotion live). A promotion is never deleted, only set inactive (bookings keep what they used); a specific car, which the form cannot pick yet, is kept on save instead of silently cleared. Access is the permission `promotion.manage`, not a role name, so any role given it sees the area [N-04, I-05, P-07, M-08].
- **A promotion is switched on and off with a switch, on the list and on its page** (owner, 2026-11-30): a labelled switch with the word On or Off beside it (never color alone), 44px high, named after the promotion for screen readers. Switching on is immediate; switching off asks first, because it stops the discount for new bookings and takes its banner off the storefront at once, and the question says exactly that and that bookings already made keep what they got; its buttons are "Keep it on" and "Switch off promotion". On the new-promotion form the switch only decides the first state ("Switch on right away"); the Status select is gone [I-04, I-11, C-20, A-02].
- **The banner is one full block with its text floating on the image, so its image has a standard size** (owner, 2026-11-30): 16:5, 1200 to 4000 px wide, 1600 x 500 px as the standard, JPG or PNG up to 5 MB. The banner panel says so, checks the size in the browser before sending (and names the size of the file it refused, "This one is 1600 × 900 px"), the API checks it again, and the panel opens with a live preview that is the banner as the storefront draws it (the image whole at 16:5, a flat 60% dark layer, the typed headline, text and button on top), so what the partner types and uploads is what visitors get. The image controls sit under the preview and the fields in columns below it, so the panel is not half empty; the banner has to be saved before it can take an image [V-11, I-05, C-15].
- **Filters that are two fields wide are one row**: search and status flex to fill the row with Clear and Apply at its end, instead of a grid with empty cells and the actions on a row of their own (V-11, added to the skill the same day).
- **Table links are not underlined.** The promotion name in a table row is a bold row header with a tint on hover; the underline stays for links inside running text only (P-04, updated 2026-11-30 so that plain-text buttons are never underlined either) [P-04].

## Never

Decorative display fonts, editorial layouts, playful shapes, gradients, a color used for decoration.

## Tables and footer

- Rows are one stretched link (the name) with a hover tint and a focus outline on the row; cells are vertically centered, text 16px, targets 44px (A-02, D-03). Reason: a link with negative margins overlapped the second line.
- Number columns are right-aligned. Period shows dates only, one fact per line. Status is an icon plus a word (C-20); the on/off switch has its own nowrap cell labelled "Active".
- Footer sits under the content with a 1px top rule and the same side padding as the page.

## Deleting and paging promotions

- Rows have a checkbox column (44px target) and a header checkbox for the page. With a selection the list header swaps the count for one tinted bar (`SelectionBar`, shared by Cars, Drivers and Promotions): a close icon button named Clear selection at the left (the conventional icon with a name and a tooltip, 44px, M-04), "N selected" next to it, and Delete N (danger) at the right end, per P-07 and I-04. From 640px up the bar sits in the list header in place of the count. On a phone it is fixed to the bottom of the screen (with the safe-area inset, and the page gets bottom padding so no row hides under it): a list of 20 selected rows is long, and the Delete button at the top scrolled out of reach, so the action stays in the thumb zone (I-17, R-04). The header keeps the count at the left and the page-size choice at the right all the time (P-05). Before, the count, a text button and the delete button wrapped onto three lines above the page-size choice.
- The confirm dialog names the promotions and the figure on its button ("Delete 3 promotions"). The API deletes only promotions no booking ever used; the rest come back as skipped and the page says which were kept and to switch them off instead.
- The selection is per page and clears on any filter, page or size change. Page sizes 20, 50, 100 (as Bookings) sit at the end of the list header; the pager is hidden when there is one page.

## Palette, shape and calendar, 2026-11-30

The owner found the back office clean but colorless. The page was 98% neutral with one blue on the buttons. The back office now uses the same hue family as the storefront so the two read as one product; the style stays Corporate Functional (functional density, 1px lines, no decorative shapes), only the color roles, the corner shape and the date picker change. The storefront's `DESIGN.md` records the derivation (blue hue 252 and orange hue 70, both shifted from the tiketux.com examples, C-22) and the measured pairs; the admin tokens use the same values.

- **Roles (C-08).** Background `bg` `#F0F6FF`, `surface` `#FFFFFF`, Text `text` `#1B2737`, `muted` `#455264`; Primary: `ink` `#091F3B` for the sidebar and `brand` `#025BA6` for the switch in its on state; Secondary: `panel` `#DEEDFE` with `panel-line` `#A9C7EB` for the filter bars and the table header; Accent and action: `cta` `#B45309` with `on-cta` `#FFFFFF` (5.02:1; the owner wants white text on the button, so the earlier bright orange `#FEA92F` was darkened until white passes 4.5:1) and `cta-border` `#8C541F` for the primary button only; `brand-text` `#025BA6` for the calendar icon and check boxes. Dark theme values follow the storefront (`bg` `#091018`, `surface` `#131B26`, `ink` `#020713`, `brand` `#002E59`, `cta` the same orange).
- **Sidebar (changed the same day at the owner's request).** It follows the theme: in the light theme a `panel` tint (`#DEEDFE`) with `text` and a 1px `panel-line` edge, the current page a white `surface` pill in `brand-text` with a 4px orange bar on its left edge, hover a 12% `brand` tint; in the dark theme a solid `ink` panel with `on-ink` text, the current page a 20% `on-ink` tint with the same orange bar, hover 14%. The values are the `--side-*` tokens, so the sidebar rules do not name a theme; the focus ring inside is the sidebar's text color. A first version used `ink` in both themes; the owner found a dark column on a light page odd.
- **Tables and panels.** The table header is `panel` with a `panel-line` rule, rows tint on hover, and the filter bar is `panel`. The panels lost their `shadow-1`: a resting panel has no shadow (D-03); the single `--shadow` token is for floating elements, here the calendar.
- **Shape.** Radii 8px (controls) and 12px (boxes), every one drawn as a squircle (`corner-shape: squircle` inside `@supports`, D-04).
- **Calendar.** The date filters of the booking list (`Rental overlaps from`, `until (not included)`) open one range calendar when the input is clicked (`DateRangeFields`, `react-day-picker`); past days stay selectable because staff look at history; a touch screen keeps the native picker. The same look and rules as the storefront calendar.
- **Measured (booking list, 1280px, both themes):** no text below 4.5:1, one element in the action color, 0 non-squircle corners, 0 static shadows, and no target under 44px (the table links are stretched over their rows, which the audit now counts); chromatic area 15 to 18% against 2% before. 94 tests pass.
- **Not done yet:** the promotion form's start and end fields are `datetime-local` and still use the native picker; the other staff roles' pages were not all opened in this pass.

## Permissions and Appearance pages (2026-11-30)
- Permissions: a Role dropdown (Admin, Management, Superadmin, and any role added later) and one column of checkboxes grouped by area, so the page stays short however many roles exist (a role-per-column matrix grew sideways and confused). Admin and Management are editable; the Superadmin is shown with everything on and locked, and `permission.manage` can never be granted, so the owner cannot lock themselves out. Save and Reset act on the role on screen; the dropdown marks a role with unsaved changes. A count of unsaved changes sits next to Reset and Save (P-07: plain action first, primary last).
- Appearance: five base colors (Text, Background, Primary, Secondary, Accent) with a live preview of the storefront, a Light/Dark switch, and the measured contrast of each pair. The palette engine in `src/lib/palette.ts` works in oklch; the API checks contrast again and refuses a weak palette.
- The saved tokens also drive this back office (`<style id="site-theme">`, the sidebar follows through `--side-*`). The contrast lights use text plus a mark, never color alone (C-20).
- Reset asks first (I-04) and returns to the built-in colors.
- Recent changes: the Permissions page ends with the last 50 changes to permissions and site colors (who, when, what was allowed or removed), newest first, from `GET /admin/access-log`. Plain list with a rule between rows, no card per entry (M-02).
- Dropdowns (P-09): every select draws its own arrow (`.select-wrap`) 16px from the right edge, the same as the text sits from the left edge; the native arrow is off.

## Today page replaces Overview (2026-11-30)
- The first page after signing in is Today, a work page and not a summary: the owner found "Overview" pointless because each role is trained for its job.
- Blocks appear only for the permissions the role holds, so what the superadmin switches off in Permissions disappears here too: the fleet tiles (`car.read`), the pickup and return queues (`booking.read`), revenue and fleet use (`report.revenue.read`, `report.fleet.read`). A role with none sees one plain sentence.
- One primary tile (U-06): cars on the road, larger and on the panel tint; free and in the workshop are plain. Late items sit first in a queue and carry a warning mark with words (C-20).
- A booking is due on the day its range starts (pickup) or ends (return), counted in Jakarta time; a return later than that is overdue and a pickup earlier than today is not collected.
- The page is about today: Today counts and lists only the jobs due today (the API `scope=today`), because the page is named for the day and a pile of overdue jobs pushed out what is due now. Pickups and returns carry no time of day (a booking is a range of dates), so the jobs shown are the first of the day in the order the API gives, and a clock order is not possible until a pickup time is stored. The work card is short on purpose: the heading; one warning in content style (P-04, V-09: a tinted line with a bar and a mark, not a banner) when jobs are late, with its link (\"Update them\", `/work?tab=late`); a switch between Pickups and Returns with the count of each; the first three jobs of the chosen kind as compact rows (car in bold, renter, dates, with the action at the right end of the row, full width under the text on a phone), and, in the heading row at the right, a plain text link with an arrow that counts all of today's jobs (\"See all 14 →\"), not a primary button, so it does not take a row of its own (the card then has no filled primary at all; the page's one orange button is not needed here). The kind and the status are not repeated on a row (U-07): the switch already says the kind and every job is due today. The switch opens on Pickups, or on Returns when no pickup is due. \"Cars that earned most\" shows the top three. Below 1280px the revenue and fleet cards sit under the work card (side by side from 640px), because beside it at 1024px both columns were too narrow and the amounts wrapped.
- The work page, `/work` (permission `booking.read`, in the side menu as Work due under Today, back link to Today), is a table on a wide screen, like the other lists of the back office, and tiles on a phone. Two tabs, Today and Late, each with its count (default Today, `?tab=late` opens Late), and a filter for pickups and returns with counts for the tab. The table has the car (a link to the booking, with the code under it), the job, the renter (with driver noted), the dates, on the Late tab how many days late, and the action at the end of the row. The Late tab opens with one line saying these should already be done and why they matter. The page asks for up to 100 jobs and says when there are more.
- Spacing and targets on these two pages follow the scale (V-03, V-04, P-10, P-07): groups are 24px apart and the lines inside a group 8px; the card's heading and the late warning are one group; the colored warning line and the tile hover keep 16px between the text and every colored edge (the late warning has 8px of padding and a 44px link, so its text is 18px from the top and bottom edge; the first version added 16px on top of the link's own 44px and was 76px tall for one line); every job status carries an icon with its word (G-03); the late warning's link is a 44px target; buttons sit at the right end of their row on every width, including the one under a tile and Open the work list. The late bar is a border, not a shadow. Measured with the audit at 1280 and 320px in both themes: no text under 4.5:1, no target under 44px, no horizontal scroll, two shadow levels (the card shadow of P-11 on panels, tiles and metric tiles, which the audit reports as `shadowedStatic` because the owner rule gives every card one), two weights. The page now has five font sizes: the metric tiles use the scale (the main tile 31px, the others 25px) instead of the earlier 46px, which was off the scale, so Today and Commission stay within the five of T-05.
- Deviation from P-07, asked for by the owner on 2026-12-02: the button that opens the work list fills the width of the Today card on every screen; below 640px the main action of a job tile fills the width of the tile (a large, clear target on a phone); from 640px up it follows P-07 and sits at the right end of its own row under the text. The tile never puts the button beside the text in a second column: at 1024px, where the Today card is only about 560px wide, that left the button adrift and the text cramped (V-11). A late pickup also has a ⋮ menu with Cancel booking (`booking.cancel`): a confirmed booking whose pickup date has passed still holds its car for every date of its range, so cancelling it is how the car becomes bookable again; it opens the same cancel dialog as the booking page, with the refund choice for a role that holds `refund.override`. A late return has no cancel, because the car is with the renter.
- A job carries its own action: Record pickup on a pickup (`booking.pickup`) and Record return on a return (`booking.return`), shown only to a role that holds the permission. It opens the same dialog as the booking page, so the readings and the late fee are asked the same way, and the list refreshes after it succeeds.
- Recording a pickup needs the photo of the note the renter has signed. The pickup dialog asks for it (a preview shows what was chosen), uploads it to the private storage first and only then records the pickup; without it the dialog says so and sends nothing. The booking page shows the stored photo under Handovers, read through the API with the login, never by a public address.
- Colored rows (P-10): a queue row's hover color reaches 16px past the text column (negative margin, 16px padding), so text never touches the colored edge and stays aligned with the heading; the status label does not shrink or wrap.

## Cars (2026-11-30)
- List `/cars` (`car.read`): search by name or plate, type and status filters, same toolbar, per-page and pager as Promotions; each car shows price per day and driver per day in Rp. Status is a word with an icon, never color alone (C-20).
- Editor `/cars/new` and `/cars/:id`: the car, then the price with a live line showing what a customer sees per day and with a driver (I-11), a short description, and one switch for being offered on the storefront. A role with `car.read` but not `car.write` sees the same page read-only, without Save.
- Photos (`car.write`): a grid with the first photo marked as the main one (it is the list thumbnail on the storefront), several files at once, JPG, PNG or WebP up to 5 MB checked before sending, and a question before removing one (I-04).
- Maintenance (`maintenance.write` to change): blocked days use the same range calendar as bookings, the last day is not included; the API refuses a block that overlaps a booking and the page shows its reason.
- Scale note (P-09, P-10): in this scale 16px is `--space-4` (`--space-3` is 12px). Field text, the dropdown arrow and the date icon use 16px; menu entries, back links, switches and queue rows with a hover color have 16px between the colored edge and the text, and reach past the column with a negative margin where they sit in a column.

## Back link underline, cards have a thin shadow (2026-11-30)
- Only the back link ("Cars", "Promotions") is underlined on hover (P-04); every other hover keeps its tint (menu entries, rows, switches, buttons).
- Panels and tiles have no border; one thin shadow (`--shadow-card`) lifts them (P-11). Tables and fields keep their 1px border.

## Switch (2026-11-30)
- One switch for every on/off: a 44 by 24 track, grey when off and the success green when on, with a white thumb that slides (150ms, none under reduced motion) and its word beside it (On/Off, or Active/Inactive for a car). The word is there so state never rests on color alone (C-20). Hover adds a soft halo around the track, not a tint behind the text.
- On a car's page the switch sits at the top right and replaces the separate status label; a role that cannot write sees the plain label instead.

## Field hints (P-14)
Hints are kept only where they prevent a mistake and fit on one line. The car form has none except the description's; the plate's uniqueness is reported by the server when it clashes. What the prices mean is one live line under the price fields ("Customers see Rp ... a day, or Rp ... with a driver") with a 16px gap above it.

## Deleting cars (2026-11-30)
- The Cars list has checkboxes (for `car.write`), a selection bar and a confirm dialog that lists the cars, like Promotions. A car's own page ends with a "Delete this car" panel and the same question. A car that bookings used is kept and reported; the dialog says to switch it off instead, and that photos, maintenance days and a promotion made only for that car go with it.

## Filters apply as you choose (2026-11-30)
- The Cars and Promotions filters are one flat row on the page, no tinted box and no Apply button: choosing a type or status filters at once, typing in the search filters after a short pause (or Enter), and the filters in use show as removable chips under the row ("Type: Luxury ×", "Status: Active ×"), with "Clear all" only when there are two or more, so nothing appears in the filter row itself and the fields never shift. The URL keeps the filters, as before. The Bookings filter works the same way: search, status and the rental period (one group titled "Rental period" holding two date fields side by side, so they never part onto separate rows; applied once both dates are there, the last day not included; each field keeps a hidden "Rental from" / "Rental until" label for screen readers) sit in one flat row with the "Needs a manual refund" checkbox under them, every filter in use is a chip, and there is no Apply button and no field hint. On a narrow screen the whole row still folds behind a Filters button.
- The Type column of the cars table stays on one line per row instead of breaking words.
- The Bookings list count is now just the total ("6 bookings"), like Cars and Promotions; the range "1-20 of 45" is gone.

## Vouchers apart from promotions, and flash sales (2026-12-01)
- Two menu entries, Promotions and Vouchers, each with its own permission (`promotion.manage`, `voucher.manage`). One table and one API underneath: a voucher is a promotion with a code. The Promotions form has no code field; the Vouchers form requires one. A promotion and a voucher cannot change into each other.
- Flash sale is a switch at the top of the Promotions form. While it is on, the end time ("Ends") and the quota ("Quota (bookings)") are required; while it is off they stay optional. The hours are the start and end date-time fields. The list marks a flash sale under its name. A voucher is never a flash sale.
- Field hints are gone from both forms (P-14); the switch at the bottom of a new item says in words what it does ("Active right away" / "Inactive until switched on").

## Calendar matches the storefront (2026-12-01)
The date-range calendar uses the storefront's exact look so the two products feel alike: a 20px rounded popover with no border and the soft shadow, 12px day cells, 17px days and a 21px month title, and a summary line under a 2px rule in the panel tint. These values are written as numbers here (the admin's own radius and text scale are smaller) on purpose.

## Bookings filters are always shown (2026-12-01)
The Bookings filters no longer fold behind a "Filters" button on a narrow screen: they are always on the page, stacked on a phone, because the owner did not want a button to open them. Active filters still show as chips under the row.

## Appearance: light and dark apart, color harmonies (2026-12-01)
- Each theme has its own five colors (Text, Background, Primary, Secondary, Accent), edited with a Light / Dark switch that also drives the preview. The dark colors are saved as `base_dark`; a theme saved before has none, and the dark set is worked out from the light one (`darkOf`).
- "Start from one color": pick a primary and a color harmony and apply it to both themes. The harmony only moves the accent around the color wheel (monochromatic 0 degrees, analogous +30 with the secondary tint at -20, complementary +180, split complementary +150, triadic +120); background, text and secondary are tints of the primary's hue (C-10), and the dark primary is lightened until it is visible on a dark page. Every generated palette is tested to pass every check in both themes.
- New checks: the brand color against the page and against a card, 3:1 (WCAG 1.4.11). Before, only the brand as text and the text on the brand were measured, so a dark primary could pass at 6:1 as text and still melt into a dark page as a fill. The engine now lifts (or darkens) the brand fill until both checks hold, and the API refuses a theme that fails them.
- Text on a filled color (2026-12-02, set by the owner): the engine prefers white text on the brand and the action color. If white is under 4.5:1 it darkens the fill, keeping its hue, until white passes, as long as the darker fill still holds 3:1 against the page and a card; only when it cannot (a brand that must stay light on a dark page) does it fall back to dark text, lifting the fill if needed. Before, it picked whichever of white and dark had the higher contrast, so a mid-blue got dark text at about 6:1 where white would have been 3.2:1; both are readable, but the owner expects white on a button. A theme saved under the older rule has stale tokens, so the Save colors button is enabled when the stored tokens differ from the ones the engine derives now, and one click regenerates them. The storefront only applies the tokens the back office derives, so it follows.
- The role rows show the weakest of their checks (Primary: text on the brand and the brand against the page); field hints are gone (P-14).

## Which cars a promotion or voucher applies to (2026-12-01)
- "Applies to" has three choices: All cars, Some types of car (any number of the five types, as checkboxes) and Specific cars (a searchable list with checkboxes; the cars chosen show as chips that can be removed one by one, with Clear all). The cars list comes from `GET /admin/promotions/cars`, which needs only a promotion or voucher permission, not a car permission.
- The list says in words what each is for under the name (vouchers) or under the discount (promotions): "All cars", "City car, SUV", "Toyota Agya, Toyota Camry +2". A promotion whose chosen cars were all deleted says "No cars left" and applies to nothing; it never falls back to all cars.
- The two lists differ on purpose: Vouchers have a Code column and Used, no Banner column; Promotions show Regular promotion or Flash sale under the name, a Quota column and the Banner column.

## Types and cars together, and combining (2026-12-01)
- "Applies to" is All cars or Selected types and cars. Selected shows the type checkboxes and the specific-cars picker together, so a promotion can be for SUV, Luxury and one Honda Brio; the cars it matches are the chosen types plus the chosen cars. One of the two is enough.
- Every promotion and voucher has a switch, off by default: "Can be used together with a voucher" on a promotion and "Can be used together with a promotion" on a voucher. They combine only when both say yes; the price is then the promotion first, and the voucher on what is left. If either says no, only the larger of the two applies, as before. The list notes ", with a voucher" or ", with a promotion" under the name.
- The switches stand one above the other, never side by side.

## Save errors

A failed save opens a modal dialog ("Could not save") instead of a banner at the top, so the user sees it where they pressed Save and need not scroll. It names each invalid field and why, built from the API `details` in `src/api/errors.ts`. Load errors of a whole page stay inline. Reason: the feedback must appear at the point of action (I-03, A-05).

A successful save, upload or delete also opens a dialog ("Done") with an OK button, in every create, edit and delete flow, so the result is as hard to miss as a failure.

## Field errors and result dialogs

A failed validation (client or server) shows the message under its field, scrolls the field to the middle and focuses it (F-17); `ApiError.field` and `fields` carry the field names and `src/lib/fieldErrors.ts` maps them to the inputs. A problem with no field of its own opens the "Could not save" dialog. Result dialogs are centered with an icon in a tinted circle, a title, the message and one button (F-18). The voucher code field holds its Generate button in the same row (`.input-row`).

## Settings

One gear icon next to the signed-in account opens Settings. Settings has its own menu: General (business name, address, phone, contact email, then email footer and commission), Booking, Refunds, Appearance, Permissions; each entry shows only for a role that holds its permission. It is a left list on a wide screen. On a phone `/settings` is a list of rows (title, one line of what is inside, a chevron) and each section opens as its own page with a back link, so a growing number of sections never needs sideways scrolling. The sidebar no longer has a Manage group. /appearance and /permissions redirect to the new paths.

## Row menus

Every row of a table that can be changed ends in a ⋮ menu (Edit or View, Delete) built from the shared `RowMenu`; the checkbox bar stays for deleting several at once. The menu column sticks to the right edge so it is visible while a wide table scrolls on a phone. Delete from a row uses the same `ConfirmDelete` dialog and `useSelection` state as the bulk delete, so there is one deletion path (L-08).

## Account area

The account row at the foot of the sidebar is two parts split by a thin vertical line: the profile (avatar, name, role) opens `/profile`, and the gear opens Settings. The profile page changes name and phone (`PATCH /me`) and the password (`POST /me/password`, which signs every session out, so the page signs out after its confirmation). The email is shown but not editable: the API has no email change, which needs a re-verification flow.

## Commission settings

`/settings/commission` has the three default commission settings (rate, flat fee, statement due days) and below them a list of payment methods, each with an MDR % and a commission % (empty commission = the default above). Percentages are typed with at most two decimals and sent as basis points. Rows are a list of labelled fields, not a wide table, so the page never scrolls sideways on a phone.

## Drivers

`/drivers` lists drivers (search by name or license, status filter, pager) with a ⋮ menu per row: Edit (View without `driver.write`) and Switch off or on. There is no delete: the API only switches a driver off, so bookings that used them stay valid. `/drivers/:id` holds the form (name, phone, license) and the Leave panel, which is the same `BlocksPanel` the car page uses for maintenance, given its own words and the driver endpoints.

## Driver details and documents

A driver needs a name, WhatsApp number, 16-digit KTP number, license number, class and expiry, and a photo of the license and of the KTP; the email, a second WhatsApp number, date of birth, address, emergency contact and notes are optional and marked "(optional)". On a new driver the two photos are chosen in the form and uploaded right after the driver is created; if an upload fails the driver stays and the note says which photo is missing. The photos are private: the page loads them through the API with the staff login and shows them as a blob, never from a URL. A driver without every required detail is flagged "Not assigned: details or photos missing" in the list and is not offered for bookings. Delete follows the car pattern (row menu, bulk bar and a "Delete driver" button on the page) and is refused for a driver a booking used.

## Top bar

Below 900px the top bar (menu button, product name, theme switch) is sticky, so the navigation is one tap away at any scroll depth; the drawer and its scrim stay above it, and `scroll-padding-top` keeps anchored and focused fields clear of it. From 900px the sidebar is the navigation and the top bar is hidden.

## Commission statements

`/commission` (permission `commission.read`, in the sidebar) opens with what is not billed yet (a preview up to today and an Issue statement button for `commission.bill`), the commission of this month as three tiles, and the statements with their state: Waiting for payment, Overdue, Paid or Void. `/commission/:id` shows the amounts (commission owed or a credit, the MDR, what the partner keeps) and the ledger lines, and lets a `commission.bill` holder mark it paid with a reference or void it, with a question that says the lines go back to unbilled. Issuing asks for the day to bill up to (not today or later), shows the preview, and names the amount on the button. The money rows reuse the `facts` list of the booking page.

## Dark cards

In the dark theme a card is `#203538` on the `#081215` page, a dark teal (1.47:1, text on it 10.8:1, secondary text 6.4:1, field borders 3.3:1), a panel `#2e4a4f`, hairlines `#34494d`, and `--shadow-card` adds an 8% white top edge, because a dark shadow does not show on a near-black page (D-05). The same values are in the storefront tokens and in the generated dark theme (a card is the background mixed 11% toward white).

## Brand color in the dark theme

The dark brand fill is `#4a90d9` with `#08121f` text on it (5.6:1), not the light theme's `#002e59`, which was 1.06:1 against a card and so vanished on selected days, the current step and the hero band. The new fill is 3.9:1 against a card and 5.7:1 against the page; `brand-text` stays `#8ec2fc` for links and chips.
