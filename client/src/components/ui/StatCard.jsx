/**
 * StatCard — matches .stat-card structure from admin.css.
 * onClick makes the whole card clickable (e.g. open breakdown modal).
 */
export function StatCard({ icon, value, label, color = 'blue', onClick }) {
  return (
    <div
      className="stat-card"
      onClick={onClick}
      style={onClick ? { cursor: 'pointer' } : undefined}
      title={onClick ? 'Click for monthly breakdown' : undefined}
    >
      <div className={`stat-icon ${color}`}>{icon}</div>
      <div>
        <div className="stat-value">{value}</div>
        <div className="stat-label">{label}</div>
      </div>
    </div>
  );
}
