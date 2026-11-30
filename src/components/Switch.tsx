type Props = { name: string; checked: boolean; onChange: (next: boolean) => void; disabled?: boolean }

export function Switch({ name, checked, onChange, disabled = false }: Props) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={name} className="switch" disabled={disabled} onClick={() => onChange(!checked)}>
      <span className="switch-track" aria-hidden="true">
        <span className="switch-thumb" />
      </span>
      <span aria-hidden="true">{checked ? 'On' : 'Off'}</span>
    </button>
  )
}
