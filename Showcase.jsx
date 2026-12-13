import React, { useEffect, useRef } from "react";
import { motion, useMotionValue, useSpring, useTransform } from "framer-motion";
import { useAuthStatus } from "./AuthStatusContext";
import homeImg from "./xavero-screen.webp";
import profileImg from "./xavero-profile.webp";

import miningImg from "./xavero-mining.webp";
import cryptoImg from "./xavero-crypto.webp";
import "./showcase.css";

const SCREEN = { down: {}, up: { transition: { delayChildren: 0.35 } } };
const SHEET = {
  down: { y: "105%" },
  up: { y: 0, transition: { type: "spring", stiffness: 80, damping: 17 } }
};
const VIEW = { once: true, amount: 0.4 };

const Showcase = () => {
  const { reducedMotion } = useAuthStatus();
  const ref = useRef(null);
  const sectionScroll = useMotionValue(reducedMotion ? 1 : 0);
  const pageScroll = useMotionValue(0);
  const open = useSpring(sectionScroll, { stiffness: 60, damping: 18 });
  const bar = useSpring(pageScroll, { stiffness: 120, damping: 25 });

  const leftX = useTransform(open, [0, 1], [288, 0]);
  const rightX = useTransform(open, [0, 1], [-288, 0]);
  const leftTurn = useTransform(open, [0, 1], [0, -8]);
  const rightTurn = useTransform(open, [0, 1], [0, 8]);
  const sideY = useTransform(open, [0, 1], [160, 34]);
  const midY = useTransform(open, [0, 1], [110, 0]);

  useEffect(() => {
    const page = document.querySelector(".xeco-page");

    const update = () => {
      if (!ref.current) return;
      const view = window.innerHeight;
      const top = ref.current.getBoundingClientRect().top;
      const passed = Math.min(Math.max((view - top) / (view * 0.9), 0), 1);
      const max = document.documentElement.scrollHeight - view;
      sectionScroll.set(reducedMotion ? 1 : passed);
      pageScroll.set(max > 0 ? window.scrollY / max : 0);
    };

    const move = event => {
      if (!page || reducedMotion) return;
      page.style.setProperty("--mx", event.clientX / window.innerWidth - 0.5);
      page.style.setProperty("--my", event.clientY / window.innerHeight - 0.5);
    };

    update();
    window.addEventListener("scroll", update, true);
    window.addEventListener("resize", update);
    window.addEventListener("pointermove", move);
    return () => {
      window.removeEventListener("scroll", update, true);
      window.removeEventListener("resize", update);
      window.removeEventListener("pointermove", move);
    };
  }, [reducedMotion, sectionScroll, pageScroll]);

  const initial = reducedMotion ? false : "down";
  const barStyle = { scaleX: bar };
  const cards = [
    { title: "Profile", text: "Your card, NFTs and style.", image: profileImg, className: "xsc-left", style: { x: leftX, y: sideY, rotate: leftTurn } },
    { title: "Mining", text: "Servers that earn every hour.", image: miningImg, className: "xsc-mid", style: { y: midY } },
    { title: "Crypto", text: "Live market in your pocket.", image: cryptoImg, className: "xsc-right", style: { x: rightX, y: sideY, rotate: rightTurn } }
  ];
  const items = cards.map(card => (
    <motion.figure key={card.title} className={card.className} style={card.style}>
      <div className="xsc-float">
        <motion.div className="xsc-phone" variants={SCREEN} initial={initial} whileInView="up" viewport={VIEW}>
          <img className="xsc-home" src={homeImg} alt="" />
          <motion.img className="xsc-sheet" src={card.image} alt={card.title} variants={SHEET} />
        </motion.div>
      </div>
      <figcaption><b>{card.title}</b>{card.text}</figcaption>
    </motion.figure>
  ));

  return (
    <section className="xsc" ref={ref}>
      <motion.span className="xsc-progress" style={barStyle} />
      <h2>Inside <em>Xavero</em></h2>
      <div className="xsc-row">{items}</div>
    </section>
  );
};

export default Showcase;