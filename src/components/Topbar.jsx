import { useState } from "react"
import { useNavigate } from "react-router-dom"

function Topbar() {
  const [search, setSearch] = useState("")
  const navigate = useNavigate()

  function handleSearch(event) {
    event.preventDefault()
    navigate(`/files?search=${encodeURIComponent(search)}`)
  }

  return (
    <header className="topbar">
      <form className="search-box" onSubmit={handleSearch}>
        <span>⌕</span>
        <input
          value={search}
          onChange={event => setSearch(event.target.value)}
          placeholder="Search your files..."
          aria-label="Search files"
        />
      </form>
      <div className="topbar-profile">
        <span className="notification-icon">♧</span>
        <div className="user-avatar">S</div>
      </div>
    </header>
  )
}

export default Topbar
