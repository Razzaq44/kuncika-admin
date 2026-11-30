type Props = { name: string; checked: boolean; onChange: (next: boolean) => void; disabled?: boolean; labels?: [string, string] }

export function Switch({ name, checked, onChange, disabled = false, labels = ['On', 'Off'] }: Props) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={name} className="switch" disabled={disabled} onClick={() => onChange(!checked)}>
      <span className="switch-track" aria-hidden="true">
        <span className="switch-thumb" />
      </span>
      <span aria-hidden="true">{checked ? labels[0] : labels[1]}</span>
    </button>
  )
}
