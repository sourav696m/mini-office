import { useEffect, useState } from "react"
import { useSearchParams } from "react-router-dom"
import pptxgen from "pptxgenjs"
import { createId, getFiles, saveFile, downloadFile } from "../utils/storage"

const starterSlide = () => ({
  title: "Presentation Title",
  body: "Add your content here.\n\nStart building your presentation.",
  background: "FFFFFF", color: "20243A", image: "", notes: "",
  layout: "wide", objects: [],
})

export default function PowerPoint() {
  const [params] = useSearchParams()
  const id = params.get("id")
  const [fileId, setFileId] = useState(id || createId())
  const [title, setTitle] = useState("Untitled Presentation")
  const [slides, setSlides] = useState([starterSlide()])
  const [active, setActive] = useState(0)
  const [saved, setSaved] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const slide = slides[active] || starterSlide()

  useEffect(() => {
    const file = getFiles().find(item => item.id === id && item.type === "powerpoint")
    setFileId(id || createId()); setTitle(file?.title || "Untitled Presentation")
    if (file?.content) {
      try { const parsed = JSON.parse(file.content); setSlides(Array.isArray(parsed) && parsed.length ? parsed.map(s => ({ ...starterSlide(), ...s, objects: s.objects || [] })) : [starterSlide()]) }
      catch { setSlides([starterSlide()]) }
    } else setSlides([starterSlide()])
    setActive(0); setLoaded(true)
  }, [id])

  function updateSlide(key, value) {
    setSlides(prev => prev.map((item, index) => index === active ? { ...item, [key]: value } : item))
    setSaved(false)
  }
  function save() {
    if (!loaded) return
    saveFile({ id: fileId, type: "powerpoint", title: title.trim() || "Untitled Presentation", content: JSON.stringify(slides) })
    setSaved(true)
  }

  useEffect(() => {
    if (!loaded) return
    const timer = setTimeout(save, 1400)
    return () => clearTimeout(timer)
  }, [slides, title, loaded])

  function addSlide() {
    const next = [...slides, starterSlide()]
    setSlides(next); setActive(next.length - 1)
  }
  function duplicateSlide() {
    const next = [...slides.slice(0, active + 1), { ...slide, objects: [...(slide.objects || [])] }, ...slides.slice(active + 1)]
    setSlides(next); setActive(active + 1)
  }
  function deleteSlide() {
    if (slides.length === 1) return alert("At least one slide is required.")
    const next = slides.filter((_, index) => index !== active)
    setSlides(next); setActive(Math.max(0, active - 1))
  }
  function moveSlide(direction) {
    const target = active + direction
    if (target < 0 || target >= slides.length) return
    const next = [...slides]; [next[active], next[target]] = [next[target], next[active]]
    setSlides(next); setActive(target)
  }
  function addImage() {
    const url = prompt("Enter image URL:")
    if (url) updateSlide("image", url)
  }
  function addTextObject() {
    const text = prompt("Text box content:")
    if (!text) return
    updateSlide("objects", [...(slide.objects || []), { type: "text", text }])
  }
  function addShape() {
    const text = prompt("Shape label (leave blank for a rectangle):") ?? ""
    updateSlide("objects", [...(slide.objects || []), { type: "shape", text }])
  }
  function updateObject(index, key, value) {
    const objects = [...(slide.objects || [])]
    objects[index] = { ...objects[index], [key]: value }
    updateSlide("objects", objects)
  }
  function deleteObject(index) {
    updateSlide("objects", (slide.objects || []).filter((_, i) => i !== index))
  }
  async function exportPptx() {
    const pptx = new pptxgen()
    const layout = slide.layout === "standard" ? "LAYOUT_4X3" : "LAYOUT_WIDE"
    pptx.layout = layout
    pptx.author = "Mini Office"; pptx.subject = title; pptx.title = title
    pptx.theme = { headFontFace: "Aptos Display", bodyFontFace: "Aptos", lang: "en-US" }
    slides.forEach((item, index) => {
      const page = pptx.addSlide()
      page.background = { color: item.background || "FFFFFF" }
      page.addText(item.title || "", { x: 0.7, y: 0.55, w: 11.8, h: 1.1, fontFace: "Aptos Display", fontSize: 30, bold: true, color: item.color || "20243A" })
      page.addText(item.body || "", { x: 0.8, y: 2, w: item.image ? 6.2 : 11.2, h: 4.5, fontFace: "Aptos", fontSize: 19, color: item.color || "20243A", valign: "top", paraSpaceAfterPt: 12 })
      if (item.image) page.addImage({ path: item.image, x: 7.3, y: 2, w: 5, h: 4 })
      ;(item.objects || []).forEach((obj, i) => {
        if (obj.type === "text") page.addText(obj.text || "", { x: 1, y: 5.8 + (i % 2) * 0.4, w: 5, h: 0.5, fontSize: 16, color: item.color || "20243A" })
        if (obj.type === "shape") page.addShape(pptx.ShapeType.rect, { x: 7.5, y: 5.2 + (i % 2) * 0.5, w: 2.2, h: 0.8, fill: { color: "E9E7FF" }, line: { color: "7770D8" }, text: obj.text || "" })
      })
      page.addText(`${index + 1}`, { x: 12.1, y: 7.05, w: 0.5, h: 0.2, fontSize: 9, color: "777777", align: "right" })
      if (item.notes) page.addNotes(item.notes)
    })
    try { await pptx.writeFile({ fileName: `${title || "presentation"}.pptx` }) }
    catch (error) { alert("PPTX export failed: " + error.message) }
  }
  function exportHtml() {
    const escape = value => String(value || "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char])
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>${escape(title)}</title><style>body{font-family:Arial;margin:0;background:#ddd}.slide{width:960px;min-height:540px;margin:30px auto;padding:60px;box-sizing:border-box;page-break-after:always;background:white}h1{font-size:42px}p{font-size:24px;white-space:pre-wrap}img{max-width:45%;max-height:300px;object-fit:contain}.obj{padding:15px;margin:10px;border:1px solid #aaa;display:inline-block}</style></head><body>${slides.map(s => `<section class="slide" style="background:#${escape(s.background)};color:#${escape(s.color)}"><h1>${escape(s.title)}</h1><p>${escape(s.body)}</p>${s.image ? `<img src="${escape(s.image)}">` : ""}${(s.objects || []).map(o => `<div class="obj">${escape(o.text)}</div>`).join("")}</section>`).join("")}</body></html>`
    downloadFile(`${title || "presentation"}.html`, html, "text/html")
  }
  function startShow() {
    const win = window.open("", "_blank")
    if (!win) return alert("Allow pop-ups to start the slide show.")
    const html = slides.map(s => `<section style="display:none;background:#${s.background};color:#${s.color}"><h1>${String(s.title).replace(/</g, "&lt;")}</h1><p>${String(s.body).replace(/</g, "&lt;").replace(/\n/g, "<br>")}</p>${s.image ? `<img src="${s.image}" style="max-width:60%;max-height:35vh">` : ""}</section>`).join("")
    win.document.write(`<html><head><title>${title}</title><style>*{box-sizing:border-box}body{margin:0;background:#111;font-family:Arial}section{width:100vw;height:100vh;padding:8vw;display:none;flex-direction:column;justify-content:center;align-items:center;text-align:center}section:first-child{display:flex}h1{font-size:5vw}p{font-size:2.5vw;white-space:pre-wrap;color:inherit}</style></head><body>${html}<script>let i=0,s=[...document.querySelectorAll('section')];function show(n){s[i].style.display='none';i=Math.max(0,Math.min(s.length-1,n));s[i].style.display='flex'}onkeydown=e=>{if(e.key==='ArrowRight'||e.key===' '){show(i+1)}if(e.key==='ArrowLeft'){show(i-1)}if(e.key==='Escape'){close()}}</script></body></html>`)
    win.document.close()
  }

  return (
    <div className="editor-page office-module">
      <div className="editor-heading">
        <div><p className="welcome-label">PRESENTATION EDITOR</p><h1>Mini PowerPoint</h1></div>
        <div className="editor-actions">
          <button className="secondary-button" onClick={startShow}>Slide Show</button>
          <button className="secondary-button" onClick={exportHtml}>Export HTML</button>
          <button className="secondary-button" onClick={exportPptx}>Export PPTX</button>
          <button className="primary-button" onClick={save}>{saved ? "Saved" : "Save Presentation"}</button>
        </div>
      </div>
      <input className="document-title" value={title} onChange={e => setTitle(e.target.value)} />
      <div className="presentation-editor office-presentation">
        <div className="slide-list">
          {slides.map((item, index) => <button key={index} className={`slide-thumb ${active === index ? "active" : ""}`} onClick={() => setActive(index)}>
            <small>Slide {index + 1}</small><strong>{item.title || "Untitled slide"}</strong><span>{item.body?.slice(0, 65)}</span>
          </button>)}
          <button className="add-slide" onClick={addSlide}>+ Add Slide</button>
        </div>
        <div className="slide-edit-area">
          <div className="office-slide-controls">
            <button className="secondary-button" onClick={() => moveSlide(-1)} disabled={active === 0}>Move Up</button>
            <button className="secondary-button" onClick={() => moveSlide(1)} disabled={active === slides.length - 1}>Move Down</button>
            <button className="secondary-button" onClick={duplicateSlide}>Duplicate</button>
            <button className="secondary-button" onClick={deleteSlide}>Delete Slide</button>
            <button className="secondary-button" onClick={addImage}>Add Image URL</button>
            <button className="secondary-button" onClick={addTextObject}>Add Text Box</button>
            <button className="secondary-button" onClick={addShape}>Add Shape</button>
            <label className="office-color">Background <input type="color" value={`#${slide.background || "FFFFFF"}`} onChange={e => updateSlide("background", e.target.value.slice(1))} /></label>
            <label className="office-color">Text <input type="color" value={`#${slide.color || "20243A"}`} onChange={e => updateSlide("color", e.target.value.slice(1))} /></label>
            <label>Size <select value={slide.layout || "wide"} onChange={e => updateSlide("layout", e.target.value)}><option value="wide">16:9</option><option value="standard">4:3</option></select></label>
          </div>
          <div className={`slide-canvas office-slide-canvas ${slide.layout === "standard" ? "standard" : ""}`} style={{ background: `#${slide.background || "FFFFFF"}`, color: `#${slide.color || "20243A"}` }}>
            <input className="office-slide-title" value={slide.title} onChange={e => updateSlide("title", e.target.value)} placeholder="Slide title" />
            <textarea className="office-slide-body" value={slide.body} onChange={e => updateSlide("body", e.target.value)} placeholder="Write your slide content..." />
            {slide.image && <img className="office-slide-image" src={slide.image} alt="Slide visual" />}
            {(slide.objects || []).map((obj, index) => <div className={`office-slide-object ${obj.type}`} key={index}>
              <input value={obj.text || ""} onChange={e => updateObject(index, "text", e.target.value)} aria-label={`Object ${index + 1}`} />
              <button onClick={() => deleteObject(index)} title="Remove object">Ã—</button>
            </div>)}
          </div>
          <label className="speaker-notes">Speaker notes<textarea value={slide.notes || ""} onChange={e => updateSlide("notes", e.target.value)} placeholder="Notes for this slide..." /></label>
          <p className="editor-hint">Slide {active + 1} of {slides.length}. Changes save automatically.</p>
        </div>
      </div>
    </div>
  )
}
