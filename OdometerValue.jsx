import { useEffect, useRef } from "react";
import { animate, motion, useMotionValue } from "framer-motion";

// Три копии цифр подряд: колесо может крутиться вперёд и назад через 0/9,
// а после остановки позиция безшовно нормализуется в среднюю копию.
const CELLS = Array.from({ length: 30 }, (_, index) => index % 10);
const CELL_PERCENT = 100 / CELLS.length;
const DIGIT = /\d/;

function numericValue(text) {
  const clean = String(text ?? "").replace(/[^0-9.-]/g, "");
  if (!clean || clean === "-" || clean === "." || clean === "-.") return null;
  const value = Number(clean);
  return Number.isFinite(value) ? value : null;
}

function OdometerDigit({ digit, direction, reducedMotion, delay }) {
  const position = useRef(10 + digit);
  const y = useMotionValue(-(10 + digit) * CELL_PERCENT + "%");
  const controls = useRef(null);

  useEffect(() => {
    if (!direction) return;
    const current = position.current;
    const currentDigit = current % 10;
    const delta = direction > 0
      ? (digit - currentDigit + 10) % 10
      : (currentDigit - digit + 10) % 10;
    if (!delta) return;
    const next = direction > 0 ? current + delta : current - delta;
    position.current = next;

    function normalize() {
      const at = position.current;
      const settled = at >= 20 ? at - 10 : at < 10 ? at + 10 : at;
      if (settled !== at) {
        position.current = settled;
        y.set(-(settled * CELL_PERCENT) + "%");
      }
    }

    const target = -(next * CELL_PERCENT) + "%";
    if (reducedMotion) {
      y.set(target);
      normalize();
      return;
    }

    controls.current?.stop();
    controls.current = animate(y, target, {
      type: "spring",
      stiffness: 250,
      damping: 30,
      mass: 0.9,
      delay,
      onComplete: normalize,
    });
  }, [digit, direction, reducedMotion, delay, y]);

  useEffect(() => () => controls.current?.stop(), []);

  return (
    <span className="x-odo-digit" aria-hidden="true">
      <motion.span className="x-odo-strip" style={{ y }}>
        {CELLS.map((value, index) => <span key={index}>{value}</span>)}
      </motion.span>
    </span>
  );
}

function OdometerValue({ value, className, reducedMotion = false }) {
  const text = String(value ?? "");
  const current = numericValue(text);
  const previous = useRef(current);
  const direction = current !== null && previous.current !== null
    ? current > previous.current ? 1 : current < previous.current ? -1 : 0
    : 0;

  useEffect(() => {
    previous.current = current;
  }, [current]);

  const chars = Array.from(text);
  return (
    <span className={"x-odo" + (className ? " " + className : "")}>
      <span className="x-odo-sr">{text}</span>
      <span className="x-odo-visual" aria-hidden="true">
        {chars.map((char, index) => DIGIT.test(char) ? (
          <OdometerDigit
            key={"p" + (chars.length - index)}
            digit={Number(char)}
            direction={direction}
            reducedMotion={reducedMotion}
            delay={Math.min(chars.length - 1 - index, 6) * 0.012}
          />
        ) : (
          <span key={"p" + (chars.length - index)} className="x-odo-char">{char}</span>
        ))}
      </span>
    </span>
  );
}

export { OdometerValue };
