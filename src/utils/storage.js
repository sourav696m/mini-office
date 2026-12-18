const STORAGE_KEY = "mini-office-files"

export function getFiles() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || []
  } catch {
    return []
  }
}

export function saveFile(file) {
  const files = getFiles()
  const existing = files.find(item => item.id === file.id)

  const updated = {
    ...file,
    favorite: existing?.favorite ?? file.favorite ?? false,
    updatedAt: new Date().toISOString()
  }

  const next = existing
    ? files.map(item => item.id === file.id ? updated : item)
    : [updated, ...files]

  localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  return updated
}

export function deleteFile(id) {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify(getFiles().filter(file => file.id !== id))
  )
}

export function toggleFavorite(id) {
  const files = getFiles().map(file =>
    file.id === id ? { ...file, favorite: !file.favorite } : file
  )

  localStorage.setItem(STORAGE_KEY, JSON.stringify(files))
}

export function createId() {
  return crypto.randomUUID()
}

export function downloadFile(filename, content, type = "text/plain") {
  const blob = new Blob([content], { type })
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")

  link.href = url
  link.download = filename
  link.click()

  URL.revokeObjectURL(url)
}
