/**
 * Regular builds resolve relative to the page (also in a subdirectory). A
 * portable build holds the very same files as inert data blocks in the HTML.
 * Decode each referenced asset once. URLs live for the lifetime of the page.
 */
const urls = new Map<string, URL>()

export function assetURL(path: string) {
  const existing = urls.get(path)
  if (existing) return existing
  const block = document.getElementById('asset:' + path)
  let url: URL
  if (block) {
    const bytes = Uint8Array.from(atob(block.textContent ?? ''), char => char.charCodeAt(0))
    const blob = new Blob([bytes], {type:block.dataset.mime})
    url = new URL(URL.createObjectURL(blob))
    block.remove()
  } else {
    url = new URL('./' + path, document.baseURI)
  }
  urls.set(path,url)
  return url
}
