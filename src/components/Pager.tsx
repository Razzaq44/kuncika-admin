type Props = { page: number; perPage: number; total: number; onPage: (page: number) => void }

export function Pager({ page, perPage, total, onPage }: Props) {
  const pages = Math.max(1, Math.ceil(total / perPage))
  if (pages === 1) return null
  return (
    <nav className="pager" aria-label="Pages">
      <div className="pager-slot">
        {page > 1 && (
          <button type="button" className="btn pager-step" aria-label="Previous page" title="Previous page" onClick={() => onPage(page - 1)}>
            <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
              <path d="M15 6l-6 6 6 6" />
            </svg>
          </button>
        )}
      </div>
      <ol className="pager-list">
        {pageItems(page, pages).map((item, index) =>
          item === 'gap' ? (
            <li key={`gap-${index}`} className="pager-gap" aria-hidden="true">
              …
            </li>
          ) : (
            <li key={item}>
              <button type="button" className="btn pager-page" aria-current={item === page ? 'page' : undefined} aria-label={`Page ${item}`} onClick={() => onPage(item)}>
                {item}
              </button>
            </li>
          ),
        )}
      </ol>
      <div className="pager-slot">
        {page < pages && (
          <button type="button" className="btn pager-step" aria-label="Next page" title="Next page" onClick={() => onPage(page + 1)}>
            <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
              <path d="M9 6l6 6-6 6" />
            </svg>
          </button>
        )}
      </div>
    </nav>
  )
}

export function pageItems(page: number, pages: number): (number | 'gap')[] {
  if (pages <= 7) return Array.from({ length: pages }, (_, index) => index + 1)
  if (page <= 4) return [1, 2, 3, 4, 5, 'gap', pages]
  if (page >= pages - 3) return [1, 'gap', pages - 4, pages - 3, pages - 2, pages - 1, pages]
  return [1, 'gap', page - 1, page, page + 1, 'gap', pages]
}
