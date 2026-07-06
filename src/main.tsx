import { MiniReact } from "./mini-react";

function Counter() {
  const [count, setCount] = MiniReact.useState(0);
  const [visible, setVisible] = MiniReact.useState(true);

  MiniReact.useEffect(() => {
    console.log("effect with empty deps");

    return () => {
      console.log("cleanup empty deps");
    };
  }, []);

  MiniReact.useEffect(() => {
    console.log("effect count:", count);

    return () => {
      console.log("cleanup count:", count);
    };
  }, [count]);

  return (
    <div>
      <h1>Mini React useEffect</h1>

      {visible ? <p>Count: {count}</p> : null}

      <button onClick={() => setCount((value) => value + 1)}>+1</button>

      <button onClick={() => setVisible((value) => !value)}>Toggle Count Text</button>
    </div>
  );
}

const container = document.getElementById("root");

if (!container) {
  throw new Error("Root container not found.");
}

MiniReact.render(<Counter />, container);
