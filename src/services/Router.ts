/** Minimal hash router: no dependency, works on GitHub Pages without server rewrites. */
export class Router {
  private listeners = new Set<() => void>();
  constructor() { if (typeof window !== "undefined") window.addEventListener("hashchange", () => this.listeners.forEach((l) => l())); }
  get path(): string { return decodeURIComponent(window.location.hash.replace(/^#/, "")) || "/"; }
  get parts(): string[] { return this.path.split("/").filter(Boolean); }
  go(path: string): void { window.location.hash = path; }
  back(fallback = "/"): void { if (window.history.length > 1) window.history.back(); else this.go(fallback); }
  subscribe = (fn: () => void): (() => void) => { this.listeners.add(fn); return () => { this.listeners.delete(fn); }; };
}
