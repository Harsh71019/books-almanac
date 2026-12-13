import { useEffect, useMemo, useState } from 'react';
import { AppShell } from '@/components/layout/AppShell';
import { CoverImage } from '@/components/books/CoverImage';
import { BookDetail } from '@/features/books/BookDetail';
import { GoalRing } from '@/components/ui/GoalRing';
import { Rating } from '@/components/ui/Rating';
import { useYear } from '@/features/year/YearContext';
import {
  useAddPlanItem,
  useBook,
  useBooks,
  useMetaSearch,
  useRemovePlanItem,
  useUpdatePlanItem,
  useUpsertYearPlan,
  useYearPlan
} from '@/lib/queries';
import type {
  Book,
  MetaCandidate,
  PlanBucket,
  PlanItem,
  PlanItemStatus
} from '@/lib/types';

const CURRENT_YEAR = new Date().getFullYear();

const cardStyle: React.CSSProperties = {
  background: '#f4ecdc',
  border: '1px solid #ddcfb0',
  borderRadius: 12,
  padding: '22px 24px'
};

const inputStyle: React.CSSProperties = {
  fontFamily: "'Spline Sans', sans-serif",
  fontSize: 14,
  padding: '10px 13px',
  border: '1px solid #d3c3a1',
  borderRadius: 8,
  background: '#f6efe1',
  color: '#221b13',
  outline: 'none'
};

const btnPrimary: React.CSSProperties = {
  padding: '10px 18px',
  border: 'none',
  borderRadius: 8,
  background: '#221b13',
  color: '#f3ecdf',
  fontFamily: "'Spline Sans', sans-serif",
  fontSize: 13.5,
  fontWeight: 500,
  cursor: 'pointer'
};

const btnGhost: React.CSSProperties = {
  padding: '8px 13px',
  border: '1px solid #d3c3a1',
  borderRadius: 8,
  background: 'transparent',
  color: '#6b5e47',
  fontFamily: "'Spline Sans', sans-serif",
  fontSize: 12.5,
  cursor: 'pointer'
};

const STATUS_LABELS: Record<PlanItemStatus, string> = {
  planned: 'Planned',
  reading: 'Reading',
  read: 'Finished'
};

function LinkedBookDrawer({ bookId, onClose }: { bookId: string; onClose: () => void }) {
  const { data: book } = useBook(bookId);
  if (!book) return null;
  return <BookDetail book={book} open onClose={onClose} />;
}

