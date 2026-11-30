# Back office for the car rental

The staff-facing app for the rental API in `../go-rent`: Vite, React and TypeScript, plain CSS. Customers use `../go-rent-web`.

## What it does today

- Sign in for `admin`, `management` and `superadmin` accounts (a customer account is refused) and an overview that lists what the signed-in role may do.
- **Bookings** (permission `booking.read`): a list with search, status, date range and "needs a manual refund" filters, paging, and a detail page. From the detail page, depending on the booking's status and the role's permissions: record a pickup or a return (with the late fee shown before it is saved), complete a booking, cancel it (with an optional refund amount for roles that may override it), and record a manual refund for a late payment.
- **Promotions** (permission `promotion.manage`, the superadmin only): a paged list with search and status filters, an on/off switch per row, create and edit forms with the banner and its 16:5 image, and delete for one or several promotions at once (a promotion that bookings used is kept; switch it off instead).
- **Settings** (permission `settings.manage`, the superadmin only): the business settings the API exposes, grouped, with each default and range, saved together.

Cars, drivers, promotions, reports and commission are added one area at a time; see `DESIGN.md` for the rules.

## Run it

```
npm install
npm run dev        # http://localhost:5174, proxies /api to http://localhost:8080
npm test
npm run typecheck
```

Start the API first (see the API README), then create a staff account:

```
go run ./cmd/createuser -email admin@example.com -name "Admin" -role admin
```

`API_URL` changes where the dev server proxies `/api`.

## API types

`npm run api:types` regenerates `src/api/schema.d.ts` from `../go-rent/api/docs/openapi.yaml` (or `OPENAPI_PATH`). `.api-version` pins the API commit the types were generated from.
