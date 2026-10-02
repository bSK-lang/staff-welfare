/**
 * Skeleton loading components
 *
 * Each factory returns an HTML string ready for innerHTML assignment.
 * All components use the project's CSS custom properties so they
 * automatically adapt to light/dark mode.
 *
 * Usage:
 *   import { CardSkeleton, TableSkeleton, ListSkeleton, PageSkeleton }
 *     from '/components/ui/skeletons/skeletons.js';
 *
 *   el.innerHTML = TableSkeleton({ rows: 6, cols: 5 });
 *
 * Or in plain script tags after including skeletons.js:
 *   document.getElementById('my-section').innerHTML = Skeletons.PageSkeleton();
 */

// ─── Internal helpers ──────────────────────────────────────────────────────

/** Repeat a string n times. */
function repeat(str, n) {
  return Array.from({ length: n }, () => str).join('');
}

/** Inline width style picked from a pool so rows look varied, not uniform. */
const widths = ['45%', '60%', '50%', '70%', '40%', '55%', '65%'];
function variedWidth(index) {
  return widths[index % widths.length];
}

// ─── CardSkeleton ──────────────────────────────────────────────────────────

/**
 * Mimics a .card with a header title + optional action button, followed by
 * a configurable number of body lines.
 *
 * @param {object} opts
 * @param {number} [opts.lines=4]        - Body content lines.
 * @param {boolean} [opts.showAction=true] - Show a button placeholder in the header.
 * @param {number} [opts.count=1]        - How many cards to render stacked.
 * @returns {string} HTML string.
 */
function CardSkeleton({ lines = 4, showAction = true, count = 1 } = {}) {
  const card = `
    <div class="skeleton-card" role="status" aria-label="Loading...">
      <div class="skeleton-card-header">
        <div class="skeleton skeleton-card-title"></div>
        ${showAction ? '<div class="skeleton skeleton-card-action"></div>' : ''}
      </div>
      <div class="skeleton-card-body">
        ${repeat('', lines).split('').map((_, i) =>
          `<div class="skeleton skeleton-card-line" style="width:${variedWidth(i)}"></div>`
        ).join('')}
      </div>
    </div>`;

  // Rebuild using a proper array so the map works cleanly
  const cards = Array.from({ length: count }, () => `
    <div class="skeleton-card" role="status" aria-label="Loading...">
      <div class="skeleton-card-header">
        <div class="skeleton skeleton-card-title"></div>
        ${showAction ? '<div class="skeleton skeleton-card-action"></div>' : ''}
      </div>
      <div class="skeleton-card-body">
        ${Array.from({ length: lines }, (_, i) =>
          `<div class="skeleton skeleton-card-line" style="width:${variedWidth(i)}"></div>`
        ).join('')}
      </div>
    </div>`
  );

  return cards.join('');
}

// ─── StatCardSkeleton ──────────────────────────────────────────────────────

/**
 * Mimics the .stats-grid of .stat-card elements (icon + value + label).
 *
 * @param {object} opts
 * @param {number} [opts.count=4] - Number of stat cards to render.
 * @returns {string} HTML string.
 */
function StatCardSkeleton({ count = 4 } = {}) {
  const cards = Array.from({ length: count }, () => `
    <div class="skeleton-stat-card">
      <div class="skeleton skeleton-stat-icon"></div>
      <div class="skeleton-stat-body">
        <div class="skeleton skeleton-stat-value"></div>
        <div class="skeleton skeleton-stat-label"></div>
      </div>
    </div>`
  ).join('');

  return `<div class="skeleton-stats-grid" role="status" aria-label="Loading...">${cards}</div>`;
}

// ─── TableSkeleton ─────────────────────────────────────────────────────────

/**
 * Mimics a full table with a header row + body rows.
 * Wraps in .skeleton-table-wrap so it gets the card border/shadow.
 *
 * @param {object} opts
 * @param {number} [opts.rows=5]  - Number of body rows.
 * @param {number} [opts.cols=6]  - Number of columns.
 * @param {boolean} [opts.card=true] - Wrap in a .skeleton-card container with a header.
 * @returns {string} HTML string.
 */
