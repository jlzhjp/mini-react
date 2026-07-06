import { createDom, updateDom } from "./dom";
import type { ElementType, Props, VDomElement } from "./vdom";

export type EffectTag = "PLACEMENT" | "UPDATE" | "DELETION";

export type Action<State> = State | ((prevState: State) => State);

type StateHook<State> = {
  tag: "state";
  state: State;
  queue: Action<State>[];
};

export type EffectCallback = () => void | (() => void);

export type EffectHook = {
  tag: "effect";
  effect: EffectCallback;
  deps?: unknown[];
  cleanup?: () => void;
  hasChanged: boolean;
};

export type Hook<State = unknown> = StateHook<State> | EffectHook;

export type Fiber = {
  // string (HTML element) / Function / "ROOT" / Text
  type: ElementType | "ROOT" | "TEXT_ELEMENT";
  props: Props;
  dom: Node | null;

  parent: Fiber | null;
  child: Fiber | null;
  sibling: Fiber | null;

  alternate: Fiber | null;
  effectTag?: EffectTag;

  hooks?: Hook[];
};

export type RootFiber = Fiber & {
  type: "ROOT";
  dom: HTMLElement;
};

let nextUnitOfWork: Fiber | null = null;
let wipRoot: RootFiber | null = null;
let currentRoot: RootFiber | null = null;
let deletions: Fiber[] = [];

let wipFiber: Fiber | null = null;
let hookIndex = 0;

let pendingEffectHooks: EffectHook[] = [];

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
    alternate: currentRoot,
  };

  deletions = [];
  pendingEffectHooks = [];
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

/**
 * Do a unit of work
 * @param fiber unitOfWork
 * @returns nextUnitOfWork
 */
function performUnitOfWork(fiber: Fiber): Fiber | null {
  const isFunctionComponent = typeof fiber.type === "function";

  if (isFunctionComponent) {
    updateFunctionComponent(fiber);
  } else {
    updateHostComponent(fiber);
  }

  // if current fiber has child, process the child next
  if (fiber.child) {
    return fiber.child;
  }

  let nextFiber: Fiber | null = fiber;

  while (nextFiber) {
    // if current fiber has next sibling, process the sibling next
    if (nextFiber.sibling) {
      return nextFiber.sibling;
    }

    // if there is not sibling, return to parent, find the parent's sibling
    nextFiber = nextFiber.parent;
  }

  return null;
}

function updateFunctionComponent(fiber: Fiber) {
  wipFiber = fiber;
  hookIndex = 0;
  wipFiber.hooks = [];

  const component = fiber.type as (props: Props) => VDomElement;
  const child = component(fiber.props);

  reconcileChildren(fiber, [child]);
}

function updateHostComponent(fiber: Fiber) {
  if (!fiber.dom) {
    fiber.dom = createDom(fiber);
  }

  const elements = fiber.props.children ?? [];

  reconcileChildren(fiber, elements);
}

/**
 * Create the link list like structure
 * @param parentFiber
 * @param elements
 */
function reconcileChildren(parentFiber: Fiber, elements: VDomElement[]) {
  let index = 0;
  let oldFiber = parentFiber.alternate?.child ?? null;
  let previousSibling: Fiber | null = null;

  while (index < elements.length || oldFiber) {
    const element = elements[index];

    let newFiber: Fiber | null = null;

    const sameType = oldFiber != null && element != null && element.type === oldFiber.type;

    if (sameType && oldFiber && element) {
      newFiber = {
        type: oldFiber.type,
        props: element.props,
        dom: oldFiber.dom,

        parent: parentFiber,
        child: null,
        sibling: null,
        alternate: oldFiber,
        effectTag: "UPDATE",
      };
    }

    if (!sameType && element) {
      newFiber = {
        type: element.type,
        props: element.props,
        dom: null,

        parent: parentFiber,
        child: null,
        sibling: null,

        alternate: null,
        effectTag: "PLACEMENT",
      };
    }

    if (!sameType && oldFiber) {
      oldFiber.effectTag = "DELETION";
      deletions.push(oldFiber);
    }

    if (oldFiber) {
      oldFiber = oldFiber.sibling;
    }

    if (index === 0) {
      parentFiber.child = newFiber;
    } else if (previousSibling && newFiber) {
      previousSibling.sibling = newFiber;
    }

    if (newFiber) {
      previousSibling = newFiber;
    }

    index++;
  }
}

function commitRoot() {
  deletions.forEach(commitWork);

  if (wipRoot?.child) {
    commitWork(wipRoot.child);
  }

  currentRoot = wipRoot;
  wipRoot = null;

  flushEffects();
}

