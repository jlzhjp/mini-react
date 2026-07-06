import type { Fiber } from "./fiber";
import { Props } from "./vdom";

const isEvent = (key: string) => key.startsWith("on");
const isChildren = (key: string) => key === "children";
const isProperty = (key: string) => !isEvent(key) && !isChildren(key);

/**
 * If the props is removed
 * @param prev
 * @param next
 * @returns
 */
const isGone = (prev: Props, next: Props) => {
  return (key: string) => !(key in next);
};

/**
 * If the props is updated or added
 * @param prev
 * @param next
 * @returns
 */
const isNew = (prev: Props, next: Props) => {
  return (key: string) => prev[key] !== next[key];
};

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
  // 1. delete old events
  Object.keys(prevProps)
    .filter(isEvent)
    .filter((key) => {
      return !(key in nextProps) || isNew(prevProps, nextProps)(key);
    })
    .forEach((name) => {
      const eventType = name.toLocaleLowerCase().substring(2);

      dom.removeEventListener(eventType, prevProps[name] as EventListener);
    });

  // 2. delete old attributes
  Object.keys(prevProps)
    .filter(isProperty)
    .filter(isGone(prevProps, nextProps))
    .forEach((name) => {
      if (dom instanceof Text && name === "nodeValue") {
        dom.nodeValue = "";
        return;
      }

      (dom as HTMLElement).removeAttribute(name);
    });

  // 3. set new attributes
  Object.keys(nextProps)
    .filter(isProperty)
    .filter(isNew(prevProps, nextProps))
    .forEach((name) => {
      if (dom instanceof Text && name === "nodeValue") {
        dom.nodeValue = nextProps[name] as string;
        return;
      }

      const value = nextProps[name];

      if (value === false || value === null || value === undefined) {
        (dom as HTMLElement).removeAttribute(name);
      } else {
        (dom as HTMLElement).setAttribute(name, String(value));
      }
    });

  // 4. add new events
  Object.keys(nextProps)
    .filter(isEvent)
    .filter(isNew(prevProps, nextProps))
    .forEach((name) => {
      const eventType = name.toLowerCase().substring(2);

      dom.addEventListener(eventType, nextProps[name] as EventListener);
    });
}
