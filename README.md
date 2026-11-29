# Back office for the car rental

The staff-facing app for the rental API in `../go-rent`: Vite, React and TypeScript, plain CSS. Customers use `../go-rent-web`.

## What it does today

Sign in for `admin`, `management` and `superadmin` accounts (a customer account is refused) and an overview that lists what the signed-in role may do. Bookings, cars, drivers, promotions, reports, commission and settings are added one area at a time; see `DESIGN.md` for the rules.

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
