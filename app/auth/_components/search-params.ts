/** First value of a search param as a string, or undefined. */
export function param(value: string | string[] | undefined): string | undefined {
  const first = Array.isArray(value) ? value[0] : value
  return first && first.length <= 2048 ? first : undefined
}