function TableSkeleton({ rows = 5, cols = 6, card = true } = {}) {
  const thCells = Array.from({ length: cols }, () =>
    `<div class="skeleton skeleton-th"></div>`
  ).join('');

  const bodyRows = Array.from({ length: rows }, () => {
    const cells = Array.from({ length: cols }, () =>
      `<div class="skeleton skeleton-td"></div>`
    ).join('');
    return `<div class="skeleton-tr">${cells}</div>`;
  }).join('');

  const table = `
    <div class="skeleton-table-wrap" role="status" aria-label="Loading...">
      <div class="skeleton-thead">${thCells}</div>
      <div class="skeleton-tbody">${bodyRows}</div>
    </div>`;

  if (!card) return table;

  return `
    <div class="skeleton-card">
      <div class="skeleton-card-header">
        <div class="skeleton skeleton-card-title"></div>
        <div class="skeleton skeleton-card-action"></div>
      </div>
      ${table}
    </div>`;
}

// ─── ListSkeleton ──────────────────────────────────────────────────────────

/**
 * Mimics a vertical list of items, each with an avatar + two lines of text
 * + a trailing value (e.g. recent activity, repayments list).
 *
 * @param {object} opts
 * @param {number} [opts.items=5]         - Number of list items.
 * @param {boolean} [opts.avatar=true]    - Show circular avatar placeholder.
 * @param {boolean} [opts.trailing=true]  - Show a trailing value placeholder.
 * @param {boolean} [opts.card=true]      - Wrap in a .skeleton-card with header.
 * @returns {string} HTML string.
 */
function ListSkeleton({ items = 5, avatar = true, trailing = true, card = true } = {}) {
  const listItems = Array.from({ length: items }, () => `
    <div class="skeleton-list-item">
      ${avatar ? '<div class="skeleton skeleton-list-avatar"></div>' : ''}
      <div class="skeleton-list-body">
        <div class="skeleton skeleton-list-primary"></div>
        <div class="skeleton skeleton-list-secondary"></div>
      </div>
      ${trailing ? '<div class="skeleton skeleton-list-end"></div>' : ''}
    </div>`
  ).join('');

  const list = `<div class="skeleton-list" role="status" aria-label="Loading...">${listItems}</div>`;

  if (!card) return list;

  return `
    <div class="skeleton-card">
      <div class="skeleton-card-header">
        <div class="skeleton skeleton-card-title"></div>
      </div>
      ${list}
    </div>`;
}

// ─── PageSkeleton ──────────────────────────────────────────────────────────

/**
 * Full-page loading state. Renders:
 *   - A heading + subheading placeholder
 *   - A row of stat cards
 *   - A table card below
 *
 * Use this as the initial innerHTML of a section before data loads.
 *
 * @param {object} opts
 * @param {number} [opts.statCards=4]   - Number of stat card placeholders.
 * @param {number} [opts.tableRows=6]   - Number of table body rows.
 * @param {number} [opts.tableCols=6]   - Number of table columns.
 * @param {boolean} [opts.heading=true] - Show heading placeholders.
 * @returns {string} HTML string.
 */
function PageSkeleton({ statCards = 4, tableRows = 6, tableCols = 6, heading = true } = {}) {
  const headingHtml = heading ? `
    <div style="margin-bottom:24px;">
      <div class="skeleton skeleton-page-heading" style="margin-bottom:10px;"></div>
      <div class="skeleton skeleton-page-subheading"></div>
    </div>` : '';

  return `
    <div class="skeleton-page" role="status" aria-label="Loading page...">
      ${headingHtml}
      ${StatCardSkeleton({ count: statCards })}
      ${TableSkeleton({ rows: tableRows, cols: tableCols, card: true })}
    </div>`;
}

// ─── Exports ───────────────────────────────────────────────────────────────

// ES module export (for bundlers or native module usage)
if (typeof exports !== 'undefined') {
  exports.CardSkeleton    = CardSkeleton;
  exports.StatCardSkeleton = StatCardSkeleton;
  exports.TableSkeleton   = TableSkeleton;
  exports.ListSkeleton    = ListSkeleton;
  exports.PageSkeleton    = PageSkeleton;
}

// Global namespace export (for plain <script> tags in HTML pages)
if (typeof window !== 'undefined') {
  window.Skeletons = {
    CardSkeleton,
    StatCardSkeleton,
    TableSkeleton,
    ListSkeleton,
    PageSkeleton,
  };
}
