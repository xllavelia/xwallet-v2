import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { useAuthStatus } from "./AuthStatusContext";
import { Icon } from "./icons";
import "./ecosystem.css";
import Showcase from "./Showcase";
import PoweredBy from "./PoweredBy";

const TELEGRAM_URL = "https://t.me/xlavelia";
const X_URL = "https://portfolio-one-roan-kj2x3ll21p.vercel.app/";

const PATHS = {
  bolt: "M13 2L4 14h7l-1 8 9-12h-7z",
  bell: "M6 16v-5a6 6 0 0 1 12 0v5l2 2H4zM10 21h4",
  plane: "M21 3L3 11l7 3 3 7zM10 14L21 3",
  trade: "M4 19v-8h3v8zM10.5 19V5h3v14zM17 19V5h3v14z",
  bars: "M4 20V10h3.5v10zM10.3 20V4h3.5v16zM16.6 20V4h3.5v16z",
  crown: "M3 8l5 4 4-7 4 7 5-4-2 11H5z",
  pad: "M7 6h10a5 5 0 0 1 5 6c1 8-3 8-6 3H8c-3 5-7 5-6-3a5 5 0 0 1 5-6zM8 9v4M6 11h4M16 10h.01M18 12h.01",
  star: "M12 2c1 6 4 9 10 10-6 1-9 4-10 10-1-6-4-9-10-10 6-1 9-4 10-10z",
  home: "M3 11l9-8 9 8v10h-6v-6H9v6H3z",
  nft: "M5 4h14l-1 13-6 4-6-4zM9 9l3 5 3-5",
  user: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM5 21a7 7 0 0 1 14 0"
};

