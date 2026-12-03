import { useEffect, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { ApiError, asApiError } from '../api/errors'
import { createPromotion, getPromotion, removeBannerImage, removePromotionBanner, replacePromotion, setPromotionBanner, uploadBannerImage, type Promotion, type PromotionCar } from '../api/queries'
import { Alert } from '../components/Alert'
import { NoticeDialog } from '../components/NoticeDialog'
import { ErrorDialog } from '../components/ErrorDialog'
import { Button } from '../components/Button'
import { PromotionSwitch } from '../components/PromotionSwitch'
import { ScopePicker, type Scope } from '../components/ScopePicker'
import { kindWords, type Kind } from './PromotionsPage'
import { Switch } from '../components/Switch'
import { DateTimeField } from '../components/DateRange'
import { SelectField, TextAreaField } from '../components/Fields'
import { TextField } from '../components/TextField'
import { fitsBanner, fromLocalInput, imageSize, phaseOf, toLocalInput } from '../lib/promotion'
import { fieldErrorsOf, focusInvalid } from '../lib/fieldErrors'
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
  scope: Scope
  categories: string[]
  cars: PromotionCar[]
  status: string
  flash_sale: boolean
  combinable: boolean
}

const blank: Draft = { name: '', code: '', discount_type: 'percent', discount_value: '', starts_at: '', ends_at: '', max_redemptions: '', min_days: '', scope: 'all', categories: [], cars: [], status: 'active', flash_sale: false, combinable: false }

const invalid = (message: string, field?: string) => new ApiError(0, 'invalid', message, field)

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
    scope: promotion.scope,
    categories: [...promotion.categories],
    cars: [...promotion.cars],
    status: promotion.status,
    flash_sale: promotion.flash_sale,
    combinable: promotion.combinable,
  }
}

function optionalWhole(text: string, label: string, field: string): number | undefined {
  const value = text.trim()
  if (value === '') return undefined
  if (!/^\d+$/.test(value) || Number(value) < 1) throw invalid(`${label} must be a whole number of at least 1.`, field)
  return Number(value)
}

function bodyOf(draft: Draft, kind: Kind) {
  const name = draft.name.trim()
  if (name === '') throw invalid('Enter a name.', 'name')
  const code = draft.code.trim()
  if (kind === 'voucher' && code === '') throw invalid('Enter the voucher code.', 'code')
  const flash = kind === 'promotion' && draft.flash_sale
  if (flash && draft.ends_at === '') throw invalid('A flash sale needs an end time.', 'ends_at')
  if (flash && draft.max_redemptions.trim() === '') throw invalid('A flash sale needs a quota.', 'max_redemptions')
  if (draft.scope === 'selected' && draft.categories.length === 0 && draft.cars.length === 0) throw invalid('Choose at least one type or one car.')
  const value = draft.discount_value.trim()
  if (!/^\d+$/.test(value) || Number(value) < 1) throw invalid('The discount must be a whole number of at least 1.', 'discount_value')
  if (draft.discount_type === 'percent' && Number(value) > 100) throw invalid('A percent discount cannot be above 100.', 'discount_value')
  const starts = fromLocalInput(draft.starts_at)
  const ends = fromLocalInput(draft.ends_at)
  if (starts && ends && new Date(ends) <= new Date(starts)) throw invalid('The end must be after the start.', 'ends_at')
  return {
    name,
    code: kind === 'voucher' ? code : undefined,
    discount_type: draft.discount_type as 'percent' | 'fixed',
    discount_value: Number(value),
    starts_at: starts ?? undefined,
    ends_at: ends ?? undefined,
    max_redemptions: optionalWhole(draft.max_redemptions, 'The usage limit', 'max_redemptions'),
    min_days: optionalWhole(draft.min_days, 'The minimum days', 'min_days'),
    scope: draft.scope,
    categories: draft.scope === 'selected' && draft.categories.length > 0 ? (draft.categories as ('city' | 'sedan' | 'suv' | 'mpv' | 'luxury')[]) : undefined,
    car_ids: draft.scope === 'selected' && draft.cars.length > 0 ? draft.cars.map((car) => car.id) : undefined,
    status: draft.status as 'active' | 'inactive',
    flash_sale: flash,
    combinable: draft.combinable,
  }
}

export function PromotionPage({ kind = 'promotion' }: { kind?: Kind }) {
  const { id } = useParams()
  return id === undefined ? <Editor promotion={null} kind={kind} /> : <Loader id={id} kind={kind} />
}

