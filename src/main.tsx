import { MiniReact } from "./mini-react";

function Counter() {
  const [count, setCount] = MiniReact.useState(0);

  return (
    <div id="counter">
      <h1>Count: {count}</h1>
      <button onClick={() => setCount((value) => value + 1)}>+1</button>
      <button onClick={() => setCount((value) => value - 1)}>-1</button>
    </div>
  );
}

function App() {
  return (
    <div>
      <h1>Mini React Workshop</h1>
      <Counter />
    </div>
  );
}

const container = document.getElementById("root");

if (!container) {
  throw new Error("Root container not found.");
}

MiniReact.render(<App />, container);
