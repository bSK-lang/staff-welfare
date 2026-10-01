import './skeletons.css';

const LINE_WIDTHS = ['45%', '60%', '50%', '70%', '40%', '55%', '65%'];

/**
 * CardSkeleton
 *
 * Mimics a .card with a header (title + optional action button) followed by
 * a configurable number of body text lines.
 *
 * @param {object}  props
 * @param {number}  [props.lines=4]       - Body content lines to show.
 * @param {boolean} [props.showAction=true] - Render an action button placeholder.
 * @param {number}  [props.count=1]       - Number of cards stacked vertically.
 */
export function CardSkeleton({ lines = 4, showAction = true, count = 1 }) {
  return (
    <>
      {Array.from({ length: count }, (_, ci) => (
        <div key={ci} className="skeleton-card" role="status" aria-label="Loading...">
          <div className="skeleton-card-header">
            <div className="skeleton skeleton-card-title" />
            {showAction && <div className="skeleton skeleton-card-action" />}
          </div>
          <div className="skeleton-card-body">
            {Array.from({ length: lines }, (_, i) => (
              <div
                key={i}
                className="skeleton skeleton-card-line"
                style={{ width: LINE_WIDTHS[i % LINE_WIDTHS.length] }}
              />
            ))}
          </div>
        </div>
      ))}
    </>
  );
}
