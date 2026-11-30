import { useEffect, useState } from 'react'

const query = '(min-width: 768px)'

export function useWide(): boolean {
  const read = () => (typeof matchMedia === 'function' ? matchMedia(query).matches : true)
  const [wide, setWide] = useState(read)
  useEffect(() => {
    if (typeof matchMedia !== 'function') return
    const media = matchMedia(query)
    const update = () => setWide(media.matches)
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])
  return wide
}
