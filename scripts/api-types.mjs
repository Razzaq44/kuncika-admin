import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'

const contract = process.env.OPENAPI_PATH ?? '../go-rent/api/docs/openapi.yaml'

if (!existsSync(contract)) {
  console.error(`The API contract is not at ${contract}. Clone the API repository next to this one, or set OPENAPI_PATH to its openapi.yaml.`)
  process.exit(1)
}

const run = spawnSync('npx', ['openapi-typescript', contract, '-o', 'src/api/schema.d.ts'], { stdio: 'inherit', shell: true })
process.exit(run.status ?? 1)
