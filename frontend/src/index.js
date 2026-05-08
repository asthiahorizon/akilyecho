import React from "react";
import ReactDOM from "react-dom/client";
import "@/index.css";
import App from "@/App";

const root = ReactDOM.createRoot(document.getElementById("root"));
// Note: StrictMode disabled to prevent React-Leaflet "Map container is already initialized" double-mount issue.
root.render(<App />);
