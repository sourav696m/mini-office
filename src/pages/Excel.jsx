import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useSearchParams } from "react-router-dom"
import * as XLSX from "xlsx"
import {
  createId,
  getFiles,
  saveFile,
  downloadFile
} from "../utils/storage"
import {
  calculate,
  columnName,
  columnIndex,
  parseAddress,
  expandRange,
  selectionLabel
} from "../excel/formulaEngine"

const ROWS = 100
const COLS = 26

const FORMULAS = [
  ["SUM", "Adds numbers"],
  ["AVERAGE", "Returns the average"],
  ["MIN", "Smallest value"],
  ["MAX", "Largest value"],
  ["COUNT", "Counts numeric cells"],
  ["COUNTA", "Counts non-empty cells"],
  ["COUNTBLANK", "Counts empty cells"],
  ["PRODUCT", "Multiplies numbers"],
  ["ROUND", "Rounds a number"],
  ["ABS", "Absolute value"],
  ["IF", "Conditional result"],
  ["IFS", "Multiple conditions"],
  ["AND", "All conditions are true"],
  ["OR", "Any condition is true"],
  ["NOT", "Reverses a condition"],
  ["IFERROR", "Handles formula errors"],
  ["SUMIF", "Conditional sum"],
  ["COUNTIF", "Conditional count"],
  ["AVERAGEIF", "Conditional average"],
  ["VLOOKUP", "Vertical lookup"],
  ["HLOOKUP", "Horizontal lookup"],
  ["INDEX", "Returns a value by position"],
  ["MATCH", "Finds a position"],
  ["CONCAT", "Joins text"],
  ["LEFT", "Gets left characters"],
  ["RIGHT", "Gets right characters"],
  ["MID", "Gets middle characters"],
  ["LEN", "Counts characters"],
  ["TRIM", "Removes extra spaces"],
  ["UPPER", "Uppercase text"],
  ["LOWER", "Lowercase text"],
  ["PROPER", "Title case text"],
  ["TODAY", "Current date"],
  ["NOW", "Current date and time"],
  ["DATE", "Creates a date"],
  ["YEAR", "Gets year"],
  ["MONTH", "Gets month"],
  ["DAY", "Gets day"],
  ["MOD", "Returns remainder"],
  ["POWER", "Raises a number to a power"],
  ["SQRT", "Square root"]
].map(([name, description]) => ({
  name,
  description,
  syntax: `=${name}(...)`
}))

function freshSheet(name = "Sheet1") {
  return {
    name,
    cells: {},
    styles: {},
    widths: {},
    hiddenRows: []
  }
}

function displayValue(value, style = {}) {
  if (value === "" || value === null || value === undefined) return ""

  const number = Number(value)

  if (style.numberFormat === "currency" && Number.isFinite(number)) {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 2
    }).format(number)
  }

  if (style.numberFormat === "percent" && Number.isFinite(number)) {
    return `${(number * 100).toFixed(2).replace(/\.?0+$/, "")}%`
  }

  if (style.numberFormat === "date" && Number.isFinite(number)) {
    return new Date(Date.UTC(1899, 11, 30) + number * 86400000)
      .toLocaleDateString("en-IN")
  }

  return String(value)
}

function getRangeBounds(start, end) {
  const a = parseAddress(start)
  const b = parseAddress(end)

  if (!a || !b) return null

  return {
    minRow: Math.min(a.row, b.row),
    maxRow: Math.max(a.row, b.row),
    minCol: Math.min(a.col, b.col),
    maxCol: Math.max(a.col, b.col)
  }
}