function commitWork(fiber: Fiber | null) {
  if (!fiber) return;

  const domParentFiber = findDomParent(fiber);
  const domParent = domParentFiber.dom;

  if (!domParent) {
    throw new Error("Cannot find parent DOM node");
  }

  if (fiber.effectTag === "PLACEMENT" && fiber.dom) {
    domParent.appendChild(fiber.dom);
  } else if (fiber.effectTag === "UPDATE" && fiber.dom && fiber.alternate) {
    updateDom(fiber.dom, fiber.alternate.props, fiber.props);
  } else if (fiber.effectTag === "DELETION") {
    commitDeletion(fiber, domParent);
    return;
  }

  if (fiber.effectTag === "PLACEMENT" && fiber.dom) {
    domParent.appendChild(fiber.dom);
  }

  collectEffectHooks(fiber);

  commitWork(fiber.child);
  commitWork(fiber.sibling);
}

function commitDeletion(fiber: Fiber, domParent: Node) {
  collectUnmountEffects(fiber);
  removeDomNode(fiber, domParent);
}

function removeDomNode(fiber: Fiber, domParent: Node) {
  if (fiber.dom) {
    domParent.removeChild(fiber.dom);
    return;
  }

  if (fiber.child) {
    removeDomNode(fiber.child, domParent);
  }
}

function findDomParent(fiber: Fiber): Fiber {
  let parent = fiber.parent;

  while (parent && !parent.dom) {
    parent = parent.parent;
  }

  if (!parent) {
    throw new Error("Cannot find parent DOM node.");
  }

  return parent;
}

function collectEffectHooks(fiber: Fiber) {
  if (!fiber.hooks) return;

  fiber.hooks.forEach((hook) => {
    if (hook.tag === "effect" && hook.hasChanged) {
      pendingEffectHooks.push(hook);
    }
  });
}

function collectUnmountEffects(fiber: Fiber) {
  if (fiber.hooks) {
    fiber.hooks.forEach((hook) => {
      if (hook.tag === "effect" && hook.cleanup) {
        hook.cleanup();
      }
    });
  }

  if (fiber.child) {
    collectUnmountEffects(fiber.child);
  }

  if (fiber.sibling) {
    collectUnmountEffects(fiber.sibling);
  }
}

function flushEffects() {
  pendingEffectHooks.forEach((hook) => {
    if (hook.cleanup) {
      hook.cleanup();
    }

    const cleanup = hook.effect();

    if (typeof cleanup === "function") {
      hook.cleanup = cleanup;
    } else {
      hook.cleanup = undefined;
    }
  });
}

export function useState<State>(initialState: State): [State, (action: Action<State>) => void] {
  if (!wipFiber) {
    throw new Error("useState must be called inside a function component");
  }

  const oldHook = wipFiber.alternate?.hooks?.[hookIndex] as StateHook<State> | undefined;

  const hook: StateHook<State> = {
    tag: "state",
    state: oldHook ? oldHook.state : initialState,
    queue: [],
  };

  const actions = oldHook?.queue ?? [];

  actions.forEach((action) => {
    hook.state =
      typeof action === "function" ? (action as (prevState: State) => State)(hook.state) : action;
  });

  const setState = (action: Action<State>) => {
    hook.queue.push(action);

    if (!currentRoot) {
      return;
    }

    wipRoot = {
      type: "ROOT",
      dom: currentRoot.dom,
      props: currentRoot.props,
      parent: null,
      child: null,
      sibling: null,
      alternate: currentRoot,
    };

    nextUnitOfWork = wipRoot;
    deletions = [];
  };

  wipFiber.hooks?.push(hook);
  hookIndex++;

  return [hook.state, setState];
}

export function useEffect(effect: EffectCallback, deps?: unknown[]) {
  if (!wipFiber) {
    throw new Error("useEffect must be called inside a function component.");
  }

  const oldHook = wipFiber.alternate?.hooks?.[hookIndex] as EffectHook | undefined;

  const hasChanged = shouldRunEffect(oldHook?.deps, deps);

  const hook: EffectHook = {
    tag: "effect",
    effect,
    deps,
    cleanup: oldHook?.cleanup,
    hasChanged,
  };

  wipFiber.hooks?.push(hook);
  hookIndex++;
}

function shouldRunEffect(prevDeps?: unknown[], nextDeps?: unknown[]) {
  if (!prevDeps) {
    return true;
  }

  if (!nextDeps) {
    return true;
  }

  if (prevDeps.length !== nextDeps.length) {
    return true;
  }

  return nextDeps.some((dep, index) => {
    return !Object.is(dep, prevDeps[index]);
  });
}
