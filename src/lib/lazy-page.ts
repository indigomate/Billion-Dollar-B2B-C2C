import { lazy, type ComponentType } from "react";

export function lazyNamed<M extends Record<string, ComponentType>>(
  loader: () => Promise<M>,
  name: keyof M & string
) {
  return lazy(() => loader().then((mod) => ({ default: mod[name] })));
}
