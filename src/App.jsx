import { BrowserRouter, Routes, Route } from "react-router-dom"
import Sidebar from "./components/Sidebar"
import Topbar from "./components/Topbar"
import Dashboard from "./pages/Dashboard"
import Word from "./pages/Word"
import Excel from "./pages/Excel"
import PowerPoint from "./pages/PowerPoint"
import MyFiles from "./pages/MyFiles"
import Recent from "./pages/Recent"
import Favorites from "./pages/Favorites"
import Settings from "./pages/Settings"
import "./App.css"

function Layout() {
  return (
    <div className="app-layout">
      <Sidebar />
      <main className="main-content">
        <Topbar />
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/word" element={<Word />} />
          <Route path="/excel" element={<Excel />} />
          <Route path="/powerpoint" element={<PowerPoint />} />
          <Route path="/files" element={<MyFiles />} />
          <Route path="/recent" element={<Recent />} />
          <Route path="/favorites" element={<Favorites />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="*" element={<Dashboard />} />
        </Routes>
      </main>
    </div>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <Layout />
    </BrowserRouter>
  )
}
