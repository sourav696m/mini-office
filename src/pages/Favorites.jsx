import { useState } from "react"
import { getFiles, toggleFavorite } from "../utils/storage"
import { useNavigate } from "react-router-dom"

export default function Favorites() {
  const [version, setVersion] = useState(0)
  const navigate = useNavigate()
  const files = getFiles().filter(file => file.favorite)

  return (
    <div className="dashboard-content">
      <div className="page-heading"><div><p className="welcome-label">WORKSPACE</p><h1>Favorites</h1><p>Your starred documents.</p></div></div>
      {files.length === 0 ? <div className="empty-state">No favorites yet. Star a file from My Files.</div> : (
        <div className="file-list">
          {files.map(file => (
            <div className="file-row" key={file.id}>
              <span className={`file-type ${file.type}`}>{file.type[0].toUpperCase()}</span>
              <button className="file-name file-open" onClick={() => navigate(`/${file.type}?id=${file.id}`)}>{file.title}</button>
              <span className="file-date">{new Date(file.updatedAt).toLocaleDateString()}</span>
              <button onClick={() => { toggleFavorite(file.id); setVersion(version + 1) }}>★</button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