function PlanItemCard({
  item,
  busy,
  onUpdate,
  onRemove,
  onOpenBook
}: {
  item: PlanItem;
  busy: boolean;
  onUpdate: (payload: {
    status?: PlanItemStatus;
    currentPage?: number | null;
    pageCount?: number | null;
    bucket?: PlanBucket;
    rating?: number | null;
  }) => void;
  onRemove: () => void;
  onOpenBook: (bookId: string) => void;
}) {
  const [pageInput, setPageInput] = useState('');
  const [totalPagesInput, setTotalPagesInput] = useState('');

  const pageCount = item.pageCount;
  const currentPage = item.currentPage ?? 0;
  const pct =
    item.status === 'read'
      ? 100
      : pageCount && pageCount > 0
        ? Math.min(100, Math.round((currentPage / pageCount) * 100))
        : 0;

  const commitPage = (next: number) => {
    const clamped = pageCount ? Math.max(0, Math.min(pageCount, next)) : Math.max(0, next);
    onUpdate({ currentPage: clamped });
    setPageInput('');
  };

  const commitTotalPages = () => {
    const parsed = parseInt(totalPagesInput, 10);
    if (!parsed || parsed < 1) return;
    onUpdate({ pageCount: parsed });
    setTotalPagesInput('');
  };

  return (
    <div
      style={{
        background: '#f4ecdc',
        border: '1px solid #ddcfb0',
        borderRadius: 12,
        padding: '18px 20px',
        display: 'flex',
        gap: 18,
        alignItems: 'flex-start',
        flexWrap: 'wrap'
      }}
    >
      {/* Cover */}
      <div
        onClick={() => item.bookId && onOpenBook(item.bookId)}
        style={{
          width: 72,
          height: 108,
          borderRadius: 4,
          overflow: 'hidden',
          flexShrink: 0,
          boxShadow: '0 10px 18px -10px rgba(45,28,8,.55)',
          cursor: item.bookId ? 'pointer' : 'default'
        }}
      >
        <CoverImage
          src={item.coverUrl}
          title={item.title}
          genre={item.genres[0]}
          className="w-full h-full"
        />
      </div>

      {/* Main content */}
      <div style={{ flex: '1 1 260px', minWidth: 0 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, flexWrap: 'wrap' }}>
          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <h3
                onClick={() => item.bookId && onOpenBook(item.bookId)}
                style={{
                  fontFamily: "'Newsreader', serif",
                  fontSize: 21,
                  lineHeight: 1.15,
                  color: '#221b13',
                  margin: 0,
                  cursor: item.bookId ? 'pointer' : 'default'
                }}
              >
                {item.title}
              </h3>
              {item.recommendedBy && (
                <span
                  style={{
                    fontSize: 10,
                    letterSpacing: '.08em',
                    textTransform: 'uppercase',
                    padding: '2px 8px',
                    borderRadius: 20,
                    background: 'rgba(177,85,57,.12)',
                    color: '#b15539',
                    fontWeight: 600
                  }}
                >
                  {item.recommendedBy}
                </span>
              )}
            </div>
            {item.authors.length > 0 && (
              <div style={{ fontFamily: "'Newsreader', serif", fontStyle: 'italic', fontSize: 14.5, color: '#7a6e58', marginTop: 2 }}>
                {item.authors.join(', ')}
              </div>
            )}
          </div>

          {/* Bucket + remove */}
          <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                onUpdate({ bucket: item.bucket === 'must_read' ? 'recommended' : 'must_read' })
              }
              style={{ ...btnGhost, padding: '5px 10px', fontSize: 11.5 }}
            >
              {item.bucket === 'must_read' ? 'Move to Recommended' : 'Move to Must Read'}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={onRemove}
              style={{ ...btnGhost, padding: '5px 10px', fontSize: 11.5, color: '#b15539', borderColor: 'rgba(177,85,57,.35)' }}
              aria-label={`Remove ${item.title}`}
            >
              Remove
            </button>
          </div>
        </div>

        {item.note && (
          <p style={{ fontSize: 13, color: '#64563f', marginTop: 8, marginBottom: 0, lineHeight: 1.45 }}>
            {item.note}
          </p>
        )}

        {/* Status pills */}
        <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap', marginTop: 12 }}>
          {(['planned', 'reading', 'read'] as PlanItemStatus[]).map((st) => {
            const active = item.status === st;
            return (
              <button
                key={st}
                type="button"
                disabled={busy}
                onClick={() => onUpdate({ status: st })}
                style={{
                  padding: '5px 12px',
                  borderRadius: 20,
                  border: active ? '1px solid #221b13' : '1px solid #d3c3a1',
                  background: active ? '#221b13' : 'transparent',
                  color: active ? '#f3ecdf' : '#6b5e47',
                  fontSize: 12,
                  fontWeight: active ? 500 : 400,
                  cursor: 'pointer'
                }}
              >
                {STATUS_LABELS[st]}
              </button>
            );
          })}

          {item.status === 'read' && (
            <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={{ fontSize: 11, color: '#8a7a5c' }}>Rating</span>
              <Rating
                value={item.rating}
                size="sm"
                onChange={(r) => onUpdate({ rating: r })}
              />
            </div>
          )}
        </div>

        {/* Progress bar & controls */}
        <div
          style={{
            marginTop: 14,
            padding: '12px 14px',
            borderRadius: 9,
            background: '#efe5d0',
            border: '1px solid #e0d2b4'
          }}
        >
          {pageCount ? (
            <>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#6b5e47', marginBottom: 6 }}>
                <span>
                  Page <strong style={{ color: '#221b13' }}>{item.status === 'read' ? pageCount : currentPage}</strong> of {pageCount}
                </span>
                <span style={{ fontWeight: 600, color: item.status === 'read' ? '#1f8a5b' : '#b15539' }}>
                  {pct}%
                </span>
              </div>
              <div style={{ height: 6, borderRadius: 6, background: '#dfd2b6', overflow: 'hidden', marginBottom: 10 }}>
                <div
                  style={{
                    height: '100%',
                    width: `${pct}%`,
                    background: item.status === 'read' ? '#1f8a5b' : 'linear-gradient(90deg, #b15539, #d8a13a)',
                    transition: 'width .25s ease'
                  }}
                />
              </div>

              {item.status !== 'read' && (
                <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                  {[10, 25, 50].map((delta) => (
                    <button
                      key={delta}
                      type="button"
                      disabled={busy}
                      onClick={() => commitPage(currentPage + delta)}
                      style={{ ...btnGhost, padding: '4px 10px', fontSize: 11.5, background: '#f6efe1' }}
                    >
                      +{delta}p
                    </button>
                  ))}
                  <div style={{ display: 'flex', gap: 6, alignItems: 'center', marginLeft: 'auto' }}>
                    <input
                      type="number"
                      min={0}
                      max={pageCount}
                      value={pageInput}
                      onChange={(e) => setPageInput(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && pageInput && commitPage(Number(pageInput))}
                      placeholder={`p. ${currentPage}`}
                      style={{ ...inputStyle, width: 84, padding: '5px 8px', fontSize: 12 }}
                    />
                    <button
                      type="button"
                      disabled={!pageInput || busy}
                      onClick={() => pageInput && commitPage(Number(pageInput))}
                      style={{ ...btnPrimary, padding: '5px 12px', fontSize: 12, opacity: !pageInput ? 0.5 : 1 }}
                    >
                      Set
                    </button>
                  </div>
                </div>
              )}
            </>
          ) : (
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', justifyContent: 'space-between' }}>
              <span style={{ fontSize: 12, color: '#7a6e58' }}>
                {item.currentPage != null ? `On page ${item.currentPage} — set total pages to track %` : 'Set page count to track page progress'}
              </span>
              <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                <input
                  type="number"
                  min={1}
                  max={10000}
                  value={totalPagesInput}
                  onChange={(e) => setTotalPagesInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && commitTotalPages()}
                  placeholder="Total pages"
                  style={{ ...inputStyle, width: 105, padding: '5px 8px', fontSize: 12 }}
                />
                <button
                  type="button"
                  disabled={!totalPagesInput || busy}
                  onClick={commitTotalPages}
                  style={{ ...btnPrimary, padding: '5px 12px', fontSize: 12, opacity: !totalPagesInput ? 0.5 : 1 }}
                >
                  Save pages
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function PlanPage() {
  const { year: selectedGlobalYear } = useYear();
  const [planYear, setPlanYear] = useState<number>(selectedGlobalYear ?? CURRENT_YEAR);

  useEffect(() => {
    if (selectedGlobalYear != null) setPlanYear(selectedGlobalYear);
  }, [selectedGlobalYear]);

  const { data: plan, isLoading } = useYearPlan(planYear);
  const upsertPlan = useUpsertYearPlan(planYear);
  const addItem = useAddPlanItem(planYear);
  const updateItem = useUpdatePlanItem(planYear);
  const removeItem = useRemovePlanItem(planYear);

  // Plan settings form
  const [targetInput, setTargetInput] = useState('');
  const [themeInput, setThemeInput] = useState('');
  const [planSaved, setPlanSaved] = useState(false);

  useEffect(() => {
    if (plan) {
      setTargetInput(String(plan.targetBooks));
      setThemeInput(plan.theme ?? '');
    }
  }, [plan?.targetBooks, plan?.theme, planYear]);

  // Add panel
  const [addOpen, setAddOpen] = useState(false);
  const [addMode, setAddMode] = useState<'shelf' | 'catalog' | 'manual'>('shelf');
  const [bucket, setBucket] = useState<PlanBucket>('must_read');
  const [note, setNote] = useState('');
  const [recommendedBy, setRecommendedBy] = useState('');
  const [shelfFilter, setShelfFilter] = useState('');
  const [catalogQuery, setCatalogQuery] = useState('');
  const [submittedCatalogQuery, setSubmittedCatalogQuery] = useState('');

  // Manual form
  const [manualTitle, setManualTitle] = useState('');
  const [manualAuthor, setManualAuthor] = useState('');
  const [manualPages, setManualPages] = useState('');

  // Filters + book detail drawer
  const [viewFilter, setViewFilter] = useState<'all' | 'must_read' | 'recommended' | 'reading' | 'read'>('all');
  const [drawerBookId, setDrawerBookId] = useState<string | null>(null);

  const { data: shelfBooksData } = useBooks({ limit: 500, sort: 'date_added' });
  const { data: catalogResults, isFetching: catalogFetching } = useMetaSearch(submittedCatalogQuery);

  const existingBookIds = useMemo(
    () => new Set((plan?.items ?? []).map((i) => i.bookId).filter(Boolean)),
    [plan?.items]
  );

  const shelfCandidates = useMemo(() => {
    const items = shelfBooksData?.items ?? [];
    const q = shelfFilter.trim().toLowerCase();
    return items.filter((b) => {
      if (!q) return true;
      return (
        b.title.toLowerCase().includes(q) ||
        b.authors.some((a) => a.toLowerCase().includes(q))
      );
    });
  }, [shelfBooksData?.items, shelfFilter]);

  async function handleSavePlanMeta() {
    const parsedTarget = parseInt(targetInput, 10);
    await upsertPlan.mutateAsync({
      targetBooks: parsedTarget && parsedTarget >= 1 ? parsedTarget : undefined,
      theme: themeInput.trim() || null
    });
    setPlanSaved(true);
    setTimeout(() => setPlanSaved(false), 2000);
  }

  async function handleAddShelfBook(book: Book) {
    await addItem.mutateAsync({
      bookId: book.id,
      bucket,
      note: note.trim() || null,
      recommendedBy: recommendedBy.trim() || null
    });
    setNote('');
  }

  async function handleAddCatalogBook(c: MetaCandidate) {
    await addItem.mutateAsync({
      title: c.title,
      authors: c.authors,
      coverUrl: c.coverUrl,
      isbn13: c.isbn13,
      publishedYear: c.publishedYear,
      genres: c.genres,
      pageCount: c.pageCount,
      bucket,
      note: note.trim() || null,
      recommendedBy: recommendedBy.trim() || null
    });
    setNote('');
  }

  async function handleAddManual() {
    if (!manualTitle.trim()) return;
    const pages = manualPages ? parseInt(manualPages, 10) : null;
    await addItem.mutateAsync({
      title: manualTitle.trim(),
      authors: manualAuthor.trim() ? [manualAuthor.trim()] : [],
      pageCount: pages && pages > 0 ? pages : null,
      bucket,
      note: note.trim() || null,
      recommendedBy: recommendedBy.trim() || null
    });
    setManualTitle('');
    setManualAuthor('');
    setManualPages('');
    setNote('');
  }

  const allItems = plan?.items ?? [];
  const filteredItems = allItems.filter((item) => {
    if (viewFilter === 'must_read') return item.bucket === 'must_read';
    if (viewFilter === 'recommended') return item.bucket === 'recommended';
    if (viewFilter === 'reading') return item.status === 'reading';
    if (viewFilter === 'read') return item.status === 'read';
    return true;
  });

  const mustReadItems = filteredItems.filter((i) => i.bucket === 'must_read');
  const recommendedItems = filteredItems.filter((i) => i.bucket === 'recommended');
  const summary = plan?.summary;

  return (
    <AppShell>
      <section className="page-pad" style={{ maxWidth: 1020, animation: 'fadeUp .5s ease both' }}>
        {/* Header + Year switcher */}
        <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16, marginBottom: 28 }}>
          <div>
            <div style={{ fontSize: 11, letterSpacing: '.34em', textTransform: 'uppercase', color: '#b15539', marginBottom: 12 }}>
              Year Plan · {planYear}
            </div>
            <h1 style={{ fontFamily: "'Newsreader', serif", fontWeight: 400, fontSize: 'clamp(32px,5vw,50px)', letterSpacing: '-.02em', lineHeight: 1, margin: 0, color: '#221b13' }}>
              Reading Plan for {planYear}
            </h1>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button onClick={() => setPlanYear((y) => y - 1)} style={btnGhost} aria-label="Previous year">←</button>
            <span style={{ fontFamily: "'Newsreader', serif", fontSize: 22, fontWeight: 500, color: '#221b13', minWidth: 56, textAlign: 'center' }}>
              {planYear}
            </span>
            <button onClick={() => setPlanYear((y) => y + 1)} style={btnGhost} aria-label="Next year">→</button>
            <button onClick={() => setAddOpen((o) => !o)} style={{ ...btnPrimary, marginLeft: 8 }}>
              {addOpen ? 'Close add panel' : '+ Add book to plan'}
            </button>
          </div>
        </div>

        {/* Summary & Plan Target Card */}
        <div style={{ ...cardStyle, marginBottom: 24, display: 'flex', gap: 28, alignItems: 'center', flexWrap: 'wrap' }}>
          {summary && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 18, flex: '1 1 280px' }}>
              <GoalRing achieved={summary.completedCount} target={summary.targetBooks} size={96} />
              <div>
                <div style={{ fontFamily: "'Newsreader', serif", fontSize: 22, color: '#221b13' }}>
                  {summary.completedCount} of {summary.targetBooks} planned finished
                </div>
                <div style={{ fontSize: 13, color: '#7a6e58', marginTop: 4 }}>
                  {summary.mustReadCount} must-read · {summary.recommendedCount} recommended · {summary.readingCount} reading now
                </div>
                <div style={{ fontSize: 12, color: '#9a8a6c', marginTop: 4 }}>
                  {summary.pagesReadInPlan.toLocaleString()} / {summary.totalPagesPlanned.toLocaleString()} plan pages · {summary.booksReadInYear} total finished in {planYear}
                </div>
              </div>
            </div>
          )}

          {/* Set year target & theme */}
          <div style={{ flex: '1 1 320px', display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
              <label style={{ fontSize: 11, letterSpacing: '.16em', textTransform: 'uppercase', color: '#8a7a5c' }}>
                Target books
              </label>
              <input
                type="number"
                min={1}
                max={500}
                value={targetInput}
                onChange={(e) => setTargetInput(e.target.value)}
                style={{ ...inputStyle, width: 84, padding: '8px 10px' }}
              />
              <button onClick={handleSavePlanMeta} disabled={upsertPlan.isPending} style={{ ...btnPrimary, padding: '8px 16px' }}>
                {upsertPlan.isPending ? '…' : 'Save plan'}
              </button>
              {planSaved && <span style={{ fontFamily: "'Newsreader', serif", fontStyle: 'italic', color: '#1f8a5b', fontSize: 14 }}>Saved!</span>}
            </div>
            <input
              type="text"
              maxLength={240}
              value={themeInput}
              onChange={(e) => setThemeInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSavePlanMeta()}
              placeholder="Optional yearly focus or theme (e.g. Classics & Systems)"
              style={{ ...inputStyle, width: '100%' }}
            />
          </div>
        </div>

        {/* Add Book Panel */}
        {addOpen && (
          <div style={{ ...cardStyle, marginBottom: 26, background: '#efe5d0' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 16 }}>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {([
                  ['shelf', 'From your shelf'],
                  ['catalog', 'Search catalog'],
                  ['manual', 'Add manually']
                ] as const).map(([mode, label]) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setAddMode(mode)}
                    style={{
                      padding: '7px 14px',
                      borderRadius: 20,
                      border: addMode === mode ? '1px solid #221b13' : '1px solid #cbb994',
                      background: addMode === mode ? '#221b13' : '#f6efe1',
                      color: addMode === mode ? '#f3ecdf' : '#5c5140',
                      fontSize: 12.5,
                      cursor: 'pointer'
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {/* Bucket selector */}
              <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                <span style={{ fontSize: 11, letterSpacing: '.14em', textTransform: 'uppercase', color: '#8a7a5c' }}>List:</span>
                {([
                  ['must_read', 'Must Read'],
                  ['recommended', 'Recommended']
                ] as const).map(([b, label]) => (
                  <button
                    key={b}
                    type="button"
                    onClick={() => setBucket(b)}
                    style={{
                      padding: '6px 12px',
                      borderRadius: 20,
                      border: bucket === b ? '1px solid #b15539' : '1px solid #cbb994',
                      background: bucket === b ? '#b15539' : '#f6efe1',
                      color: bucket === b ? '#f6efe1' : '#5c5140',
                      fontSize: 12,
                      fontWeight: 500,
                      cursor: 'pointer'
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {/* Shared note + recommendedBy */}
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 16 }}>
              <input
                type="text"
                maxLength={1000}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Optional note or reason (e.g. Read before summer)"
                style={{ ...inputStyle, flex: '2 1 260px' }}
              />
              <input
                type="text"
                maxLength={80}
                value={recommendedBy}
                onChange={(e) => setRecommendedBy(e.target.value)}
                placeholder="Recommended by (e.g. Self, AI)"
                style={{ ...inputStyle, flex: '1 1 160px' }}
              />
            </div>

            {addMode === 'shelf' && (
              <div>
                <input
                  type="text"
                  value={shelfFilter}
                  onChange={(e) => setShelfFilter(e.target.value)}
                  placeholder="Filter books on your shelf by title or author…"
                  style={{ ...inputStyle, width: '100%', marginBottom: 12 }}
                />
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 10, maxHeight: 280, overflowY: 'auto' }}>
                  {shelfCandidates.slice(0, 24).map((b) => {
                    const already = existingBookIds.has(b.id);
                    return (
                      <div
                        key={b.id}
                        style={{
                          display: 'flex',
                          gap: 10,
                          alignItems: 'center',
                          padding: '9px 11px',
                          borderRadius: 8,
                          background: '#f6efe1',
                          border: '1px solid #ddcfb0'
                        }}
                      >
                        <div style={{ width: 34, height: 50, borderRadius: 3, overflow: 'hidden', flexShrink: 0 }}>
                          <CoverImage src={b.coverUrl} title={b.title} genre={b.genres[0]} className="w-full h-full" />
                        </div>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontFamily: "'Newsreader', serif", fontSize: 14, color: '#221b13', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{b.title}</div>
                          <div style={{ fontSize: 11.5, color: '#8a7a5c', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{b.authors[0] ?? 'Unknown'}</div>
                        </div>
                        <button
                          type="button"
                          disabled={already || addItem.isPending}
                          onClick={() => handleAddShelfBook(b)}
                          style={{
                            ...btnPrimary,
                            padding: '6px 11px',
                            fontSize: 12,
                            opacity: already ? 0.45 : 1
                          }}
                        >
                          {already ? 'In plan' : '+ Add'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {addMode === 'catalog' && (
              <div>
                <div style={{ display: 'flex', gap: 10, marginBottom: 12 }}>
                  <input
                    type="text"
                    value={catalogQuery}
                    onChange={(e) => setCatalogQuery(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && catalogQuery.trim().length >= 2 && setSubmittedCatalogQuery(catalogQuery.trim())}
                    placeholder="Search title, author, or ISBN…"
                    style={{ ...inputStyle, flex: 1 }}
                  />
                  <button
                    type="button"
                    onClick={() => catalogQuery.trim().length >= 2 && setSubmittedCatalogQuery(catalogQuery.trim())}
                    style={btnPrimary}
                  >
                    Search
                  </button>
                </div>
                {catalogFetching && <div style={{ fontSize: 13, color: '#7a6e58' }}>Searching books…</div>}
                {catalogResults && catalogResults.length > 0 && (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 10, maxHeight: 280, overflowY: 'auto' }}>
                    {catalogResults.map((c, idx) => (
                      <div
                        key={idx}
                        style={{
                          display: 'flex',
                          gap: 10,
                          alignItems: 'center',
                          padding: '9px 11px',
                          borderRadius: 8,
                          background: '#f6efe1',
                          border: '1px solid #ddcfb0'
                        }}
                      >
                        <div style={{ width: 34, height: 50, borderRadius: 3, overflow: 'hidden', flexShrink: 0 }}>
                          <CoverImage src={c.coverUrl} title={c.title} genre={c.genres[0]} className="w-full h-full" />
                        </div>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontFamily: "'Newsreader', serif", fontSize: 14, color: '#221b13', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.title}</div>
                          <div style={{ fontSize: 11.5, color: '#8a7a5c', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {[c.authors[0], c.pageCount ? `${c.pageCount}p` : null].filter(Boolean).join(' · ')}
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={addItem.isPending}
                          onClick={() => handleAddCatalogBook(c)}
                          style={{ ...btnPrimary, padding: '6px 11px', fontSize: 12 }}
                        >
                          + Add
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {addMode === 'manual' && (
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
                <input
                  type="text"
                  value={manualTitle}
                  onChange={(e) => setManualTitle(e.target.value)}
                  placeholder="Book title *"
                  style={{ ...inputStyle, flex: '2 1 200px' }}
                />
                <input
                  type="text"
                  value={manualAuthor}
                  onChange={(e) => setManualAuthor(e.target.value)}
                  placeholder="Author"
                  style={{ ...inputStyle, flex: '1 1 160px' }}
                />
                <input
                  type="number"
                  min={1}
                  max={10000}
                  value={manualPages}
                  onChange={(e) => setManualPages(e.target.value)}
                  placeholder="Pages"
                  style={{ ...inputStyle, width: 100 }}
                />
                <button
                  type="button"
                  disabled={!manualTitle.trim() || addItem.isPending}
                  onClick={handleAddManual}
                  style={{ ...btnPrimary, opacity: !manualTitle.trim() ? 0.5 : 1 }}
                >
                  Add to plan
                </button>
              </div>
            )}
          </div>
        )}

        {/* Filter pills */}
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 22 }}>
          {([
            ['all', `All (${allItems.length})`],
            ['must_read', `Must Read (${summary?.mustReadCount ?? 0})`],
            ['recommended', `Recommended (${summary?.recommendedCount ?? 0})`],
            ['reading', `Reading (${summary?.readingCount ?? 0})`],
            ['read', `Finished (${summary?.completedCount ?? 0})`]
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setViewFilter(key)}
              style={{
                padding: '7px 14px',
                borderRadius: 20,
                border: viewFilter === key ? '1px solid #221b13' : '1px solid #d3c3a1',
                background: viewFilter === key ? '#221b13' : 'transparent',
                color: viewFilter === key ? '#f3ecdf' : '#6b5e47',
                fontSize: 12.5,
                cursor: 'pointer'
              }}
            >
              {label}
            </button>
          ))}
        </div>

        {isLoading ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '60px 0' }}>
            <span style={{ width: 22, height: 22, border: '2px solid #d3c3a1', borderTopColor: '#b15539', borderRadius: '50%', display: 'inline-block', animation: 'spin .8s linear infinite' }} />
          </div>
        ) : allItems.length === 0 ? (
          <div style={{ ...cardStyle, textAlign: 'center', padding: '56px 24px' }}>
            <div style={{ fontFamily: "'Newsreader', serif", fontSize: 30, color: '#221b13', marginBottom: 10 }}>
              No books planned for {planYear} yet.
            </div>
            <p style={{ fontSize: 15, color: '#7a6e58', marginBottom: 24 }}>
              Pick books from your shelf, search for titles, or let your AI push recommendations via the API.
            </p>
            <button onClick={() => setAddOpen(true)} style={btnPrimary}>
              + Build {planYear} plan
            </button>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 28 }}>
            {mustReadItems.length > 0 && (
              <div>
                <div style={{ fontSize: 11, letterSpacing: '.26em', textTransform: 'uppercase', color: '#8a7a5c', marginBottom: 12 }}>
                  Must Read in {planYear}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  {mustReadItems.map((item) => (
                    <PlanItemCard
                      key={item.id}
                      item={item}
                      busy={updateItem.isPending || removeItem.isPending}
                      onUpdate={(payload) => updateItem.mutate({ itemId: item.id, payload })}
                      onRemove={() => removeItem.mutate(item.id)}
                      onOpenBook={(bookId) => setDrawerBookId(bookId)}
                    />
                  ))}
                </div>
              </div>
            )}

            {recommendedItems.length > 0 && (
              <div>
                <div style={{ fontSize: 11, letterSpacing: '.26em', textTransform: 'uppercase', color: '#b15539', marginBottom: 12 }}>
                  Recommended for {planYear}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  {recommendedItems.map((item) => (
                    <PlanItemCard
                      key={item.id}
                      item={item}
                      busy={updateItem.isPending || removeItem.isPending}
                      onUpdate={(payload) => updateItem.mutate({ itemId: item.id, payload })}
                      onRemove={() => removeItem.mutate(item.id)}
                      onOpenBook={(bookId) => setDrawerBookId(bookId)}
                    />
                  ))}
                </div>
              </div>
            )}

            {filteredItems.length === 0 && (
              <div style={{ ...cardStyle, textAlign: 'center', color: '#7a6e58', fontFamily: "'Newsreader', serif", fontStyle: 'italic' }}>
                No books match this filter.
              </div>
            )}
          </div>
        )}
      </section>

      {drawerBookId && (
        <LinkedBookDrawer bookId={drawerBookId} onClose={() => setDrawerBookId(null)} />
      )}
    </AppShell>
  );
}
