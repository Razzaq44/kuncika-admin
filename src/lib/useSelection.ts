import { useEffect, useRef, useState } from 'react'

export function useSelection<T extends { id: string }>(rows: T[]) {
  const [selected, setSelected] = useState<string[]>([])
  const allBox = useRef<HTMLInputElement>(null)
  const allSelected = rows.length > 0 && rows.every((row) => selected.includes(row.id))
  useEffect(() => {
    if (allBox.current) allBox.current.indeterminate = selected.length > 0 && !allSelected
  }, [selected, allSelected])
  return {
    selected,
    setSelected,
    allBox,
    allSelected,
    chosen: rows.filter((row) => selected.includes(row.id)),
    toggle: (id: string) => setSelected((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id])),
    toggleAll: () => setSelected(allSelected ? [] : rows.map((row) => row.id)),
  }
}
