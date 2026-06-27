export type TextElement = {
  type: "TEXT_ELEMENT";
  props: {
    nodeValue: string;
    children: [];
  };
};

export type FunctionComponent = (props: Props) => VDomElement;

export type ElementType = string | FunctionComponent;

export type Props = {
  children?: VDomElement[];
  [key: string]: unknown;
};

export type VDomElement = {
  type: ElementType;
  props: Props;
};

export function createTextElement(text: string | number): TextElement {
  return {
    type: "TEXT_ELEMENT",
    props: {
      nodeValue: String(text),
      children: [],
    },
  };
}

export function createElement(
  type: ElementType,
  props: Props | null,
  ...children: unknown[]
): VDomElement {
  const normalizedChildren = children
    .flat()
    .filter((child) => {
      return child !== null && child !== undefined && child !== false && child !== true;
    })
    .map((child) => {
      return typeof child === "object"
        ? (child as VDomElement)
        : createTextElement(child as string | number);
    });

  return {
    type,
    props: {
      ...props,
      children: normalizedChildren,
    },
  };
}
