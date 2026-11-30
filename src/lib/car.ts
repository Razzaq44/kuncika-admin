export const categoryLabels: Record<string, string> = { city: 'City car', sedan: 'Sedan', suv: 'SUV', mpv: 'MPV', luxury: 'Luxury' }

export const transmissionLabels: Record<string, string> = { manual: 'Manual', automatic: 'Automatic' }

export const fuelLabels: Record<string, string> = { petrol: 'Petrol', diesel: 'Diesel', electric: 'Electric', hybrid: 'Hybrid' }

export const optionsOf = (labels: Record<string, string>) => Object.entries(labels).map(([value, label]) => ({ value, label }))
