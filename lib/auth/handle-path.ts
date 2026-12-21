// Old workspace links keep working after a handle change (ST-04, U12-AC-02):
// /w/<old>/settings/team?invite=1 → /w/<new>/settings/team?invite=1.
// proxy.ts puts the request's path and query on PATH_HEADER; the guards read
// it when a handle has moved. Pure, so it is unit tested.

/** Set by proxy.ts on every request it handles, overwriting any sent value. */
export const PATH_HEADER = "x-flowdesk-path"

/**
 * The same page under the new handle. Falls back to the workspace root when
 * `path` is missing or isn't under /w/<oldHandle>, so the result is always a
 * path inside the app.
 */
export function movedHandlePath(path: string | null | undefined, oldHandle: string, newHandle: string): string {
  const root = `/w/${encodeURIComponent(newHandle)}`
  if (!path || !path.startsWith("/w/")) return root

  const afterPrefix = path.slice(3)
  const end = afterPrefix.search(/[/?#]/)
  const segment = end === -1 ? afterPrefix : afterPrefix.slice(0, end)
  const rest = end === -1 ? "" : afterPrefix.slice(end)

  let decoded: string
  try {
    decoded = decodeURIComponent(segment)
  } catch {
    return root
  }
  if (decoded.trim().toLowerCase() !== oldHandle.toLowerCase()) return root
  // The fragment never reaches the server; drop it if it somehow did.
  const hash = rest.indexOf("#")
  return root + (hash === -1 ? rest : rest.slice(0, hash))
}
