import type * as ReactNamespace from 'react'

// The host's module loader supplies React. This live binding is assigned in the
// plugin factory, before any component renders, so the bundle never ships a
// second copy of React.
export let React: typeof ReactNamespace = null as unknown as typeof ReactNamespace

export function setReact(value: typeof ReactNamespace): void {
  React = value
}
