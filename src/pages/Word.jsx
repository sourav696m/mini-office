import { Node } from "@tiptap/core"
import { useEffect, useMemo, useState } from "react"
import { useSearchParams } from "react-router-dom"
import { EditorContent, useEditor } from "@tiptap/react"
import StarterKit from "@tiptap/starter-kit"
import Underline from "@tiptap/extension-underline"
import TextAlign from "@tiptap/extension-text-align"
import { TextStyle } from "@tiptap/extension-text-style"
import Color from "@tiptap/extension-color"
import Highlight from "@tiptap/extension-highlight"
import Link from "@tiptap/extension-link"
import Image from "@tiptap/extension-image"
import Placeholder from "@tiptap/extension-placeholder"
import { Table } from "@tiptap/extension-table"
import { TableRow } from "@tiptap/extension-table-row"
import { TableHeader } from "@tiptap/extension-table-header"
import { TableCell } from "@tiptap/extension-table-cell"
import mammoth from "mammoth"
import { createId, getFiles, saveFile, downloadFile } from "../utils/storage"

const PageBreak = Node.create({
  name: "pageBreak",
  group: "block",
  atom: true,
  parseHTML() { return [{ tag: "div[data-page-break]" }] },
  renderHTML() { return ["div", { "data-page-break": "true", class: "word-page-break" }] },
})

const pagePresets = {
  A4: { width: 794, height: 1123 },
  A3: { width: 1123, height: 1587 },
  Letter: { width: 816, height: 1056 },
  Legal: { width: 816, height: 1344 },
}

