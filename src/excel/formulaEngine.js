const COLS = 26
const ROWS = 100

export function columnName(index) {
  let result = ""
  let number = index + 1

  while (number > 0) {
    const remainder = (number - 1) % 26
    result = String.fromCharCode(65 + remainder) + result
    number = Math.floor((number - 1) / 26)
  }

  return result
}

export function columnIndex(name) {
  return [...name.toUpperCase()].reduce(
    (total, char) => total * 26 + char.charCodeAt(0) - 64,
    0
  ) - 1
}

export function parseAddress(address) {
  const match = String(address).toUpperCase().match(/^([A-Z]+)(\d+)$/)
  if (!match) return null

  return {
    col: columnIndex(match[1]),
    row: Number(match[2])
  }
}

export function expandRange(range) {
  const [start, end = start] = range.split(":")
  const a = parseAddress(start)
  const b = parseAddress(end)

  if (!a || !b) return []

  const result = []

  for (let row = Math.min(a.row, b.row); row <= Math.max(a.row, b.row); row++) {
    for (let col = Math.min(a.col, b.col); col <= Math.max(a.col, b.col); col++) {
      if (row >= 1 && row <= ROWS && col >= 0 && col < COLS) {
        result.push(`${columnName(col)}${row}`)
      }
    }
  }

  return result
}

export function selectionLabel(start, end) {
  return start === end ? start : `${start}:${end}`
}

function tokenize(source) {
  const tokens = []
  const pattern = /\s*(?:(\d+(?:\.\d*)?(?:[eE][+-]?\d+)?)|("(?:[^"]|"")*")|(\$?[A-Z]{1,3}\$?\d+)|([A-Z_][A-Z0-9_.]*)|(<=|>=|<>|[+\-*/^&%=<>:,()]))/gy
  let position = 0

  while (position < source.length) {
    pattern.lastIndex = position
    const match = pattern.exec(source)

    if (!match) throw new Error("#VALUE!")

    position = pattern.lastIndex

    if (match[1]) tokens.push({ type: "number", value: Number(match[1]) })
    else if (match[2]) tokens.push({ type: "string", value: match[2].slice(1, -1).replace(/""/g, '"') })
    else if (match[3]) tokens.push({ type: "reference", value: match[3].replace(/\$/g, "").toUpperCase() })
    else if (match[4]) tokens.push({ type: "identifier", value: match[4].toUpperCase() })
    else if (match[5]) tokens.push({ type: "operator", value: match[5] })
  }

  return tokens
}

function flatten(values) {
  return values.flat(Infinity)
}

function numeric(value) {
  if (value === "" || value === null || value === undefined) return 0
  if (typeof value === "boolean") return value ? 1 : 0

  const result = Number(value)
  if (!Number.isFinite(result)) throw new Error("#VALUE!")

  return result
}

function compare(left, operator, right) {
  const a = Number(left)
  const b = Number(right)
  const numericComparison =
    left !== "" && right !== "" &&
    Number.isFinite(a) && Number.isFinite(b)

  const x = numericComparison ? a : String(left).toLowerCase()
  const y = numericComparison ? b : String(right).toLowerCase()

  switch (operator) {
    case "=": return x === y
    case "<>": return x !== y
    case ">": return x > y
    case "<": return x < y
    case ">=": return x >= y
    case "<=": return x <= y
    default: return false
  }
}

