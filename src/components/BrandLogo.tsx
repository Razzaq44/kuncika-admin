export function BrandLogo({ name }: { name: string }) {
  if (name.trim().toLowerCase() !== 'kuncika') return <>{name}</>
  return (
    <>
      <span className="visually-hidden">{name}</span>
      <span className="brand-wordmark" aria-hidden="true">
        <span>kunc</span>
        <svg className="brand-key" viewBox="0 0 10 26" focusable="false">
          <rect className="brand-key-head" x="1" y="0" width="8" height="6.5" rx="2.2" />
          <path d="M2 8.5H8V21.5L5 24.5L2 21.5V19.5H5V17H2V14.5H5V12H2Z" fill="currentColor" />
        </svg>
        <span>ka</span>
      </span>
    </>
  )
}