function Glyph({ name }) {
  const className = "xeco-g xeco-g--" + name;
  const d = PATHS[name];
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

const NAV = [
  { id: "top", label: "Ecosystem" },
  { id: "about", label: "About" },
  { id: "contact", label: "Contact" }
];
const FEATURES = [
  { icon: "bars", title: "Trade & Invest", text: "Real-time markets, stocks, crypto and more." },
  { icon: "pad", title: "Play & Earn", text: "Engaging games with real rewards." },
  { icon: "star", title: "Build Your Empire", text: "Grow, upgrade and earn more with Xavero." }
];

const TABS = [
  { icon: "home", label: "Home" },
  { icon: "pad", label: "Games" },
  { icon: "nft", label: "NFT" },
  { icon: "user", label: "Profile" }
];
const SOCIALS = ["telegram", "x-social"];

function getZoom() {
  const width = document.documentElement.clientWidth;
  if (width < 760) return 1;
  return Math.min(width, 1440) / 1024;
}

function PhoneScreen() {
  const actions = ACTIONS.map(item => (
    <span key={item.label}>
      <i><Glyph name={item.icon} /></i>
      {item.label}
    </span>
  ));
  const assets = ASSETS.map(item => (
    <div className="xeco-asset" key={item.name}>
      <i className={item.tone}>{item.mark}</i>
      <span>{item.name}</span>
      <b>{item.value}</b>
    </div>
  ));
  const tabs = TABS.map(item => (
    <span key={item.label}>
      <Glyph name={item.icon} />
      {item.label}
    </span>
  ));

  return (
    <div className="xeco-screen">
      <div className="xeco-status">
        <b>9:41</b>
        <svg viewBox="0 0 46 12" aria-hidden="true">
          <path d="M0 8h2v3H0zM4 6h2v5H4zM8 4h2v7H8zM12 2h2v9h-2zM18 5q5-5 10 0l-5 6zM31 3h12v7H31z" />
        </svg>
      </div>
      <div className="xeco-bar">
        <i className="xeco-mark">X</i>
        <Glyph name="bell" />
      </div>
      <div className="xeco-balance">
        <strong>457.00</strong>
        <small>+0.00</small>
      </div>
      <div className="xeco-actions">{actions}</div>
      <div className="xeco-reward">
        <Icon name="gift" />
        <p>Rewards<small>Claim daily bonus</small></p>
        <Icon name="arrow" />
      </div>
      <div className="xeco-assets-head">
        <b>Your assets</b>
        <span>View all ›</span>
      </div>
      {assets}
      <div className="xeco-tabs">{tabs}</div>
    </div>
  );
}

const Ecosystem = () => {
  const navigate = useNavigate();
  const { reducedMotion } = useAuthStatus();
  const [active, setActive] = useState("top");
  const [zoom, setZoom] = useState(getZoom);

  useEffect(() => {
    const onResize = () => setZoom(getZoom());
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const goTo = id => event => {
    event.preventDefault();
    setActive(id);
    const behavior = reducedMotion ? "auto" : "smooth";
    const node = document.getElementById(id);
    if (node) node.scrollIntoView({ behavior, block: "start" });
  };
  const openApp = () => navigate("/");
  const goTop = goTo("top");
  const goAbout = goTo("about");

  const reveal = reducedMotion ? {} : {
    initial: { opacity: 0, y: 24 },
    whileInView: { opacity: 1, y: 0 },
    viewport: { once: true },
    transition: { duration: 0.8, ease: [0.22, 1, 0.36, 1] }
  };
  const frameStyle = { zoom };

  const navLinks = NAV.map(item => {
    const href = "#" + item.id;
    const className = active === item.id ? "is-active" : "";
    const onClick = goTo(item.id);
    return <a key={item.id} href={href} className={className} onClick={onClick}>{item.label}</a>;
  });
  const features = FEATURES.map(item => (
    <article key={item.title}>
      <i><Glyph name={item.icon} /></i>
      <div>
        <h3>{item.title}</h3>
        <p>{item.text}</p>
      </div>
    </article>
  ));
  const socials = SOCIALS.map(name => (
    <button type="button" key={name} aria-label={name}>
      <Icon name={name} />
    </button>
  ));

  return (
    <div className="xeco-page" id="top">
      <div className="xeco-frame" style={frameStyle}>
     <section className="xh">
  <header className="xeco-header">
    <a href="#top" className="xeco-logo" onClick={goTop}>Xavero</a>
    <nav className="xeco-nav">{navLinks}</nav>
    <button type="button" className="xeco-open" onClick={openApp}>
      Open App
    </button>
  </header>

  <motion.div className="xh-body" {...reveal}>
    <span className="xh-badge">More than a wallet</span>
    <h1>Xavero Network</h1>
    <p className="xh-sub">Wallet, markets and games. Everything in one calm place.</p>
    <div className="xh-actions">
      <button type="button" className="xh-btn xh-btn--main" onClick={openApp}>Open App</button>
      <a href="#about" className="xh-btn" onClick={goAbout}>Learn more</a>
    </div>

    <div className="xh-tiles">
      <button type="button" onClick={openApp}>
        <i><Glyph name="bars" /></i>
        <span><b>Crypto</b><small>Live market and trading</small></span>
      </button>
      <button type="button" onClick={openApp}>
        <i><Glyph name="bolt" /></i>
        <span><b>Mining</b><small>Servers and energy</small></span>
      </button>
      <button type="button" onClick={openApp}>
        <i><Glyph name="pad" /></i>
        <span><b>Mini games</b><small>Empire, Pixel and more</small></span>
      </button>
      <button type="button" onClick={openApp}>
        <i><Glyph name="user" /></i>
        <span><b>Profile</b><small>Cards and NFTs</small></span>
      </button>
    </div>
  </motion.div>
</section>
<Showcase />
        <section className="xeco-about" id="about">
          <span className="xeco-arc" />
          <motion.div className="xeco-about-copy" {...reveal}>
            <span className="xeco-pill">About Xavero</span>
            <h2>More than<br />a <em>wallet</em></h2>
            <p>Xavero is a next-generation platform where finance, entertainment and opportunities come together.</p>
          </motion.div>
          <span className="xeco-divider" />
          <motion.div className="xeco-features" {...reveal}>{features}</motion.div>
        </section>

        <section className="xeco-contact" id="contact">
          <span className="xeco-planet xeco-planet--contact" />
          <motion.div className="xeco-contact-copy" {...reveal}>
            <span className="xeco-pill">Contact</span>
            <h2>Join the<em><span>Xavero</span> community</em></h2>
            <p>Stay updated, get the latest news<br />and be part of something bigger.</p>
            <div className="xeco-contact-actions">
              <a href={TELEGRAM_URL} className="xeco-btn xeco-btn--cream"><Icon name="telegram" /> Join Telegram</a>
              <a href={X_URL} className="xeco-btn xeco-btn--ghost"><Icon name="x-social" /> Founder portfolio</a>
            </div>
          </motion.div>
        </section>

        <footer className="xeco-footer">
          <span className="xeco-logo">Xavero</span>
          <span className="xeco-tagline">Build. Play. Earn.</span>
          <div className="xeco-socials">{socials}</div>
        </footer>

        <PoweredBy tone="ecosystem" />
      </div>
    </div>
  );
};

export default Ecosystem;