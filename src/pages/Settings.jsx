export default function Settings() {
  return (
    <div className="dashboard-content">
      <div className="page-heading"><div><p className="welcome-label">PREFERENCES</p><h1>Settings</h1><p>Workspace settings.</p></div></div>
      <div className="settings-card">
        <h3>Storage</h3>
        <p>Your files are currently saved in this browser using localStorage.</p>
        <p>Clearing browser site data may remove locally saved files. Export important work regularly.</p>
      </div>
      <div className="settings-card">
        <h3>Mini Office</h3>
        <p>Personal productivity workspace.</p>
        <p>Version 1.0 · Local storage mode</p>
      </div>
    </div>
  )
}
