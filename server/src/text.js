/** Quita un carácter repetido al final, sin expresiones regulares con retroceso. */
export function trimCharEnd(text, char) {
  let end = text.length
  while (end > 0 && text[end - 1] === char) end -= 1
  return text.slice(0, end)
}

/** Quita un carácter repetido al inicio y al final. */
export function trimChar(text, char) {
  let start = 0
  while (start < text.length && text[start] === char) start += 1
  return trimCharEnd(text.slice(start), char)
}
