// The standalone export embeds the same geographic data and art as the hosted build.
declare global {
  interface Window {
    localArt?: Record<string, string>
    geography?: unknown
  }
}
export const file = (path: string) => window.localArt?.[path] ?? './' + path
