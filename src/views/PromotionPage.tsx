import { useEffect, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { ApiError, asApiError } from '../api/errors'
import { createPromotion, getPromotion, removeBannerImage, removePromotionBanner, replacePromotion, setPromotionBanner, uploadBannerImage, type Promotion } from '../api/queries'
import { Alert } from '../components/Alert'
import { Button } from '../components/Button'
import { PromotionSwitch } from '../components/PromotionSwitch'
import { Switch } from '../components/Switch'
import { SelectField, TextAreaField } from '../components/Fields'
import { TextField } from '../components/TextField'
import { fitsBanner, fromLocalInput, imageSize, phaseOf, toLocalInput } from '../lib/promotion'
import { useResource } from '../lib/useResource'
import { usePage } from '../lib/usePage'

type Draft = {
  name: string
  code: string
  discount_type: string
  discount_value: string
  starts_at: string
  ends_at: string
  max_redemptions: string
  min_days: string
  category: string
  status: string
}

const blank: Draft = { name: '', code: '', discount_type: 'percent', discount_value: '', starts_at: '', ends_at: '', max_redemptions: '', min_days: '', category: '', status: 'active' }

const categories = ['city', 'sedan', 'suv', 'mpv', 'luxury']

const invalid = (message: string) => new ApiError(0, 'invalid', message)

function draftOf(promotion: Promotion): Draft {
  return {
    name: promotion.name,
    code: promotion.code ?? '',
    discount_type: promotion.discount_type,
    discount_value: String(promotion.discount_value),
    starts_at: toLocalInput(promotion.starts_at),
    ends_at: toLocalInput(promotion.ends_at),
    max_redemptions: promotion.max_redemptions ? String(promotion.max_redemptions) : '',
    min_days: promotion.min_days ? String(promotion.min_days) : '',
    category: promotion.category ?? '',
    status: promotion.status,
  }
}

function optionalWhole(text: string, label: string): number | undefined {
  const value = text.trim()
  if (value === '') return undefined
  if (!/^\d+$/.test(value) || Number(value) < 1) throw invalid(`${label} must be a whole number of at least 1.`)
  return Number(value)
}

function bodyOf(draft: Draft, carId: string | null) {
  const name = draft.name.trim()
  if (name === '') throw invalid('Enter a name.')
  const value = draft.discount_value.trim()
  if (!/^\d+$/.test(value) || Number(value) < 1) throw invalid('The discount must be a whole number of at least 1.')
  if (draft.discount_type === 'percent' && Number(value) > 100) throw invalid('A percent discount cannot be above 100.')
  const starts = fromLocalInput(draft.starts_at)
  const ends = fromLocalInput(draft.ends_at)
  if (starts && ends && new Date(ends) <= new Date(starts)) throw invalid('The end must be after the start.')
  return {
    name,
    code: draft.code.trim() || undefined,
    discount_type: draft.discount_type as 'percent' | 'fixed',
    discount_value: Number(value),
    starts_at: starts ?? undefined,
    ends_at: ends ?? undefined,
    max_redemptions: optionalWhole(draft.max_redemptions, 'The usage limit'),
    min_days: optionalWhole(draft.min_days, 'The minimum days'),
    car_id: carId ?? undefined,
    category: (draft.category || undefined) as 'city' | 'sedan' | 'suv' | 'mpv' | 'luxury' | undefined,
    status: draft.status as 'active' | 'inactive',
  }
}

export function PromotionPage() {
  const { id } = useParams()
  return id === undefined ? <Editor promotion={null} /> : <Loader id={id} />
}

function Loader({ id }: { id: string }) {
  const { state, reload } = useResource((signal) => getPromotion(id, signal), [id])
  if (state.status === 'loading') return <p role="status">Loading the promotion</p>
  if (state.status === 'error') {
    return (
      <div className="stack">
        <Link className="back-link" to="/promotions">
          Promotions
        </Link>
        <h1>{state.error.status === 404 ? 'Promotion not found' : 'The promotion could not be loaded'}</h1>
        <Alert kind="error">{state.error.message}</Alert>
        {state.error.status !== 404 && (
          <button type="button" className="btn" onClick={reload}>
            Try again
          </button>
        )}
      </div>
    )
  }
  return <Editor key={state.data.data.id} promotion={state.data.data} />
}

function Editor({ promotion: initial }: { promotion: Promotion | null }) {
  usePage(initial ? initial.name : 'New promotion')
  const navigate = useNavigate()
  const location = useLocation()
  const [promotion, setPromotion] = useState<Promotion | null>(initial)
  const [draft, setDraft] = useState<Draft>(initial ? draftOf(initial) : blank)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>((location.state as { notice?: string } | null)?.notice ?? null)
  const set = (name: keyof Draft, value: string) => setDraft({ ...draft, [name]: value })
  const phase = promotion ? phaseOf(promotion) : null

  const save = async (event: FormEvent) => {
    event.preventDefault()
    setNotice(null)
    setProblem(null)
    let body
    try {
      body = bodyOf(draft, promotion?.car_id ?? null)
    } catch (error) {
      setProblem(asApiError(error).message)
      return
    }
    setBusy(true)
    try {
      if (promotion) {
        const result = await replacePromotion(promotion.id, body)
        setPromotion(result.data)
        setDraft(draftOf(result.data))
        setNotice('Promotion saved.')
      } else {
        const result = await createPromotion(body)
        navigate(`/promotions/${result.data.id}`, { replace: true, state: { notice: 'Promotion created. You can add a banner for it below.' } })
      }
    } catch (error) {
      setProblem(asApiError(error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="stack">
      <Link className="back-link" to="/promotions">
        Promotions
      </Link>
      <div className="page-head">
        <h1>{promotion ? promotion.name : 'New promotion'}</h1>
        {promotion && phase && (
          <div className="status-cell">
            <span className={`status status-${phase.tone}`}>{phase.label}</span>
            <PromotionSwitch promotion={promotion} onChange={(next) => { setPromotion(next); setDraft((current) => ({ ...current, status: next.status })) }} onError={setProblem} />
          </div>
        )}
      </div>
      {notice && <Alert kind="success">{notice}</Alert>}
      {problem && <Alert kind="error">{problem}</Alert>}

      <form className="panel stack" onSubmit={save} noValidate>
        <h2>Promotion</h2>
        <div className="form-columns">
          <TextField label="Name" value={draft.name} maxLength={100} onChange={(event) => set('name', event.target.value)} />
          <TextField label="Voucher code (optional)" hint="Leave empty to apply the discount automatically. 3 to 40 letters, digits, hyphens or underscores." value={draft.code} onChange={(event) => set('code', event.target.value)} />
          <SelectField
            label="Discount type"
            value={draft.discount_type}
            onChange={(event) => set('discount_type', event.target.value)}
            options={[
              { value: 'percent', label: 'Percent of the rental' },
              { value: 'fixed', label: 'Fixed amount (Rp)' },
            ]}
          />
          <TextField label={draft.discount_type === 'percent' ? 'Discount (%)' : 'Discount (Rp)'} inputMode="numeric" value={draft.discount_value} onChange={(event) => set('discount_value', event.target.value)} />
          <TextField label="Starts (optional)" type="datetime-local" hint="Empty starts it now." value={draft.starts_at} onChange={(event) => set('starts_at', event.target.value)} />
          <TextField label="Ends (optional)" type="datetime-local" hint="Empty never ends." value={draft.ends_at} onChange={(event) => set('ends_at', event.target.value)} />
          <TextField label="Usage limit (optional)" inputMode="numeric" hint="How many bookings may use it." value={draft.max_redemptions} onChange={(event) => set('max_redemptions', event.target.value)} />
          <TextField label="Minimum days (optional)" inputMode="numeric" hint="The shortest rental it applies to." value={draft.min_days} onChange={(event) => set('min_days', event.target.value)} />
          <SelectField
            label="Applies to"
            value={draft.category}
            disabled={Boolean(promotion?.car_id)}
            onChange={(event) => set('category', event.target.value)}
            options={[{ value: '', label: promotion?.car_id ? 'One specific car' : 'All cars' }, ...categories.map((value) => ({ value, label: `${value.charAt(0).toUpperCase()}${value.slice(1)} cars` }))]}
          />
        </div>
        {!promotion && <Switch name="Switch on right away" checked={draft.status === 'active'} onChange={(next) => set('status', next ? 'active' : 'inactive')} />}
        <div className="save-bar">
          <Link className="btn btn-plain" to="/promotions">
            Cancel
          </Link>
          <Button type="submit" className="btn btn-primary" busy={busy}>
            {promotion ? 'Save promotion' : 'Create promotion'}
          </Button>
        </div>
      </form>

      {promotion ? <BannerPanel promotion={promotion} onChange={setPromotion} /> : <p className="muted">Save the promotion first; then you can add a storefront banner for it.</p>}
    </div>
  )
}

type BannerDraft = { title: string; text: string; link: string; link_label: string; position: string; on: boolean }

function bannerDraft(promotion: Promotion): BannerDraft {
  const banner = promotion.banner
  return { title: banner?.title ?? '', text: banner?.text ?? '', link: banner?.link ?? '', link_label: banner?.link_label ?? '', position: String(banner?.position ?? 0), on: banner ? banner.status === 'active' : true }
}

function BannerPanel({ promotion, onChange }: { promotion: Promotion; onChange: (promotion: Promotion) => void }) {
  const [draft, setDraft] = useState<BannerDraft>(bannerDraft(promotion))
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  useEffect(() => setDraft(bannerDraft(promotion)), [promotion.banner]) // eslint-disable-line react-hooks/exhaustive-deps
  const set = (name: keyof BannerDraft, value: string | boolean) => setDraft({ ...draft, [name]: value })
  const shown = promotion.banner && promotion.banner.status === 'active' && promotion.live

  const save = async (event: FormEvent) => {
    event.preventDefault()
    setNotice(null)
    setProblem(null)
    if (draft.title.trim() === '') {
      setProblem('Enter a headline for the banner.')
      return
    }
    if (!/^\d+$/.test(draft.position.trim())) {
      setProblem('The order must be a whole number, 0 or more.')
      return
    }
    setBusy(true)
    try {
      const result = await setPromotionBanner(promotion.id, { title: draft.title.trim(), text: draft.text.trim(), link: draft.link.trim(), link_label: draft.link_label.trim(), position: Number(draft.position), status: draft.on ? 'active' : 'inactive' })
      onChange(result.data)
      setNotice('Banner saved.')
    } catch (error) {
      setProblem(asApiError(error).message)
    } finally {
      setBusy(false)
    }
  }

  const remove = async () => {
    setNotice(null)
    setProblem(null)
    setBusy(true)
    try {
      await removePromotionBanner(promotion.id)
      onChange({ ...promotion, banner: null })
      setNotice('Banner removed.')
    } catch (error) {
      setProblem(asApiError(error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="panel stack" onSubmit={save} noValidate aria-labelledby="banner-title">
      <h2 id="banner-title">Storefront banner</h2>
      <p className="muted">
        {promotion.banner
          ? shown
            ? 'The banner is showing on the storefront now.'
            : 'The banner is not showing: it needs to be switched on and its promotion to be live.'
          : 'This promotion has no banner. Add one to show it on the storefront while the promotion is live.'}{' '}
        When several banners are showing, the storefront rotates them in the order below.
      </p>
      {notice && <Alert kind="success">{notice}</Alert>}
      {problem && <Alert kind="error">{problem}</Alert>}
      <BannerPreview draft={draft} image={promotion.banner?.image_url ?? null} />
      <ImageField promotion={promotion} onChange={onChange} />
      <div className="banner-grid">
        <div className="form-columns">
          <TextField label="Headline" value={draft.title} maxLength={80} onChange={(event) => set('title', event.target.value)} />
          <TextField label="Order" inputMode="numeric" hint="Lower numbers come first." value={draft.position} onChange={(event) => set('position', event.target.value)} />
          <TextAreaField label="Text (optional)" maxLength={200} value={draft.text} onChange={(event) => set('text', event.target.value)} />
          <div className="stack-small">
            <TextField label="Button link (optional)" hint="A page on the site such as /?category=suv, or an https address." value={draft.link} onChange={(event) => set('link', event.target.value)} />
            <TextField label="Button label (optional)" maxLength={40} value={draft.link_label} onChange={(event) => set('link_label', event.target.value)} />
          </div>
        </div>
      </div>
      <label className="choice">
        <input type="checkbox" checked={draft.on} onChange={(event) => set('on', event.target.checked)} />
        Show this banner on the storefront
      </label>
      <div className="save-bar">
        {promotion.banner && (
          <button type="button" className="btn btn-plain" onClick={remove} disabled={busy}>
            Remove banner
          </button>
        )}
        <Button type="submit" className="btn btn-primary" busy={busy}>
          Save banner
        </Button>
      </div>
    </form>
  )
}

const maxImageBytes = 5 * 1024 * 1024

function ImageField({ promotion, onChange }: { promotion: Promotion; onChange: (promotion: Promotion) => void }) {
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const image = promotion.banner?.image_url ?? null

  const run = async (task: () => Promise<Promotion | null>, done: string) => {
    setNotice(null)
    setProblem(null)
    setBusy(true)
    try {
      const next = await task()
      if (next) onChange(next)
      setNotice(done)
    } catch (error) {
      setProblem(asApiError(error).message)
    } finally {
      setBusy(false)
    }
  }

  const choose = async (file: File | undefined) => {
    if (!file) return
    if (file.type !== 'image/jpeg' && file.type !== 'image/png') {
      setProblem('Choose a JPG or PNG image.')
      return
    }
    if (file.size > maxImageBytes) {
      setProblem('The image must be 5 MB or smaller.')
      return
    }
    const size = await imageSize(file)
    if (size && !fitsBanner(size.width, size.height)) {
      setProblem(`The image must be 16:5 and 1200 to 4000 px wide (1600 × 500 px is the standard). This one is ${size.width} × ${size.height} px.`)
      return
    }
    void run(async () => (await uploadBannerImage(promotion.id, file)).data, 'Image uploaded.')
  }

  return (
    <div className="stack-small">
      <span className="field-label">Banner image</span>
      <p className="muted">Standard size: 1600 × 500 px (16:5), JPG or PNG, up to 5 MB. The image fills the whole banner and the text floats on it, so keep what matters in the middle: phones crop the sides.</p>
      {!promotion.banner && <p className="muted">Save the banner first, then add its image.</p>}
      {promotion.banner && (
        <div className="image-actions">
          <label className="btn file-button">
            {image ? 'Replace image' : 'Choose image'}
            <input
              type="file"
              accept="image/jpeg,image/png"
              disabled={busy}
              onChange={(event) => {
                void choose(event.target.files?.[0])
                event.target.value = ''
              }}
            />
          </label>
          {image && (
            <button type="button" className="btn btn-plain" disabled={busy} onClick={() => void run(async () => { await removeBannerImage(promotion.id); return { ...promotion, banner: promotion.banner ? { ...promotion.banner, image_url: null } : null } }, 'Image removed.')}>
              Remove image
            </button>
          )}
          {busy && <span className="muted" role="status">Working</span>}
        </div>
      )}
      {notice && <Alert kind="success">{notice}</Alert>}
      {problem && <Alert kind="error">{problem}</Alert>}
    </div>
  )
}

function BannerPreview({ draft, image }: { draft: BannerDraft; image: string | null }) {
  return (
    <div className="banner-live" data-image={image ? 'yes' : undefined} role="group" aria-label="Preview of the banner on a wide screen">
      {image && (
        <span className="banner-live-photo">
          <img src={image} alt="The current banner image" />
        </span>
      )}
      <div className="banner-live-text">
        <strong>{draft.title.trim() || 'Headline'}</strong>
        {draft.text.trim() && <span>{draft.text.trim()}</span>}
      </div>
      {draft.link.trim() && <span className="banner-live-button">{draft.link_label.trim() || 'See details'}</span>}
    </div>
  )
}
