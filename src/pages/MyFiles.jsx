import { useMemo } from "react"
import { useNavigate, useSearchParams } from "react-router-dom"
import { getFiles, deleteFile, toggleFavorite } from "../utils/storage"

function FileTable({ files }) {
  const navigate = useNavigate()
  const [, refresh] = useSearchParams()

  function update() { refresh.set("refresh", String(Date.now())); window.history.replaceState(null, "", `?${refresh.toString()}`); window.dispatchEvent(new Event("storage")) }

  if (!files.length) return <div className="empty-state">No files found. Create something in Word, Excel or PowerPoint.</div>

  return (
    <div className="file-list">
      {files.map(file => (
        <div className="file-row" key={file.id}>
          <span className={`file-type ${file.type}`}>{file.type[0].toUpperCase()}</span>
          <button className="file-name file-open" onClick={() => navigate(`/${file.type}?id=${file.id}`)}>{file.title}</button>
          <span className="file-date">{new Date(file.updatedAt).toLocaleDateString()}</span>
          <button title="Favorite" onClick={() => { toggleFavorite(file.id); update() }}>{file.favorite ? "★" : "☆"}</button>
          <button title="Delete" onClick={() => { if (confirm("Delete this file?")) { deleteFile(file.id); update() } }}>✕</button>
        </div>
      ))}
    </div>
  )
}

export default function MyFiles() {
  const [params] = useSearchParams()
  const search = (params.get("search") || "").toLowerCase()
  const files = useMemo(() => getFiles().filter(file => file.title.toLowerCase().includes(search)).sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt)), [search, params.get("refresh")])

  return (
    <div className="dashboard-content">
      <div className="page-heading"><div><p className="welcome-label">YOUR WORKSPACE</p><h1>My Files</h1><p>All your saved documents in one place.</p></div></div>
      <FileTable files={files} />
    </div>
  )
}
