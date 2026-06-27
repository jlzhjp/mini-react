import type { Fiber } from "./fiber";

const isEvent = (key: string) => key.startsWith("on");
const isChildren = (key: string) => key === "children";
const isProperty = (key: string) => !isEvent(key) && !isChildren(key);

export function createDom(fiber: Fiber): Node {
  const dom =
    fiber.type === "TEXT_ELEMENT"
      ? document.createTextNode("")
      : document.createElement(fiber.type as string);

  updateDom(dom, {}, fiber.props);

  return dom;
}

export function updateDom(
  dom: Node,
  prevProps: Record<string, unknown>,
  nextProps: Record<string, unknown>,
) {
  Object.keys(nextProps)
    .filter(isProperty)
    .forEach((name) => {
      if (dom instanceof Text && name === "nodeValue") {
        dom.nodeValue = nextProps[name] as string;
        return;
      }

      (dom as HTMLElement).setAttribute(name, String(nextProps[name]));
    });
}
