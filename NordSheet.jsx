import React from "react";
import { Icon } from "./icons";

// Shared bottom sheet used by every NORD overlay.
export default function NordSheet({ title, eyebrow, onClose, children, footer, className }) {
  return (
    <section className={"nord-sheet " + (className || "")} role="dialog" aria-label={title}>
      <button className="nord-sheet-grip" type="button" aria-label="Закрыть" onClick={onClose} />
      <header className="nord-sheet-head">
        <div className="nord-sheet-titles">
          {eyebrow && <span className="nord-eyebrow">{eyebrow}</span>}
          <h2>{title}</h2>
        </div>
        <button className="nord-icon-btn" type="button" onClick={onClose} aria-label="Закрыть">
          <Icon name="close" size={18} />
        </button>
      </header>
      <div className="nord-sheet-body">{children}</div>
      {footer && <div className="nord-sheet-foot">{footer}</div>}
    </section>
  );
}
