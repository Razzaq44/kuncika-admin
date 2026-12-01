import { useEffect, useState } from 'react'
import { searchPromotionCars, type PromotionCar } from '../api/queries'
import { categoryLabels } from '../lib/car'
import { useResource } from '../lib/useResource'
import { ActiveFilters } from './ActiveFilters'
import { SelectField } from './Fields'
import { TextField } from './TextField'

export type Scope = 'all' | 'selected'

type Props = {
  scope: Scope
  categories: string[]
  cars: PromotionCar[]
  onScope: (scope: Scope) => void
  onCategories: (categories: string[]) => void
  onCars: (cars: PromotionCar[]) => void
}

export function ScopePicker({ scope, categories, cars, onScope, onCategories, onCars }: Props) {
  const [typed, setTyped] = useState('')
  const [query, setQuery] = useState('')
  useEffect(() => {
    const timer = setTimeout(() => setQuery(typed.trim()), 300)
    return () => clearTimeout(timer)
  }, [typed])
  const { state } = useResource((signal) => (scope === 'selected' ? searchPromotionCars(query, signal) : Promise.resolve(null)), [scope, query])
  const chosen = new Set(cars.map((car) => car.id))
  const toggleCar = (car: PromotionCar) => onCars(chosen.has(car.id) ? cars.filter((item) => item.id !== car.id) : [...cars, car])
  const toggleType = (value: string) => onCategories(categories.includes(value) ? categories.filter((item) => item !== value) : [...categories, value])

  return (
    <div className="scope-picker stack">
      <SelectField
        label="Applies to"
        value={scope}
        onChange={(event) => onScope(event.target.value as Scope)}
        options={[
          { value: 'all', label: 'All cars' },
          { value: 'selected', label: 'Selected types and cars' },
        ]}
      />
      {scope === 'selected' && (
        <div className="field" role="group" aria-labelledby="scope-types">
          <span id="scope-types" className="field-label">
            Types
          </span>
          <div className="scope-types">
            {Object.entries(categoryLabels).map(([value, label]) => (
              <label key={value} className="choice">
                <input type="checkbox" checked={categories.includes(value)} onChange={() => toggleType(value)} />
                {label}
              </label>
            ))}
          </div>
        </div>
      )}
      {scope === 'selected' && (
        <>
          <ActiveFilters items={cars.map((car) => ({ label: car.name, onRemove: () => toggleCar(car) }))} onClear={() => onCars([])} noun="car" groupLabel="Chosen cars" />
          <TextField label="Add specific cars" type="search" value={typed} onChange={(event) => setTyped(event.target.value)} />
          <div className="scope-cars" role="group" aria-label="Cars to choose from">
            {state.status === 'loading' && <p className="muted">Loading the cars</p>}
            {state.status === 'error' && <p role="alert">{state.error.message}</p>}
            {state.status === 'ready' && state.data && state.data.data.length === 0 && <p className="muted">No car matches.</p>}
            {state.status === 'ready' &&
              state.data &&
              state.data.data.map((car) => (
                <label key={car.id} className="choice">
                  <input type="checkbox" checked={chosen.has(car.id)} onChange={() => toggleCar(car)} />
                  <span>
                    {car.name}
                    <span className="sub mono">{car.plate_number}</span>
                  </span>
                </label>
              ))}
          </div>
        </>
      )}
    </div>
  )
}
