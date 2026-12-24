import React from "react";
import "./poweredBy.css";

// Тихая подпись автора в самом низу страницы.
export default function PoweredBy({ tone = "dark" }) {
  return (
    <div className={"powered-by powered-by--" + tone} role="contentinfo" aria-label="Created by xlavelia">
      <span className="powered-by-text">
        Created by <strong>xlavelia</strong>
      </span>
    </div>
  );
}