function evaluateFunction(name, args, context) {
  const flat = flatten(args)
  const values = flat.filter(value => value !== "" && value !== null && value !== undefined)
  const numbers = values
    .filter(value => typeof value !== "boolean" && value !== "")
    .map(Number)
    .filter(Number.isFinite)

  const sum = numbers.reduce((total, value) => total + value, 0)

  switch (name) {
    case "SUM":
      return sum

    case "PRODUCT":
      return numbers.reduce((total, value) => total * value, 1)

    case "AVERAGE":
    case "AVERAGEA":
      return numbers.length ? sum / numbers.length : "#DIV/0!"

    case "MIN":
      return numbers.length ? Math.min(...numbers) : 0

    case "MAX":
      return numbers.length ? Math.max(...numbers) : 0

    case "COUNT":
      return numbers.length

    case "COUNTA":
      return values.length

    case "COUNTBLANK":
      return flat.filter(value => value === "" || value === null || value === undefined).length

    case "ABS":
      return Math.abs(numeric(args[0]?.[0] ?? args[0]))

    case "ROUND":
      return Number(numeric(args[0]?.[0] ?? args[0]).toFixed(
        Math.max(-10, Math.min(10, numeric(args[1]?.[0] ?? args[1] ?? 0)))
      ))

    case "ROUNDUP": {
      const n = numeric(args[0]?.[0] ?? args[0])
      const digits = numeric(args[1]?.[0] ?? args[1] ?? 0)
      const factor = 10 ** digits
      return Math.sign(n) * Math.ceil(Math.abs(n) * factor) / factor
    }

    case "ROUNDDOWN": {
      const n = numeric(args[0]?.[0] ?? args[0])
      const digits = numeric(args[1]?.[0] ?? args[1] ?? 0)
      const factor = 10 ** digits
      return Math.sign(n) * Math.floor(Math.abs(n) * factor) / factor
    }

    case "INT":
      return Math.floor(numeric(args[0]?.[0] ?? args[0]))

    case "MOD": {
      const a = numeric(args[0]?.[0] ?? args[0])
      const b = numeric(args[1]?.[0] ?? args[1])
      if (!b) return "#DIV/0!"
      return a % b
    }

    case "POWER":
      return numeric(args[0]?.[0] ?? args[0]) ** numeric(args[1]?.[0] ?? args[1])

    case "SQRT": {
      const n = numeric(args[0]?.[0] ?? args[0])
      return n < 0 ? "#NUM!" : Math.sqrt(n)
    }

    case "IF": {
      const condition = args[0]
      return condition
        ? (args[1] ?? "")
        : (args[2] ?? "")
    }

    case "IFS":
      for (let i = 0; i < args.length - 1; i += 2) {
        if (args[i]) return args[i + 1]
      }
      return "#N/A"

    case "AND":
      return args.every(Boolean)

    case "OR":
      return args.some(Boolean)

    case "NOT":
      return !args[0]

    case "IFERROR":
      return typeof args[0] === "string" && args[0].startsWith("#")
        ? (args[1] ?? "")
        : args[0]

    case "CONCAT":
    case "CONCATENATE":
      return flat.map(value => String(value ?? "")).join("")

    case "LEFT": {
      const value = String(args[0] ?? "")
      return value.slice(0, Math.max(0, Number(args[1] ?? 1)))
    }

    case "RIGHT": {
      const value = String(args[0] ?? "")
      const count = Math.max(0, Number(args[1] ?? 1))
      return value.slice(-count)
    }

    case "MID": {
      const value = String(args[0] ?? "")
      return value.substr(Math.max(0, Number(args[1] ?? 1) - 1), Math.max(0, Number(args[2] ?? 0)))
    }

    case "LEN":
      return String(args[0] ?? "").length

    case "TRIM":
      return String(args[0] ?? "").trim().replace(/\s+/g, " ")

    case "UPPER":
      return String(args[0] ?? "").toUpperCase()

    case "LOWER":
      return String(args[0] ?? "").toLowerCase()

    case "PROPER":
      return String(args[0] ?? "").toLowerCase().replace(/\b\w/g, char => char.toUpperCase())

    case "FIND": {
      const found = String(args[1] ?? "").indexOf(String(args[0] ?? ""), Number(args[2] ?? 1) - 1)
      return found < 0 ? "#VALUE!" : found + 1
    }

    case "SEARCH": {
      const found = String(args[1] ?? "").toLowerCase().indexOf(String(args[0] ?? "").toLowerCase(), Number(args[2] ?? 1) - 1)
      return found < 0 ? "#VALUE!" : found + 1
    }

    case "TODAY":
      return Math.floor((Date.now() - Date.UTC(1899, 11, 30)) / 86400000)

    case "NOW":
      return (Date.now() - Date.UTC(1899, 11, 30)) / 86400000

    case "DATE": {
      const date = new Date(Date.UTC(
        numeric(args[0]),
        numeric(args[1]) - 1,
        numeric(args[2])
      ))
      return (date.getTime() - Date.UTC(1899, 11, 30)) / 86400000
    }

    case "YEAR":
      return new Date(Date.UTC(1899, 11, 30) + numeric(args[0]) * 86400000).getUTCFullYear()

    case "MONTH":
      return new Date(Date.UTC(1899, 11, 30) + numeric(args[0]) * 86400000).getUTCMonth() + 1

    case "DAY":
      return new Date(Date.UTC(1899, 11, 30) + numeric(args[0]) * 86400000).getUTCDate()

    case "SUMIF":
    case "COUNTIF":
    case "AVERAGEIF": {
      const range = flatten(args[0] ?? [])
      const criteria = String(args[1] ?? "")
      const sumRange = flatten(args[2] ?? args[0] ?? [])
      const matches = range.map((value, index) => {
        const operatorMatch = criteria.match(/^(>=|<=|<>|>|<|=)(.*)$/)
        const matched = operatorMatch
          ? compare(value, operatorMatch[1], operatorMatch[2])
          : String(value).toLowerCase() === criteria.toLowerCase()

        return matched ? sumRange[index] : null
      }).filter(value => value !== null)

      if (name === "COUNTIF") return matches.length
      const matchedNumbers = matches.map(Number).filter(Number.isFinite)
      if (name === "AVERAGEIF") return matchedNumbers.length
        ? matchedNumbers.reduce((a, b) => a + b, 0) / matchedNumbers.length
        : "#DIV/0!"
      return matchedNumbers.reduce((a, b) => a + b, 0)
    }

    case "VLOOKUP": {
      const lookup = args[0]
      const table = args[1]
      const index = Number(args[2] ?? 1) - 1
      const exact = args[3] === false || String(args[3]).toUpperCase() === "FALSE"

      if (!Array.isArray(table) || !table.length) return "#N/A"

      const row = table.find(item => {
        const first = Array.isArray(item) ? item[0] : item
        return exact
          ? String(first).toLowerCase() === String(lookup).toLowerCase()
          : String(first).toLowerCase() >= String(lookup).toLowerCase()
      })

      return row && Array.isArray(row) ? (row[index] ?? "#REF!") : "#N/A"
    }

    case "HLOOKUP": {
      const lookup = args[0]
      const table = args[1]
      const index = Number(args[2] ?? 1) - 1
      if (!Array.isArray(table) || !table.length) return "#N/A"

      const firstRow = table.map(row => Array.isArray(row) ? row[0] : row)
      const found = firstRow.findIndex(value => String(value) === String(lookup))
      return found < 0 ? "#N/A" : (table[index]?.[found] ?? "#REF!")
    }

    case "INDEX": {
      const table = args[0]
      const row = Number(args[1] ?? 1) - 1
      const col = Number(args[2] ?? 1) - 1
      if (!Array.isArray(table)) return table
      const selectedRow = table[row]
      return Array.isArray(selectedRow) ? (selectedRow[col] ?? "#REF!") : (selectedRow ?? "#REF!")
    }

    case "MATCH": {
      const list = flatten(args[0] ?? [])
      const found = list.findIndex(value => String(value) === String(args[1]))
      return found < 0 ? "#N/A" : found + 1
    }

    case "TRANSPOSE":
      return args[0]

    default:
      return "#NAME?"
  }
}