export default function Word() {
  const [params] = useSearchParams()
  const id = params.get("id")
  const [fileId, setFileId] = useState(id || createId())
  const [title, setTitle] = useState("Untitled Document")
  const [saved, setSaved] = useState(false)
  const [wordCount, setWordCount] = useState(0)
  const [loaded, setLoaded] = useState(false)
  const [revision, setRevision] = useState(0)
  const [pageSize, setPageSize] = useState("A4")
  const [orientation, setOrientation] = useState("portrait")
  const [margin, setMargin] = useState(72)
  const [zoom, setZoom] = useState(100)

  const editor = useEditor({
    extensions: [
      StarterKit, Underline, TextStyle, Color, Highlight,
      Link.configure({ openOnClick: false }), Image,
      Placeholder.configure({ placeholder: "Start writing your document..." }),
      TextAlign.configure({ types: ["heading", "paragraph"] }),
      Table.configure({ resizable: true }), TableRow, TableHeader, TableCell, PageBreak,
    ],
    content: "",
    onUpdate: ({ editor }) => {
      const text = editor.getText()
      setWordCount(text.trim() ? text.trim().split(/\s+/).length : 0)
      setSaved(false)
      setRevision(value => value + 1)
    },
  })

  useEffect(() => {
    if (!editor) return
    const file = getFiles().find(item => item.id === id && item.type === "word")
    setFileId(id || createId())
    setTitle(file?.title || "Untitled Document")
    let content = file?.content || ""
    try {
      const meta = file?.meta ? JSON.parse(file.meta) : {}
      setPageSize(meta.pageSize || "A4")
      setOrientation(meta.orientation || "portrait")
      setMargin(meta.margin ?? 72)
    } catch {}
    editor.commands.setContent(content)
    const text = editor.getText()
    setWordCount(text.trim() ? text.trim().split(/\s+/).length : 0)
    setLoaded(true)
  }, [editor, id])

  function save() {
    if (!editor || !loaded) return
    saveFile({
      id: fileId, type: "word", title: title.trim() || "Untitled Document",
      content: editor.getHTML(),
      meta: JSON.stringify({ pageSize, orientation, margin }),
    })
    setSaved(true)
  }

  useEffect(() => {
    if (!loaded || !editor) return
    const timer = setTimeout(save, 1200)
    return () => clearTimeout(timer)
  }, [title, revision, pageSize, orientation, margin, loaded])

  function exportHTML() {
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>${title}</title><style>body{font-family:Arial;max-width:900px;margin:40px auto;line-height:1.6}.word-page-break{page-break-after:always;border-top:2px dashed #aaa;margin:30px 0}</style></head><body>${editor?.getHTML() || ""}</body></html>`
    downloadFile(`${title || "document"}.html`, html, "text/html")
  }

  function addLink() {
    const url = prompt("Enter website URL:")
    if (url) editor?.chain().focus().extendMarkRange("link").setLink({ href: url }).run()
  }

  function addImage() {
    const url = prompt("Enter image URL:")
    if (url) editor?.chain().focus().setImage({ src: url }).run()
  }

  function importDocx(event) {
    const file = event.target.files?.[0]
    if (!file) return
    file.arrayBuffer().then(buffer => mammoth.convertToHtml({ arrayBuffer: buffer }))
      .then(result => {
        editor?.commands.setContent(result.value)
        setTitle(file.name.replace(/\.docx$/i, ""))
        setSaved(false)
      })
      .catch(error => alert("DOCX import failed: " + error.message))
      .finally(() => { event.target.value = "" })
  }

  function insertPageBreak() {
    editor?.chain().focus().insertContent({ type: "pageBreak" }).run()
  }

  if (!editor) return <div className="editor-page">Loading editor...</div>
  const preset = pagePresets[pageSize] || pagePresets.A4
  const paperWidth = orientation === "landscape" ? preset.height : preset.width
  const paperHeight = orientation === "landscape" ? preset.width : preset.height
  const tool = (label, action, active = false) => (
    <button type="button" className={active ? "office-tool active" : "office-tool"} onClick={action}>{label}</button>
  )

  return (
    <div className="editor-page office-module word-module">
      <div className="editor-heading">
        <div><p className="welcome-label">DOCUMENT EDITOR</p><h1>Mini Word</h1></div>
        <div className="editor-actions">
          <label className="secondary-button office-file-label">Import DOCX<input type="file" accept=".docx" hidden onChange={importDocx} /></label>
          <button className="secondary-button" onClick={() => window.print()}>Print</button>
          <button className="secondary-button" onClick={exportHTML}>Export HTML</button>
          <button className="primary-button" onClick={save}>{saved ? "Saved" : "Save Document"}</button>
        </div>
      </div>
      <input className="document-title" value={title} onChange={e => setTitle(e.target.value)} />
      <div className="word-page-settings">
        <label>Paper <select value={pageSize} onChange={e => setPageSize(e.target.value)}>{Object.keys(pagePresets).map(size => <option key={size}>{size}</option>)}</select></label>
        <label>Orientation <select value={orientation} onChange={e => setOrientation(e.target.value)}><option value="portrait">Portrait</option><option value="landscape">Landscape</option></select></label>


        <label>Margins <select value={margin} onChange={e => setMargin(Number(e.target.value))}><option value={36}>Narrow (0.5")</option><option value={72}>Normal (1")</option><option value={96}>Wide (1.33")</option></select></label>
        <label>Zoom <input type="range" min="50" max="150" step="10" value={zoom} onChange={e => setZoom(Number(e.target.value))} /> {zoom}%</label>
        <button className="secondary-button" onClick={insertPageBreak}>Insert Page Break</button>
      </div>
      <div className="toolbar office-toolbar">
        {tool("Undo", () => editor.chain().focus().undo().run())}
        {tool("Redo", () => editor.chain().focus().redo().run())}
        {tool("B", () => editor.chain().focus().toggleBold().run(), editor.isActive("bold"))}
        {tool("I", () => editor.chain().focus().toggleItalic().run(), editor.isActive("italic"))}
        {tool("U", () => editor.chain().focus().toggleUnderline().run(), editor.isActive("underline"))}
        {tool("Strike", () => editor.chain().focus().toggleStrike().run(), editor.isActive("strike"))}
        {tool("Highlight", () => editor.chain().focus().toggleHighlight().run(), editor.isActive("highlight"))}
        <select aria-label="Font size" defaultValue="16" onChange={e => editor.chain().focus().setMark("textStyle", { fontSize: `${e.target.value}px` }).run()}>
          <option value="12">12</option><option value="14">14</option><option value="16">16</option><option value="18">18</option><option value="24">24</option><option value="32">32</option>
        </select>
        <select aria-label="Text style" defaultValue="paragraph" onChange={e => e.target.value === "paragraph" ? editor.chain().focus().setParagraph().run() : editor.chain().focus().toggleHeading({ level: Number(e.target.value) }).run()}>
          <option value="paragraph">Normal</option><option value="1">Heading 1</option><option value="2">Heading 2</option><option value="3">Heading 3</option>
        </select>
        <select aria-label="Text alignment" defaultValue="left" onChange={e => editor.chain().focus().setTextAlign(e.target.value).run()}>
          <option value="left">Left</option><option value="center">Center</option><option value="right">Right</option><option value="justify">Justify</option>
        </select>
        <label className="office-color">Text <input type="color" defaultValue="#20243a" onChange={e => editor.chain().focus().setColor(e.target.value).run()} /></label>
        <label className="office-color">Highlight <input type="color" defaultValue="#fff099" onChange={e => editor.chain().focus().toggleHighlight({ color: e.target.value }).run()} /></label>
        {tool("Bullets", () => editor.chain().focus().toggleBulletList().run())}
        {tool("Numbering", () => editor.chain().focus().toggleOrderedList().run())}
        {tool("Link", addLink)}
        {tool("Image", addImage)}
        {tool("Table", () => editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run())}
        {tool("Clear", () => editor.chain().focus().clearNodes().unsetAllMarks().run())}
      </div>
      <div className="word-workspace word-pages-workspace">
        <div className="word-paper office-word-paper word-page" style={{ width: paperWidth, minHeight: paperHeight, padding: margin, transform: `scale(${zoom / 100})`, transformOrigin: "top center", maxWidth: "none" }}>
          <EditorContent editor={editor} />
        </div>
      </div>
      <p className="editor-hint">{wordCount} words Â· {editor.getText().length} characters Â· {saved ? "All changes saved" : "Changes save automatically"} Â· Page breaks can be inserted from the page controls.</p>
    </div>
  )
}
