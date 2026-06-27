import type { VDomElement } from "./mini-react/vdom";

declare global {
  namespace JSX {
    type Element = VDomElement;

    interface IntrinsicElements {
      [elementName: string]: Record<string, unknown>;
    }
  }
}