export function calculate(raw, cells, stack = []) {
  if (raw === undefined || raw === null || raw === "") return ""
  if (typeof raw !== "string" || !raw.startsWith("=")) return raw

  const source = raw.slice(1).trim()
  if (!source) return 0

  try {
    const tokens = tokenize(source)
    let position = 0

    const peek = () => tokens[position]
    const consume = () => tokens[position++]
    const match = value => {
      if (peek()?.value === value) {
        consume()
        return true
      }
      return false
    }

    function resolve(address) {
      if (stack.includes(address)) throw new Error("#CYCLE!")
      return calculate(cells[address] ?? "", cells, [...stack, address])
    }

    function parsePrimary() {
      const token = consume()
      if (!token) throw new Error("#VALUE!")

      if (token.type === "number" || token.type === "string") return token.value

      if (token.value === "(") {
        const value = parseComparison()
        if (!match(")")) throw new Error("#VALUE!")
        return value
      }

      if (token.type === "reference") {
        let value = resolve(token.value)

        if (match(":")) {
          const end = consume()
          if (end?.type !== "reference") throw new Error("#VALUE!")

          const addresses = expandRange(`${token.value}:${end.value}`)
          const start = parseAddress(token.value)
          const finish = parseAddress(end.value)
          const rows = []

          for (let row = Math.min(start.row, finish.row); row <= Math.max(start.row, finish.row); row++) {
            const current = []
            for (let col = Math.min(start.col, finish.col); col <= Math.max(start.col, finish.col); col++) {
              current.push(resolve(`${columnName(col)}${row}`))
            }
            rows.push(current)
          }

          return rows.length === 1 ? rows[0] : rows
        }

        return value
      }

      if (token.type === "identifier") {
        if (token.value === "TRUE") return true
        if (token.value === "FALSE") return false

        if (!match("(")) throw new Error("#NAME?")

        const args = []
        if (!match(")")) {
          do {
            args.push(parseComparison())
          } while (match(","))

          if (!match(")")) throw new Error("#VALUE!")
        }

        return evaluateFunction(token.value, args, { cells })
      }

      if (token.value === "-") return -numeric(parsePrimary())
      if (token.value === "+") return numeric(parsePrimary())

      throw new Error("#VALUE!")
    }

    function parsePower() {
      let value = parsePrimary()
      if (match("^")) value = numeric(value) ** numeric(parsePower())
      return value
    }

    function parseMultiply() {
      let value = parsePower()

      while (peek()?.value === "*" || peek()?.value === "/") {
        const operator = consume().value
        const right = numeric(parsePower())

        if (operator === "/" && right === 0) throw new Error("#DIV/0!")
        value = operator === "*" ? numeric(value) * right : numeric(value) / right
      }

      return value
    }

    function parseAdd() {
      let value = parseMultiply()

      while (peek()?.value === "+" || peek()?.value === "-") {
        const operator = consume().value
        const right = numeric(parseMultiply())
        value = operator === "+" ? numeric(value) + right : numeric(value) - right
      }

      return value
    }

    function parseConcat() {
      let value = parseAdd()

      while (match("&")) {
        value = String(value ?? "") + String(parseAdd() ?? "")
      }

      return value
    }

    function parseComparison() {
      let value = parseConcat()

      while (["=", "<>", ">", "<", ">=", "<="].includes(peek()?.value)) {
        const operator = consume().value
        value = compare(value, operator, parseConcat())
      }

      return value
    }

    const result = parseComparison()
    if (position !== tokens.length) throw new Error("#VALUE!")

    return result
  } catch (error) {
    return error.message?.startsWith("#") ? error.message : "#VALUE!"
  }
}
