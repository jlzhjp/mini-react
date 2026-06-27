import { MiniReact } from "./mini-react";

const element = (
  <div id="app">
    <h1>Hello Mini React</h1>
    <p>VDOM + Fiber</p>
  </div>
);

const container = document.getElementById("root");

if (!container) {
  throw new Error("Root container not found");
}

MiniReact.render(element, container);
