/** @jsxRuntime classic */
/** @jsx MiniReact.createElement */
import { MiniReact } from "./mini-react";

const element = (
  <div id="app">
    <h1>Hello Mini React</h1>
    <p>This is VDOM render.</p>
  </div>
);

MiniReact.render(element, document.getElementById("app"));
