import { NavLink } from "react-router-dom"

function Sidebar() {
  const linkClass = ({ isActive }) =>
    `nav-item ${isActive ? "active" : ""}`

  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <div className="brand-icon">M</div>
        <h2>Mini Office</h2>
      </div>

      <div className="sidebar-section">
        <p className="sidebar-label">WORKSPACE</p>
        <nav className="sidebar-nav">
          <NavLink to="/" end className={linkClass}><span>⌂</span> Home</NavLink>
          <NavLink to="/files" className={linkClass}><span>▤</span> My Files</NavLink>
          <NavLink to="/recent" className={linkClass}><span>◷</span> Recent</NavLink>
          <NavLink to="/favorites" className={linkClass}><span>☆</span> Favorites</NavLink>
        </nav>
      </div>

      <div className="sidebar-section">
        <p className="sidebar-label">APPLICATIONS</p>
        <nav className="sidebar-nav">
          <NavLink to="/word" className={linkClass}><span className="app-icon word">W</span> Mini Word</NavLink>
          <NavLink to="/excel" className={linkClass}><span className="app-icon excel">X</span> Mini Excel</NavLink>
          <NavLink to="/powerpoint" className={linkClass}><span className="app-icon powerpoint">P</span> Mini PowerPoint</NavLink>
        </nav>
      </div>

      <div className="sidebar-bottom">
        <NavLink to="/settings" className={linkClass}><span>⚙</span> Settings</NavLink>
        <div className="sidebar-user">
          <div className="user-avatar">S</div>
          <div><strong>My Workspace</strong><small>Personal account</small></div>
        </div>
      </div>
    </aside>
  )
}

export default Sidebar
