export function Spinner({ dark = false }) {
  return <span className={`spinner ${dark ? 'dark' : ''}`} />;
}

export function TableSkeleton({ cols = 5, rows = 5 }) {
  return (
    <tbody>
      {Array.from({ length: rows }, (_, ri) => (
        <tr key={ri}>
          {Array.from({ length: cols }, (_, ci) => (
            <td key={ci}>
              <div style={{
                height: 14, borderRadius: 4,
                background: 'var(--border)',
                width: `${50 + ((ri * 3 + ci * 7) % 40)}%`,
              }} />
            </td>
          ))}
        </tr>
      ))}
    </tbody>
  );
}
