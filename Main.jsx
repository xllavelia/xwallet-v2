import React from "react";
import { createRoot } from "react-dom/client";
import App from "./road";
import { captureTelegramInitData } from "./telegramSession";

captureTelegramInitData();

const rootElement = document.getElementById("root");
const root = createRoot(rootElement);
root.render(<App />);