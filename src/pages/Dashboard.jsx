import { useNavigate } from "react-router-dom"
import AppCard from "../components/AppCard"
import RecentFiles from "../components/RecentFiles"

function Dashboard() {
  const navigate = useNavigate()

  return (
    <div className="dashboard-content">
      <section className="welcome-section">
        <div>
          <p className="welcome-label">YOUR WORKSPACE</p>
          <h1>Good morning!</h1>
          <p className="welcome-description">Everything you need to create, organize and get work done.</p>
        </div>
        <button className="new-file-button" onClick={() => navigate("/word")}>+ Create New</button>
      </section>

      <section className="apps-section">
        <div className="section-heading">
          <div><h2>Your Applications</h2><p>Choose an app to get started</p></div>
        </div>
        <div className="apps-grid">
          <AppCard name="Mini Word" description="Create and edit documents" letter="W" color="#2563EB" action={() => navigate("/word")} />
          <AppCard name="Mini Excel" description="Organize data and spreadsheets" letter="X" color="#16A34A" action={() => navigate("/excel")} />
          <AppCard name="Mini PowerPoint" description="Build presentations" letter="P" color="#EA580C" action={() => navigate("/powerpoint")} />
        </div>
      </section>

      <RecentFiles />
    </div>
  )
}

export default Dashboard