export default function Excel() {
  const [params] = useSearchParams()
  const routeId = params.get("id")

  const [fileId, setFileId] = useState(routeId || createId())
  const [title, setTitle] = useState("Untitled Spreadsheet")
  const [sheets, setSheets] = useState([freshSheet()])
  const [activeSheet, setActiveSheet] = useState(0)
  const [selected, setSelected] = useState("A1")
  const [rangeStart, setRangeStart] = useState("A1")
  const [rangeEnd, setRangeEnd] = useState("A1")
  const [isSelecting, setIsSelecting] = useState(false)
  const [editingCell, setEditingCell] = useState(null)
  const [formulaInput, setFormulaInput] = useState("")
  const [saved, setSaved] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const [showSuggestions, setShowSuggestions] = useState(false)
  const [suggestionIndex, setSuggestionIndex] = useState(0)
  const [findText, setFindText] = useState("")
  const [replaceText, setReplaceText] = useState("")
  const [showFind, setShowFind] = useState(false)
  const [filterColumn, setFilterColumn] = useState("")
  const [filterText, setFilterText] = useState("")
  const [showFilter, setShowFilter] = useState(false)
  const [history, setHistory] = useState([])
  const [future, setFuture] = useState([])

  const gridRef = useRef(null)
  const formulaRef = useRef(null)
  const formulaSelecting = useRef(false)
  const formulaCaret = useRef(0)
  const startRef = useRef("A1")
  const endRef = useRef("A1")
  const selectingRef = useRef(false)
  const formulaValueRef = useRef("")
  const suppressFormulaSync = useRef(false)
  const clipboardRef = useRef(null)

  const sheet = sheets[activeSheet] || freshSheet()
  const cells = sheet.cells || {}
  const styles = sheet.styles || {}
  const selectedValue = cells[selected] ?? ""

  formulaValueRef.current = formulaInput

  const selectedAddresses = useMemo(
    () => expandRange(selectionLabel(rangeStart, rangeEnd)),
    [rangeStart, rangeEnd]
  )

  const selectedSet = useMemo(
    () => new Set(selectedAddresses),
    [selectedAddresses]
  )

  const selectedStyle = styles[selected] || {}

  const formulaResult = useMemo(
    () => calculate(selectedValue, cells),
    [selectedValue, cells]
  )

  const selectionStats = useMemo(() => {
    const values = selectedAddresses
      .map(address => calculate(cells[address] ?? "", cells))
      .filter(value => value !== "" && value !== null && value !== undefined)
      .map(Number)
      .filter(Number.isFinite)

    return {
      sum: values.reduce((a, b) => a + b, 0),
      count: values.length,
      average: values.length
        ? values.reduce((a, b) => a + b, 0) / values.length
        : 0
    }
  }, [selectedAddresses, cells])

  const suggestions = useMemo(() => {
    const match = formulaInput.match(/(?:^|[,(])\s*=?([A-Z]*)$/i)
    if (!match || !formulaInput.includes("=")) return []

    const query = match[1].toUpperCase()
    return FORMULAS.filter(item => item.name.startsWith(query))
  }, [formulaInput])

  useEffect(() => {
    const file = getFiles().find(
      item => item.id === routeId && item.type === "excel"
    )

    setFileId(routeId || createId())
    setTitle(file?.title || "Untitled Spreadsheet")

    if (file?.content) {
      try {
        const parsed = JSON.parse(file.content)

        if (Array.isArray(parsed?.sheets)) {
          setSheets(parsed.sheets.map(item => ({
            ...freshSheet(item.name),
            ...item,
            cells: item.cells || {},
            styles: item.styles || {},
            widths: item.widths || {},
            hiddenRows: item.hiddenRows || []
          })))
        } else {
          setSheets([{ ...freshSheet(), cells: parsed || {} }])
        }
      } catch {
        setSheets([freshSheet()])
      }
    } else {
      setSheets([freshSheet()])
    }

    setActiveSheet(0)
    setSelected("A1")
    setRangeStart("A1")
    setRangeEnd("A1")
    setLoaded(true)
  }, [routeId])

  useEffect(() => {
    if (suppressFormulaSync.current) {
      suppressFormulaSync.current = false
      return
    }

    if (formulaSelecting.current) return

    setFormulaInput(String(selectedValue ?? ""))
    setShowSuggestions(false)
  }, [selected, selectedValue])

  const save = useCallback(() => {
    if (!loaded) return

    saveFile({
      id: fileId,
      type: "excel",
      title: title.trim() || "Untitled Spreadsheet",
      content: JSON.stringify({ sheets })
    })

    setSaved(true)
  }, [loaded, fileId, title, sheets])

  useEffect(() => {
    if (!loaded) return

    const timer = setTimeout(save, 800)
    return () => clearTimeout(timer)
  }, [save, loaded])

  function rememberHistory() {
    setHistory(previous => [
      ...previous.slice(-49),
      JSON.stringify(sheets)
    ])
    setFuture([])
  }

  function updateSheet(updater) {
    rememberHistory()
    setSheets(previous => previous.map((item, index) =>
      index === activeSheet ? updater(item) : item
    ))
    setSaved(false)
  }

  function updateCell(address, value) {
    setSheets(previous => previous.map((item, index) => {
      if (index !== activeSheet) return item

      return {
        ...item,
        cells: { ...item.cells, [address]: value }
      }
    }))
    setSaved(false)
  }

  function commitFormula() {
    updateCell(selected, formulaInput)
    setEditingCell(null)
    setShowSuggestions(false)
  }

  function selectCell(address, extend = false) {
    setSelected(address)

    if (extend) {
      endRef.current = address
      setRangeEnd(address)
    } else {
      startRef.current = address
      endRef.current = address
      setRangeStart(address)
      setRangeEnd(address)
    }
  }

  function beginSelection(address, event) {
    const formulaFocused = document.activeElement === formulaRef.current

    if (formulaFocused) {
      event.preventDefault()
      formulaSelecting.current = true
      formulaCaret.current =
        formulaRef.current.selectionStart ?? formulaInput.length
    }

    if (event.shiftKey && !formulaFocused) {
      endRef.current = address
      setRangeEnd(address)
      setSelected(address)
      selectingRef.current = true
      setIsSelecting(true)
      return
    }

    startRef.current = address
    endRef.current = address
    selectingRef.current = true

    setSelected(address)
    setRangeStart(address)
    setRangeEnd(address)
    setIsSelecting(true)
    setEditingCell(null)
  }

  function extendSelection(address) {
    if (!selectingRef.current) return

    endRef.current = address
    setRangeEnd(address)
    setSelected(address)
  }

  function finishSelection() {
    selectingRef.current = false
    setIsSelecting(false)

    if (!formulaSelecting.current) return

    const start = startRef.current
    const end = endRef.current
    const range = selectionLabel(start, end)
    const current = formulaValueRef.current
    const position = Math.min(formulaCaret.current, current.length)

    const next =
      current.slice(0, position) +
      range +
      current.slice(position)

    formulaSelecting.current = false
    suppressFormulaSync.current = true
    setFormulaInput(next)
    setShowSuggestions(false)

    requestAnimationFrame(() => {
      const input = formulaRef.current
      if (!input) return

      input.focus()
      const cursor = position + range.length
      input.setSelectionRange(cursor, cursor)
    })
  }

  useEffect(() => {
    window.addEventListener("mouseup", finishSelection)
    return () => window.removeEventListener("mouseup", finishSelection)
  })

  function focusCell(address) {
    requestAnimationFrame(() => {
      const input = gridRef.current?.querySelector(
        `[data-cell="${address}"]`
      )
      input?.focus()
      input?.select()
    })
  }

  function moveSelection(key, extend = false) {
    const parsed = parseAddress(selected)
    if (!parsed) return

    let row = parsed.row
    let col = parsed.col

    if (key === "ArrowUp") row = Math.max(1, row - 1)
    if (key === "ArrowDown") row = Math.min(ROWS, row + 1)
    if (key === "ArrowLeft") col = Math.max(0, col - 1)
    if (key === "ArrowRight") col = Math.min(COLS - 1, col + 1)

    const next = `${columnName(col)}${row}`

    if (extend) {
      selectCell(next, true)
    } else {
      selectCell(next)
    }

    focusCell(next)
  }

  function applyStyle(patch) {
    updateSheet(item => {
      const nextStyles = { ...item.styles }

      selectedAddresses.forEach(address => {
        nextStyles[address] = {
          ...(nextStyles[address] || {}),
          ...patch
        }
      })

      return { ...item, styles: nextStyles }
    })
  }

  function clearFormatting() {
    updateSheet(item => {
      const nextStyles = { ...item.styles }
      selectedAddresses.forEach(address => delete nextStyles[address])
      return { ...item, styles: nextStyles }
    })
  }

  function addSheet() {
    rememberHistory()
    const next = [...sheets, freshSheet(`Sheet${sheets.length + 1}`)]
    setSheets(next)
    setActiveSheet(next.length - 1)
    selectCell("A1")
  }

  function renameSheet(index) {
    const name = prompt("New sheet name:", sheets[index].name)
    if (!name?.trim()) return

    rememberHistory()
    setSheets(previous => previous.map((item, i) =>
      i === index
        ? { ...item, name: name.trim().slice(0, 31) }
        : item
    ))
  }

  function deleteSheet(index) {
    if (sheets.length === 1) {
      alert("At least one worksheet is required.")
      return
    }

    if (!confirm(`Delete ${sheets[index].name}?`)) return

    rememberHistory()
    const next = sheets.filter((_, i) => i !== index)
    setSheets(next)
    setActiveSheet(Math.min(activeSheet, next.length - 1))
    selectCell("A1")
  }

  function pasteRange(text, startAddress = selected) {
    const rows = text.replace(/\r/g, "").split("\n")
    if (rows.at(-1) === "") rows.pop()

    const start = parseAddress(startAddress)
    if (!start) return

    rememberHistory()

    setSheets(previous => previous.map((item, index) => {
      if (index !== activeSheet) return item

      const next = { ...item.cells }

      rows.forEach((line, rowOffset) => {
        line.split("\t").forEach((value, colOffset) => {
          const row = start.row + rowOffset
          const col = start.col + colOffset

          if (row <= ROWS && col < COLS) {
            next[`${columnName(col)}${row}`] = value
          }
        })
      })

      return { ...item, cells: next }
    }))

    setSaved(false)
  }

  async function copySelection(cut = false) {
    const bounds = getRangeBounds(rangeStart, rangeEnd)
    if (!bounds) return

    const matrix = []

    for (let row = bounds.minRow; row <= bounds.maxRow; row++) {
      const line = []

      for (let col = bounds.minCol; col <= bounds.maxCol; col++) {
        const address = `${columnName(col)}${row}`
        line.push(cells[address] ?? "")
      }

      matrix.push(line)
    }

    const text = matrix.map(row => row.join("\t")).join("\n")
    clipboardRef.current = text

    try {
      await navigator.clipboard.writeText(text)
    } catch {
      // Internal clipboard remains available.
    }

    if (cut) {
      rememberHistory()
      setSheets(previous => previous.map((item, index) => {
        if (index !== activeSheet) return item

        const next = { ...item.cells }
        selectedAddresses.forEach(address => delete next[address])
        return { ...item, cells: next }
      }))
    }
  }

  function undo() {
    if (!history.length) return

    const previous = history[history.length - 1]
    setFuture(items => [...items, JSON.stringify(sheets)])
    setHistory(items => items.slice(0, -1))
    setSheets(JSON.parse(previous))
    setSaved(false)
  }

  function redo() {
    if (!future.length) return

    const next = future[future.length - 1]
    setHistory(items => [...items, JSON.stringify(sheets)])
    setFuture(items => items.slice(0, -1))
    setSheets(JSON.parse(next))
    setSaved(false)
  }

  function handleGridKeyDown(event) {
    if (event.target.tagName === "INPUT") return

    if (event.ctrlKey && event.key.toLowerCase() === "c") {
      event.preventDefault()
      copySelection(false)
    } else if (event.ctrlKey && event.key.toLowerCase() === "x") {
      event.preventDefault()
      copySelection(true)
    } else if (event.ctrlKey && event.key.toLowerCase() === "v") {
      event.preventDefault()
      navigator.clipboard?.readText().then(text => {
        if (text) pasteRange(text)
      }).catch(() => {
        if (clipboardRef.current) pasteRange(clipboardRef.current)
      })
    } else if (event.ctrlKey && event.key.toLowerCase() === "z") {
      event.preventDefault()
      undo()
    } else if (event.ctrlKey && event.key.toLowerCase() === "y") {
      event.preventDefault()
      redo()
    } else if (event.key.startsWith("Arrow")) {
      event.preventDefault()
      moveSelection(event.key, event.shiftKey)
    } else if (event.key === "Delete" || event.key === "Backspace") {
      event.preventDefault()
      rememberHistory()
      setSheets(previous => previous.map((item, index) => {
        if (index !== activeSheet) return item
        const next = { ...item.cells }
        selectedAddresses.forEach(address => delete next[address])
        return { ...item, cells: next }
      }))
    } else if (event.key === "Enter") {
      event.preventDefault()
      moveSelection("ArrowDown")
    } else if (event.key === "Tab") {
      event.preventDefault()
      moveSelection(event.shiftKey ? "ArrowLeft" : "ArrowRight")
    } else if (event.key.length === 1 && !event.ctrlKey && !event.altKey) {
      updateCell(selected, event.key)
      setEditingCell(selected)
      focusCell(selected)
    } else if (event.key === "F2") {
      event.preventDefault()
      setEditingCell(selected)
      focusCell(selected)
    }
  }

  function sortSelectedColumn(direction) {
    const parsed = parseAddress(selected)
    if (!parsed) return

    rememberHistory()

    setSheets(previous => previous.map((item, index) => {
      if (index !== activeSheet) return item

      const entries = []
      for (let row = 1; row <= ROWS; row++) {
        const address = `${columnName(parsed.col)}${row}`
        const value = item.cells[address]
        if (value !== undefined && value !== "") entries.push(value)
      }

      entries.sort((a, b) => {
        const na = Number(a)
        const nb = Number(b)
        const numericSort = Number.isFinite(na) && Number.isFinite(nb)
        const result = numericSort
          ? na - nb
          : String(a).localeCompare(String(b), undefined, { numeric: true })
        return direction === "desc" ? -result : result
      })

      const next = { ...item.cells }

      for (let row = 1; row <= ROWS; row++) {
        delete next[`${columnName(parsed.col)}${row}`]
      }

      entries.forEach((value, index) => {
        next[`${columnName(parsed.col)}${index + 1}`] = value
      })

      return { ...item, cells: next }
    }))
  }

  function replaceAll() {
    if (!findText) return

    rememberHistory()

    setSheets(previous => previous.map((item, index) => {
      if (index !== activeSheet) return item

      const next = { ...item.cells }

      Object.keys(next).forEach(address => {
        if (String(next[address]).includes(findText)) {
          next[address] = String(next[address]).split(findText).join(replaceText)
        }
      })

      return { ...item, cells: next }
    }))
  }

  function exportXlsx() {
    const workbook = XLSX.utils.book_new()

    sheets.forEach(item => {
      const matrix = []

      for (let row = 1; row <= ROWS; row++) {
        matrix.push(Array.from({ length: COLS }, (_, col) => {
          const value = item.cells[`${columnName(col)}${row}`] ?? ""

          if (typeof value === "string" && value.startsWith("=")) {
            return { f: value.slice(1) }
          }

          if (value !== "" && Number.isFinite(Number(value))) {
            return Number(value)
          }

          return value
        }))
      }

      const worksheet = XLSX.utils.aoa_to_sheet(matrix)

      Object.entries(item.styles || {}).forEach(([address, style]) => {
        if (!worksheet[address]) return

        worksheet[address].s = {
          font: {
            bold: style.fontWeight === "bold",
            italic: style.fontStyle === "italic",
            underline: style.textDecoration === "underline",
            color: style.color
              ? { rgb: style.color.replace("#", "").toUpperCase() }
              : undefined
          },
          fill: style.backgroundColor
            ? {
                patternType: "solid",
                fgColor: { rgb: style.backgroundColor.replace("#", "").toUpperCase() }
              }
            : undefined,
          alignment: { horizontal: style.textAlign || "left" }
        }
      })

      XLSX.utils.book_append_sheet(
        workbook,
        worksheet,
        (item.name || "Sheet").slice(0, 31)
      )
    })

    XLSX.writeFile(workbook, `${title || "spreadsheet"}.xlsx`)
  }

  function exportCsv() {
    const matrix = Array.from({ length: ROWS }, (_, row) =>
      Array.from({ length: COLS }, (_, col) =>
        calculate(cells[`${columnName(col)}${row + 1}`] ?? "", cells)
      )
    )

    const csv = matrix.map(row =>
      row.map(value => `"${String(value ?? "").replace(/"/g, '""')}"`).join(",")
    ).join("\r\n")

    downloadFile(`${title || "spreadsheet"}.csv`, csv, "text/csv;charset=utf-8")
  }

  async function importFile(event) {
    const file = event.target.files?.[0]
    if (!file) return

    try {
      const data = await file.arrayBuffer()
      const workbook = XLSX.read(data, { type: "array", cellFormula: true })

      const imported = workbook.SheetNames.map(name => {
        const worksheet = workbook.Sheets[name]
        const importedCells = {}

        Object.keys(worksheet)
          .filter(key => !key.startsWith("!"))
          .forEach(address => {
            const cell = worksheet[address]

            if (cell.f) importedCells[address] = `=${cell.f}`
            else if (cell.v !== undefined) importedCells[address] = String(cell.v)
          })

        return { ...freshSheet(name), cells: importedCells }
      })

      rememberHistory()
      setSheets(imported.length ? imported : [freshSheet()])
      setActiveSheet(0)
      selectCell("A1")
      setTitle(file.name.replace(/\.(xlsx|xls|csv)$/i, ""))
      setSaved(false)
    } catch (error) {
      alert(`Import failed: ${error.message}`)
    }

    event.target.value = ""
  }

  function insertSuggestion(item) {
    const input = formulaRef.current
    if (!input) return

    const cursor = input.selectionStart ?? formulaInput.length
    const before = formulaInput.slice(0, cursor)
    const match = before.match(/(?:^|[,(])\s*=?[A-Z]*$/i)

    if (!match) return

    const start = match.index + match[0].length
    const next = formulaInput.slice(0, start) + `${item.name}(` + formulaInput.slice(cursor)

    setFormulaInput(next)
    setShowSuggestions(false)

    requestAnimationFrame(() => {
      input.focus()
      const position = start + item.name.length + 1
      input.setSelectionRange(position, position)
    })
  }

  function handleFormulaKeyDown(event) {
    if (showSuggestions && suggestions.length) {
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault()
        setSuggestionIndex(index =>
          event.key === "ArrowDown"
            ? (index + 1) % suggestions.length
            : (index - 1 + suggestions.length) % suggestions.length
        )
        return
      }

      if (event.key === "Tab") {
        event.preventDefault()
        insertSuggestion(suggestions[suggestionIndex] || suggestions[0])
        return
      }

      if (event.key === "Escape") {
        setShowSuggestions(false)
        return
      }
    }

    if (event.key === "Enter") {
      event.preventDefault()
      commitFormula()
      moveSelection("ArrowDown")
    }
  }

  const columns = Array.from({ length: COLS }, (_, index) => columnName(index))
  const rows = Array.from({ length: ROWS }, (_, index) => index + 1)

  const visibleRows = rows.filter(row => {
    if (sheet.hiddenRows?.includes(row)) return false
    if (!filterText || !filterColumn) return true

    const value = String(cells[`${filterColumn}${row}`] ?? "").toLowerCase()
    return value.includes(filterText.toLowerCase())
  })

  return (
    <div className="editor-page office-module excel-module">
      <div className="editor-heading">
        <div>
          <p className="welcome-label">SPREADSHEET EDITOR</p>
          <h1>Mini Excel</h1>
        </div>

        <div className="editor-actions">
          <label className="secondary-button office-file-label">
            Import XLSX/CSV
            <input hidden type="file" accept=".xlsx,.xls,.csv" onChange={importFile} />
          </label>
          <button className="secondary-button" onClick={exportCsv}>Export CSV</button>
          <button className="secondary-button" onClick={exportXlsx}>Export XLSX</button>
          <button className="primary-button" onClick={save}>
            {saved ? "Saved" : "Save Workbook"}
          </button>
        </div>
      </div>

      <input
        className="document-title"
        value={title}
        onChange={event => {
          setTitle(event.target.value)
          setSaved(false)
        }}
      />

      <div className="excel-action-toolbar">
        <button onClick={undo} disabled={!history.length}>↶ Undo</button>
        <button onClick={redo} disabled={!future.length}>↷ Redo</button>
        <span className="excel-toolbar-divider" />
        <button onClick={() => copySelection(false)}>Copy</button>
        <button onClick={() => copySelection(true)}>Cut</button>
        <button onClick={() => pasteRange(clipboardRef.current || "")} disabled={!clipboardRef.current}>Paste</button>
        <span className="excel-toolbar-divider" />
        <button onClick={() => setShowFind(value => !value)}>Find / Replace</button>
        <button onClick={() => setShowFilter(value => !value)}>Filter</button>
        <button onClick={() => sortSelectedColumn("asc")}>Sort A→Z</button>
        <button onClick={() => sortSelectedColumn("desc")}>Sort Z→A</button>
      </div>

      {showFind && (
        <div className="excel-find-panel">
          <input value={findText} onChange={event => setFindText(event.target.value)} placeholder="Find text..." />
          <input value={replaceText} onChange={event => setReplaceText(event.target.value)} placeholder="Replace with..." />
          <button onClick={replaceAll}>Replace all</button>
          <button onClick={() => setShowFind(false)}>Close</button>
        </div>
      )}

      {showFilter && (
        <div className="excel-find-panel">
          <select value={filterColumn} onChange={event => setFilterColumn(event.target.value)}>
            <option value="">Choose column</option>
            {columns.map(column => <option key={column} value={column}>{column}</option>)}
          </select>
          <input value={filterText} onChange={event => setFilterText(event.target.value)} placeholder="Show rows containing..." />
          <button onClick={() => { setFilterColumn(""); setFilterText("") }}>Clear filter</button>
          <button onClick={() => setShowFilter(false)}>Close</button>
        </div>
      )}

      <div className="excel-format-toolbar">
        <button className={selectedStyle.fontWeight === "bold" ? "active" : ""} title="Bold" onClick={() => applyStyle({ fontWeight: selectedStyle.fontWeight === "bold" ? "normal" : "bold" })}><b>B</b></button>
        <button className={selectedStyle.fontStyle === "italic" ? "active" : ""} title="Italic" onClick={() => applyStyle({ fontStyle: selectedStyle.fontStyle === "italic" ? "normal" : "italic" })}><i>I</i></button>
        <button className={selectedStyle.textDecoration === "underline" ? "active" : ""} title="Underline" onClick={() => applyStyle({ textDecoration: selectedStyle.textDecoration ? "" : "underline" })}><u>U</u></button>
        <label>Text <input type="color" value={selectedStyle.color || "#20243a"} onChange={event => applyStyle({ color: event.target.value })} /></label>
        <label>Fill <input type="color" value={selectedStyle.backgroundColor || "#ffffff"} onChange={event => applyStyle({ backgroundColor: event.target.value })} /></label>
        <select value={selectedStyle.textAlign || "left"} onChange={event => applyStyle({ textAlign: event.target.value })}>
          <option value="left">Left</option>
          <option value="center">Center</option>
          <option value="right">Right</option>
        </select>
        <select value={selectedStyle.numberFormat || "general"} onChange={event => applyStyle({ numberFormat: event.target.value })}>
          <option value="general">General</option>
          <option value="currency">Currency ₹</option>
          <option value="percent">Percentage</option>
          <option value="date">Date</option>
        </select>
        <button onClick={() => applyStyle({ border: "1px solid #777" })}>Borders</button>
        <button onClick={clearFormatting}>Clear style</button>
      </div>

      <div className="office-formula-row excel-formula-row">
        <strong>{selectionLabel(rangeStart, rangeEnd)}</strong>
        <input
          ref={formulaRef}
          aria-label="Formula bar"
          value={formulaInput}
          onChange={event => {
            setFormulaInput(event.target.value)
            setSuggestionIndex(0)
            setShowSuggestions(event.target.value.includes("="))
          }}
          onFocus={() => {
            if (formulaInput.includes("=")) setShowSuggestions(true)
          }}
          onKeyDown={handleFormulaKeyDown}
          placeholder="Enter value or formula, e.g. =SUM(A1:A10)"
        />
        <span>Result: <b>{String(formulaResult)}</b></span>
        <button className="secondary-button" onClick={commitFormula}>Apply</button>

        {showSuggestions && suggestions.length > 0 && (
          <div className="excel-suggestions">
            {suggestions.map((item, index) => (
              <button
                type="button"
                key={item.name}
                className={index === suggestionIndex ? "active" : ""}
                onMouseDown={event => event.preventDefault()}
                onClick={() => insertSuggestion(item)}
              >
                <b>{item.name}</b>
                <small>{item.syntax} · {item.description}</small>
              </button>
            ))}
          </div>
        )}
      </div>

      <div
        className="office-sheet-wrap excel-grid-scroll"
        ref={gridRef}
        tabIndex={0}
        onKeyDown={handleGridKeyDown}
      >
        <table className="spreadsheet office-spreadsheet">
          <thead>
            <tr>
              <th className="office-row-head">#</th>
              {columns.map(column => (
                <th key={column}>{column}</th>
              ))}
            </tr>
          </thead>

          <tbody>
            {visibleRows.map(row => (
              <tr key={row}>
                <th className="office-row-head">{row}</th>

                {columns.map(column => {
                  const address = `${column}${row}`
                  const style = styles[address] || {}
                  const rawValue = cells[address] ?? ""
                  const calculated = calculate(rawValue, cells)
                  const shown = displayValue(calculated, style)
                  const inRange = selectedSet.has(address)
                  const isActive = selected === address

                  return (
                    <td
                      key={address}
                      data-address={address}
                      className={inRange ? "selected-cell" : ""}
                      style={{
                        border: style.border || undefined,
                        outline: isActive ? "2px solid #6c63cf" : undefined,
                        outlineOffset: isActive ? "-2px" : undefined
                      }}
                      onMouseDown={event => beginSelection(address, event)}
                      onMouseEnter={() => extendSelection(address)}
                    >
                      <input
                        data-cell={address}
                        aria-label={address}
                        value={String(editingCell === address ? rawValue : shown)}
                        style={{
                          fontWeight: style.fontWeight,
                          fontStyle: style.fontStyle,
                          textDecoration: style.textDecoration,
                          color: style.color,
                          backgroundColor: style.backgroundColor,
                          textAlign: style.textAlign
                        }}
                        onFocus={() => {
                          setSelected(address)
                          setEditingCell(address)
                        }}
                        onChange={event => updateCell(address, event.target.value)}
                        onBlur={() => setEditingCell(null)}
                        onKeyDown={event => {
                          if (
                            ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(event.key) &&
                            event.target.selectionStart === event.target.selectionEnd &&
                            (
                              event.key === "ArrowUp" ||
                              event.key === "ArrowDown" ||
                              (event.key === "ArrowLeft" && event.target.selectionStart === 0) ||
                              (event.key === "ArrowRight" && event.target.selectionStart === event.target.value.length)
                            )
                          ) {
                            event.preventDefault()
                            moveSelection(event.key, event.shiftKey)
                          } else if (event.key === "Enter") {
                            event.preventDefault()
                            setEditingCell(null)
                            moveSelection(event.shiftKey ? "ArrowUp" : "ArrowDown")
                          } else if (event.key === "Tab") {
                            event.preventDefault()
                            setEditingCell(null)
                            moveSelection(event.shiftKey ? "ArrowLeft" : "ArrowRight")
                          } else if (event.key === "Escape") {
                            event.preventDefault()
                            setEditingCell(null)
                            setFormulaInput(String(rawValue))
                          } else if (event.ctrlKey && event.key.toLowerCase() === "z") {
                            event.preventDefault()
                            undo()
                          }
                        }}
                        onPaste={event => {
                          const text = event.clipboardData.getData("text")
                          if (text.includes("\t") || text.includes("\n")) {
                            event.preventDefault()
                            pasteRange(text, address)
                          }
                        }}
                      />
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="office-sheet-tabs">
        {sheets.map((item, index) => (
          <div className="office-sheet-tab" key={`${item.name}-${index}`}>
            <button
              className={activeSheet === index ? "active" : ""}
              onClick={() => {
                setActiveSheet(index)
                selectCell("A1")
                setEditingCell(null)
              }}
              onDoubleClick={() => renameSheet(index)}
            >
              {item.name}
            </button>
            <button title="Delete sheet" onClick={() => deleteSheet(index)}>×</button>
          </div>
        ))}
        <button onClick={addSheet}>+ Add Sheet</button>
      </div>

      <div className="excel-status-bar">
        <span>Selection: <b>{selectionLabel(rangeStart, rangeEnd)}</b></span>
        <span>Average: <b>{selectionStats.average.toFixed(2)}</b></span>
        <span>Count: <b>{selectionStats.count}</b></span>
        <span>Sum: <b>{selectionStats.sum}</b></span>
        <span>{saved ? "All changes saved" : "Unsaved changes"}</span>
      </div>

      <p className="editor-hint">
        100 rows × 26 columns · Drag to select ranges · Shift + Arrow to extend selection ·
        Ctrl+C / Ctrl+X / Ctrl+V · Ctrl+Z / Ctrl+Y · Enter moves down · Tab moves right.
        Double-click a sheet tab to rename it.
      </p>
    </div>
  )
}
