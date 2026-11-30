import { useEffect, useState } from 'react'

export function useWide(minWidth = 768): boolean {
  const query = `(min-width: ${minWidth}px)`
  const read = () => (typeof matchMedia === 'function' ? matchMedia(query).matches : true)
  const [wide, setWide] = useState(read)
  useEffect(() => {
    if (typeof matchMedia !== 'function') return
    const media = matchMedia(query)
    const update = () => setWide(media.matches)
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [query])
  return wide
}
