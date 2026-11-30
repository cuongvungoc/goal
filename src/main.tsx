import { createRoot } from "react-dom/client";
import App from "./ui/App";
import { useState, useEffect, lazy, Suspense } from "react";
const OnlineApp = lazy(() => import("./ui/OnlineApp"));
import "./ui/styles.css";
import "./ui/cartoon.css";
import "./ui/online.css";
function Root() {
  const [online, setOnline] = useState(() =>
    location.hash.startsWith("#online"),
  );
  useEffect(() => {
    const change = () => setOnline(location.hash.startsWith("#online"));
    window.addEventListener("hashchange", change);
    return () => window.removeEventListener("hashchange", change);
  }, []);
  return online ? (
    <Suspense fallback={<p className="loading">Đang mở Cầu Trường Online…</p>}>
      <OnlineApp />
    </Suspense>
  ) : (
    <App />
  );
}
createRoot(document.getElementById("root")!).render(<Root />);
