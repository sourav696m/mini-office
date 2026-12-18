import { useNavigate } from "react-router-dom"
import { getFiles } from "../utils/storage"

function RecentFiles() {
  const navigate = useNavigate()
  const files = getFiles().slice(0, 5)

  return (
    <section className="recent-section">
      <div className="section-heading">
        <div><h2>Recent Files</h2><p>Your latest work</p></div>
        <button className="text-button" onClick={() => navigate("/recent")}>View all</button>
      </div>

      {files.length === 0 ? (
        <div className="empty-state">Your recently saved files will appear here.</div>
      ) : (
        <div className="file-list">
          {files.map(file => (
            <button className="file-row" key={file.id} onClick={() => navigate(`/${file.type}?id=${file.id}`)}>
              <span className={`file-type ${file.type}`}>{file.type[0].toUpperCase()}</span>
              <span className="file-name">{file.title}</span>
              <span className="file-date">{new Date(file.updatedAt).toLocaleDateString()}</span>
              <span>↗</span>
            </button>
          ))}
        </div>
      )}
    </section>
  )
}

export default RecentFiles
