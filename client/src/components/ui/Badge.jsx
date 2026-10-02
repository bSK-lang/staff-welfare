const VARIANTS = {
  green:   'badge-green',
  success: 'badge-success',
  blue:    'badge-blue',
  orange:  'badge-orange',
  red:     'badge-red',
  grey:    'badge-grey',
  gray:    'badge-gray',
};

export function Badge({ variant = 'grey', children }) {
  return <span className={`badge ${VARIANTS[variant] ?? 'badge-grey'}`}>{children}</span>;
}

export function LoanStatusBadge({ status }) {
  const map = {
    pending:  { v: 'orange', label: 'Pending'  },
    active:   { v: 'green',  label: 'Active'   },
    closed:   { v: 'blue',   label: 'Closed'   },
    rejected: { v: 'red',    label: 'Rejected' },
  };
  const { v, label } = map[status] ?? { v: 'grey', label: status };
  return <Badge variant={v}>{label}</Badge>;
}
