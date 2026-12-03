import { useEffect, useRef, useState } from 'react'
import { DayPicker } from 'react-day-picker'
import { formatDate, formatDays } from '../lib/format'
import { TextField } from './TextField'

type Props = {
  startLabel: string
  endLabel: string
  start: string
  end: string
  startError?: string
  hideLabels?: boolean
  onStart: (value: string) => void
  onEnd: (value: string) => void
  onPick: (start: string, end: string) => void
}

const finePointer = () => typeof matchMedia === 'function' && matchMedia('(pointer: fine)').matches
const wideScreen = () => typeof matchMedia !== 'function' || matchMedia('(min-width: 760px)').matches

function toDate(iso: string): Date | undefined {
  if (!iso) return undefined
  const [year, month, day] = iso.split('-').map(Number)
  return new Date(year, month - 1, day)
}

function toIso(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function daysBetween(start: string, end: string): number {
  return Math.round(((toDate(end) as Date).getTime() - (toDate(start) as Date).getTime()) / 86400000)
}

export function DateRangeFields({ startLabel, endLabel, start, end, startError, hideLabels, onStart, onEnd, onPick }: Props) {
  const box = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const [phase, setPhase] = useState<'start' | 'end'>('start')

  useEffect(() => {
    if (!open) return
    const outside = (event: Event) => {
      const target = event.target as Element
      if (box.current && !box.current.contains(target) && !target.closest?.('.date-wrap')) setOpen(false)
    }
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('keydown', escape)
    }
  }, [open])

  const show = (field: 'start' | 'end') => {
    if (!finePointer()) return
    setPhase(field === 'end' && start ? 'end' : 'start')
    setOpen(true)
  }

  const pick = (date: Date) => {
    const iso = toIso(date)
    if (phase === 'end' && start && iso > start) {
      onPick(start, iso)
      setOpen(false)
      return
    }
    onPick(iso, end > iso ? end : '')
    setPhase('end')
  }

  const from = toDate(start)
  const to = toDate(end)
  const summary = start && end && end > start ? `${formatDate(start)} to ${formatDate(end)} (${formatDays(daysBetween(start, end))}, the last day not included)` : phase === 'end' && start ? 'Now pick the last day' : 'Pick the first day'

  return (
    <>
      <TextField label={startLabel} hideLabel={hideLabels} type="date" value={start} error={startError} onChange={(event) => onStart(event.target.value)} onClick={() => show('start')} onKeyDown={(event) => event.altKey && event.key === 'ArrowDown' && show('start')} />
      <TextField label={endLabel} hideLabel={hideLabels} type="date" value={end} min={start || undefined} onChange={(event) => onEnd(event.target.value)} onClick={() => show('end')} onKeyDown={(event) => event.altKey && event.key === 'ArrowDown' && show('end')} />
      {open && (
        <div ref={box} className="datepop" role="dialog" aria-label="Choose the dates">
          <DayPicker
            mode="range"
            weekStartsOn={1}
            numberOfMonths={wideScreen() ? 2 : 1}
            defaultMonth={from ?? new Date()}
            selected={from ? { from, to } : undefined}
            disabled={phase === 'end' && start ? (date: Date) => toIso(date) <= start : undefined}
            onDayClick={pick}
            fixedWeeks
          />
          <p className="datepop-foot" role="status">
            {summary}
          </p>
        </div>
      )}
    </>
  )
}

export function DateTimeField({ label, name, value, error, defaultTime = '00:00', onChange }: { label: string; name: string; value: string; error?: string; defaultTime?: string; onChange: (value: string) => void }) {
  const box = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const [datePart, timePart = ''] = value.split('T')
  const selected = toDate(datePart)
  const time = timePart.slice(0, 5)

  useEffect(() => {
    if (!open) return
    const outside = (event: Event) => {
      const target = event.target as Element
      if (box.current && !box.current.contains(target) && !target.closest?.('.date-wrap')) setOpen(false)
    }
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('keydown', escape)
    }
  }, [open])

  const openPicker = () => {
    if (finePointer()) setOpen(true)
  }

  return (
    <div className="date-field">
      <TextField
        label={label}
        name={name}
        type="datetime-local"
        value={value}
        error={error}
        onChange={(event) => onChange(event.target.value)}
        onClick={(event) => {
          if (!finePointer()) return
          event.preventDefault()
          openPicker()
        }}
        onKeyDown={(event) => event.altKey && event.key === 'ArrowDown' && openPicker()}
      />
      {open && (
        <div ref={box} className="datepop" role="dialog" aria-label={label}>
          <DayPicker
            mode="single"
            weekStartsOn={1}
            defaultMonth={selected ?? new Date()}
            selected={selected}
            onSelect={(date) => {
              if (!date) return
              onChange(`${toIso(date)}T${time || defaultTime}`)
            }}
          />
          <div className="datepop-foot actions">
            <TextField
              label="Time"
              type="time"
              value={time || defaultTime}
              onChange={(event) => onChange(`${datePart || toIso(new Date())}T${event.target.value || defaultTime}`)}
            />
            <button type="button" className="btn btn-primary" onClick={() => setOpen(false)}>
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