function Loader({ id, kind }: { id: string; kind: Kind }) {
  const words = kindWords[kind]
  const { state, reload } = useResource((signal) => getPromotion(id, signal), [id])
  if (state.status === 'loading') return <p role="status">Loading the {words.one}</p>
  if (state.status === 'error') {
    return (
      <div className="stack">
        <Link className="back-link" to={words.base}>
          {words.title}
        </Link>
        <h1>{state.error.status === 404 ? `${words.one.charAt(0).toUpperCase()}${words.one.slice(1)} not found` : `The ${words.one} could not be loaded`}</h1>
        <Alert kind="error">{state.error.message}</Alert>
        {state.error.status !== 404 && (
          <button type="button" className="btn" onClick={reload}>
            Try again
          </button>
        )}
      </div>
    )
  }
  return <Editor key={state.data.data.id} promotion={state.data.data} kind={kind} />
}

function Editor({ promotion: initial, kind }: { promotion: Promotion | null; kind: Kind }) {
  const words = kindWords[kind]
  usePage(initial ? initial.name : words.create)
  const navigate = useNavigate()
  const location = useLocation()
  const [promotion, setPromotion] = useState<Promotion | null>(initial)
  const [draft, setDraft] = useState<Draft>(initial ? draftOf(initial) : blank)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [notice, setNotice] = useState<string | null>((location.state as { notice?: string } | null)?.notice ?? null)
  const set = (name: keyof Draft, value: string) => {
    setDraft({ ...draft, [name]: value })
    if (fieldErrors[name]) setFieldErrors({ ...fieldErrors, [name]: '' })
  }
  const phase = promotion ? phaseOf(promotion) : null

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget
    setNotice(null)
    setProblem(null)
    setFieldErrors({})
    const fail = (error: unknown) => {
      const found = asApiError(error)
      const inline = fieldErrorsOf(form, found)
      if (Object.keys(inline).length === 0) return setProblem(found.message)
      setFieldErrors(inline)
      focusInvalid(form)
    }
    let body
    try {
      body = bodyOf(draft, kind)
    } catch (error) {
      fail(error)
      return
    }
    setBusy(true)
    try {
      if (promotion) {
        const result = await replacePromotion(promotion.id, body)
        setPromotion(result.data)
        setDraft(draftOf(result.data))
        setNotice(`${words.one.charAt(0).toUpperCase()}${words.one.slice(1)} saved.`)
      } else {
        const result = await createPromotion(body)
        navigate(`${words.base}/${result.data.id}`, { replace: true, state: { notice: `${words.one.charAt(0).toUpperCase()}${words.one.slice(1)} created. You can add a banner for it below.` } })
      }
    } catch (error) {
      fail(error)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="stack">
      <Link className="back-link" to={words.base}>
        {words.title}
      </Link>
      <div className="page-head">
        <h1>{promotion ? promotion.name : words.create}</h1>
        {promotion && phase && (
          <div className="status-cell">
            {phase.label !== 'Live' && phase.label !== 'Inactive' && <span className={`status status-${phase.tone}`}>{phase.label}</span>}
            <PromotionSwitch promotion={promotion} onChange={(next) => { setPromotion(next); setDraft((current) => ({ ...current, status: next.status })) }} onError={setProblem} />
          </div>
        )}
      </div>
      <NoticeDialog message={notice} onClose={() => setNotice(null)} />
      <ErrorDialog message={problem} onClose={() => setProblem(null)} />

      <form className="panel stack" onSubmit={save} noValidate>
        <h2>{kind === 'voucher' ? 'Voucher' : 'Promotion'}</h2>
        <div className="switch-list">
          {kind === 'promotion' && <Switch name="Flash sale" labels={['Flash sale', 'Regular promotion']} checked={draft.flash_sale} onChange={(next) => setDraft({ ...draft, flash_sale: next })} />}
          <Switch
            name={kind === 'voucher' ? 'Use together with a promotion' : 'Use together with a voucher'}
            labels={kind === 'voucher' ? ['Can be used together with a promotion', 'Not together with a promotion'] : ['Can be used together with a voucher', 'Not together with a voucher']}
            checked={draft.combinable}
            onChange={(next) => setDraft({ ...draft, combinable: next })}
          />
        </div>
        <div className="form-columns">
          <TextField label="Name" name="name" error={fieldErrors.name || undefined} value={draft.name} maxLength={100} onChange={(event) => set('name', event.target.value)} />
          {kind === 'voucher' && (
            <TextField
              label="Voucher code"
              name="code"
              error={fieldErrors.code || undefined}
              value={draft.code}
              maxLength={40}
              hint="3 to 40 letters, digits, hyphens or underscores."
              onChange={(event) => set('code', event.target.value)}
              action={
                <button type="button" className="btn" onClick={() => set('code', generateCode())}>
                  Generate
                </button>
              }
            />
          )}
          <SelectField
            label="Discount type"
            value={draft.discount_type}
            onChange={(event) => set('discount_type', event.target.value)}
            options={[
              { value: 'percent', label: 'Percent of the rental' },
              { value: 'fixed', label: 'Fixed amount (Rp)' },
            ]}
          />
          <TextField label={draft.discount_type === 'percent' ? 'Discount (%)' : 'Discount (Rp)'} name="discount_value" error={fieldErrors.discount_value || undefined} inputMode="numeric" value={draft.discount_value} onChange={(event) => set('discount_value', event.target.value)} />
          <DateTimeField label="Starts (optional)" name="starts_at" error={fieldErrors.starts_at || undefined} value={draft.starts_at} defaultTime="00:00" onChange={(value) => set('starts_at', value)} />
          <DateTimeField label={draft.flash_sale ? 'Ends' : 'Ends (optional)'} name="ends_at" error={fieldErrors.ends_at || undefined} value={draft.ends_at} defaultTime="23:59" onChange={(value) => set('ends_at', value)} />
          <TextField label={draft.flash_sale ? 'Quota (bookings)' : 'Usage limit (optional)'} name="max_redemptions" error={fieldErrors.max_redemptions || undefined} inputMode="numeric" value={draft.max_redemptions} onChange={(event) => set('max_redemptions', event.target.value)} />
          <TextField label="Minimum days (optional)" name="min_days" error={fieldErrors.min_days || undefined} inputMode="numeric" value={draft.min_days} onChange={(event) => set('min_days', event.target.value)} />
          <ScopePicker scope={draft.scope} categories={draft.categories} cars={draft.cars} onScope={(scope) => setDraft({ ...draft, scope })} onCategories={(categories) => setDraft({ ...draft, categories })} onCars={(cars) => setDraft({ ...draft, cars })} />
        </div>
        {!promotion && <Switch name="Switch on right away" labels={['Active right away', 'Inactive until switched on']} checked={draft.status === 'active'} onChange={(next) => set('status', next ? 'active' : 'inactive')} />}
        <div className="save-bar">
          <Link className="btn btn-plain" to={words.base}>
            Cancel
          </Link>
          <Button type="submit" className="btn btn-primary" busy={busy}>
            {promotion ? `Save ${words.one}` : `Create ${words.one}`}
          </Button>
        </div>
      </form>

      {promotion ? <BannerPanel promotion={promotion} onChange={setPromotion} /> : <p className="muted">Save the {words.one} first; then you can add a storefront banner for it.</p>}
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
      <NoticeDialog message={notice} onClose={() => setNotice(null)} />
      <ErrorDialog message={problem} onClose={() => setProblem(null)} />
      <BannerPreview draft={draft} image={promotion.banner?.image_url ?? null} />
      <ImageField promotion={promotion} onChange={onChange} />
      <div className="banner-grid">
        <div className="form-columns">
          <TextField label="Headline" value={draft.title} maxLength={80} onChange={(event) => set('title', event.target.value)} />
          <TextField label="Order" inputMode="numeric" hint="Lower numbers come first." value={draft.position} onChange={(event) => set('position', event.target.value)} />
        </div>
        <div className="form-columns">
          <TextField label="Button label (optional)" maxLength={40} value={draft.link_label} onChange={(event) => set('link_label', event.target.value)} />
          <TextField label="Button link (optional)" hint="A page on the site such as /?category=suv, or an https address." value={draft.link} onChange={(event) => set('link', event.target.value)} />
        </div>
        <TextAreaField label="Text (optional)" maxLength={200} value={draft.text} onChange={(event) => set('text', event.target.value)} />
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
      <NoticeDialog message={notice} onClose={() => setNotice(null)} />
      <ErrorDialog message={problem} onClose={() => setProblem(null)} />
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

function generateCode(): string {
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  const random = crypto.getRandomValues(new Uint32Array(8))
  return Array.from(random, (value) => letters[value % letters.length]).join('')
}
