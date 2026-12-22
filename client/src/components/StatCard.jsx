export default function StatCard({ label, value, sub, icon: Icon }) {
  return (
    <div className="stat-card">
      <div>
        <div className="stat-label">{label}</div>
        <div className="stat-value">{value}</div>
        {sub ? <div className="stat-sub">{sub}</div> : null}
      </div>
      {Icon ? (
        <div className="stat-icon">
          <Icon size={20} />
        </div>
      ) : null}
    </div>
  );
}

