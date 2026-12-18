import { getFiles } from "../utils/storage"
import MyFiles from "./MyFiles"

export default function Recent() {
  return (
    <div className="dashboard-content">
      <div className="page-heading"><div><p className="welcome-label">WORKSPACE</p><h1>Recent Files</h1><p>Your recently updated work.</p></div></div>
      <MyFiles />
    </div>
  )
}
