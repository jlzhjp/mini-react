import { createDom } from "./dom";
import type { ElementType, Props, VDomElement } from "./vdom";

export type Fiber = {
  type: ElementType | "ROOT" | "TEXT_ELEMENT";
  props: Props;
  dom: Node | null;

  parent: Fiber | null;
  child: Fiber | null;
  sibling: Fiber | null;

  alternate: Fiber | null;
  effectTag?: "PLACEMENT" | "UPDATE" | "DELETION";
};

export type RootFiber = Fiber & {
  type: "ROOT";
  dom: HTMLElement;
};

let nextUnitOfWork: Fiber | null = null;
let wipRoot: RootFiber | null = null;

export function render(element: VDomElement, container: HTMLElement) {
  wipRoot = {
    type: "ROOT",
    dom: container,
    props: {
      children: [element],
    },
    parent: null,
    child: null,
    sibling: null,
    alternate: null,
  };

  nextUnitOfWork = wipRoot;
}

function workLoop(deadline: IdleDeadline) {
  let shouldYield = false;

  while (nextUnitOfWork && !shouldYield) {
    nextUnitOfWork = performUnitOfWork(nextUnitOfWork);
    shouldYield = deadline.timeRemaining() < 1;
  }

  if (!nextUnitOfWork && wipRoot) {
    commitRoot();
  }

  requestIdleCallback(workLoop);
}

requestIdleCallback(workLoop);

function performUnitOfWork(fiber: Fiber): Fiber | null {
  if (!fiber.dom) {
    fiber.dom = createDom(fiber);
  }

  const elements = fiber.props.children ?? [];
  reconcileChildren(fiber, elements);

  if (fiber.child) {
    return fiber.child;
  }

  let nextFiber: Fiber | null = fiber;

  while (nextFiber) {
    if (nextFiber.sibling) {
      return nextFiber.sibling;
    }

    nextFiber = nextFiber.parent;
  }

  return null;
}

function reconcileChildren(parentFiber: Fiber, elements: VDomElement[]) {
  let previousSibling: Fiber | null = null;

  elements.forEach((element, index) => {
    const newFiber: Fiber = {
      type: element.type,
      props: element.props,
      dom: null,

      parent: parentFiber,
      child: null,
      sibling: null,

      alternate: null,
      effectTag: "PLACEMENT",
    };

    if (index === 0) {
      parentFiber.child = newFiber;
    } else if (previousSibling) {
      previousSibling.sibling = newFiber;
    }

    previousSibling = newFiber;
  });
}

function commitRoot() {
  if (wipRoot?.child) {
    commitWork(wipRoot.child);
  }

  wipRoot = null;
}

function commitWork(fiber: Fiber | null) {
  if (!fiber) return;

  const domParent = findDomParent(fiber);

  if (fiber.effectTag === "PLACEMENT" && fiber.dom) {
    domParent.appendChild(fiber.dom);
  }

  commitWork(fiber.child);
  commitWork(fiber.sibling);
}

function findDomParent(fiber: Fiber): Node {
  let parent = fiber.parent;

  while (parent && !parent.dom) {
    parent = parent.parent;
  }

  if (!parent?.dom) {
    throw new Error("Cannot find parent DOM node.");
  }

  return parent.dom;
}
