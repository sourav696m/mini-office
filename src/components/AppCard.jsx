function AppCard({ name, description, letter, color, action }) {
  return (
    <div className="app-card">
      <div className="app-card-icon" style={{ backgroundColor: color }}>
        {letter}
      </div>
      <div className="app-card-content">
        <h3>{name}</h3>
        <p>{description}</p>
      </div>
      <button className="app-card-button" onClick={action}>
        Open <span>↗</span>
      </button>
    </div>
  )
}

export default AppCard
