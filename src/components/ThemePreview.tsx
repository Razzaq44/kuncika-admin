import type { CSSProperties } from 'react'
import { tokenNames, type Tokens } from '../lib/palette'

export function ThemePreview({ tokens }: { tokens: Tokens }) {
  const style = Object.fromEntries(tokenNames.map((name) => [`--${name}`, tokens[name]])) as CSSProperties
  return (
    <div className="pv" style={style} role="img" aria-label="A preview of the storefront with these colors">
      <div className="pv-header">
        <strong>Go Rent</strong>
        <span>Cars</span>
        <span>Help</span>
        <span className="pv-signin">Sign in</span>
      </div>
      <div className="pv-banner">
        <h4>Welcome: 10% off your first trip</h4>
        <p>Use code WELCOME10 at checkout.</p>
        <span className="pv-dots">
          <i />
          <i />
        </span>
      </div>
      <div className="pv-search">
        <span className="pv-field">Self-drive</span>
        <span className="pv-field">12 Dec 2026</span>
        <span className="pv-field">15 Dec 2026</span>
        <span className="pv-cta">Search cars</span>
      </div>
      <div className="pv-chips">
        <b>All types</b>
        <i>City car (5)</i>
        <i>MPV (19)</i>
      </div>
      <div className="pv-body">
        <div className="pv-panel">
          <p>Filters</p>
          <span className="pv-field">Any transmission</span>
          <span className="pv-cta">Apply filters</span>
        </div>
        <div className="pv-card">
          <div className="pv-photo" />
          <h5>Daihatsu Ayla 2023</h5>
          <p className="pv-muted">City car · 5 seats · Manual</p>
          <p className="pv-price">Rp 280.000 / day</p>
          <span className="pv-secondary">View car</span>
          <span className="pv-link">Questions about renting?</span>
        </div>
      </div>
      <div className="pv-footer">Prices are in Indonesian rupiah. Times are in WIB.</div>
    </div>
  )
}
