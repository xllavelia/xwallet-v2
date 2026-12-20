import React, { useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { PokerCard } from "./PokerCard";
import { Icon } from "./icons";

const POKER_HANDS = [
  {
    rank: 1,
    name: "Royal Flush",
    desc: "A–K–Q–J–10 of the same suit. Unbeatable hand.",
    cards: [
      { rank: "A", suit: "spades" },
      { rank: "K", suit: "spades" },
      { rank: "Q", suit: "spades" },
      { rank: "J", suit: "spades" },
      { rank: "10", suit: "spades" },
    ],
  },
  {
    rank: 2,
    name: "Straight Flush",
    desc: "Five suited cards in sequence.",
    cards: [
      { rank: "9", suit: "hearts" },
      { rank: "8", suit: "hearts" },
      { rank: "7", suit: "hearts" },
      { rank: "6", suit: "hearts" },
      { rank: "5", suit: "hearts" },
    ],
  },
  {
    rank: 3,
    name: "Four of a Kind",
    desc: "Four cards of the same rank (Quads).",
    cards: [
      { rank: "Q", suit: "spades" },
      { rank: "Q", suit: "hearts" },
      { rank: "Q", suit: "diamonds" },
      { rank: "Q", suit: "clubs" },
      { rank: "7", suit: "spades" },
    ],
  },
  {
    rank: 4,
    name: "Full House",
    desc: "Three of a kind combined with a pair.",
    cards: [
      { rank: "K", suit: "spades" },
      { rank: "K", suit: "hearts" },
      { rank: "K", suit: "clubs" },
      { rank: "8", suit: "diamonds" },
      { rank: "8", suit: "spades" },
    ],
  },
  {
    rank: 5,
    name: "Flush",
    desc: "Any five cards of the same suit.",
    cards: [
      { rank: "A", suit: "diamonds" },
      { rank: "J", suit: "diamonds" },
      { rank: "8", suit: "diamonds" },
      { rank: "5", suit: "diamonds" },
      { rank: "2", suit: "diamonds" },
    ],
  },
  {
    rank: 6,
    name: "Straight",
    desc: "Five sequential cards of mixed suits.",
    cards: [
      { rank: "10", suit: "spades" },
      { rank: "9", suit: "hearts" },
      { rank: "8", suit: "clubs" },
      { rank: "7", suit: "diamonds" },
      { rank: "6", suit: "spades" },
    ],
  },
  {
    rank: 7,
    name: "Three of a Kind",
    desc: "Three cards of matching rank (Set/Trips).",
    cards: [
      { rank: "7", suit: "spades" },
      { rank: "7", suit: "hearts" },
      { rank: "7", suit: "diamonds" },
      { rank: "K", suit: "clubs" },
      { rank: "3", suit: "spades" },
    ],
  },
  {
    rank: 8,
    name: "Two Pair",
    desc: "Two distinct pairs with one kicker.",
    cards: [
      { rank: "J", suit: "spades" },
      { rank: "J", suit: "hearts" },
      { rank: "4", suit: "diamonds" },
      { rank: "4", suit: "clubs" },
      { rank: "A", suit: "spades" },
    ],
  },
  {
    rank: 9,
    name: "One Pair",
    desc: "Two cards of identical rank.",
    cards: [
      { rank: "10", suit: "hearts" },
      { rank: "10", suit: "clubs" },
      { rank: "A", suit: "spades" },
      { rank: "8", suit: "diamonds" },
      { rank: "5", suit: "hearts" },
    ],
  },
  {
    rank: 10,
    name: "High Card",
    desc: "When no combination is formed, highest card wins.",
    cards: [
      { rank: "A", suit: "spades" },
      { rank: "Q", suit: "diamonds" },
      { rank: "9", suit: "clubs" },
      { rank: "6", suit: "hearts" },
      { rank: "2", suit: "spades" },
    ],
  },
];

export default function PokerHandsOverlay({ open, onClose }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="pk-overlay-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22 }}
          onClick={onClose}
        >
          <motion.div
            className="pk-hands-sheet"
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", stiffness: 340, damping: 34 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="pk-sheet-handle" />
            <div className="pk-hands-header">
              <div>
                <span className="pk-kicker">TEXAS HOLD'EM</span>
                <h2 className="pk-hands-title">Hand Rankings</h2>
              </div>
              <button
                type="button"
                className="pk-icon-btn"
                onClick={onClose}
                aria-label="Close"
              >
                <Icon name="close" size={18} />
              </button>
            </div>

            <div className="pk-hands-list">
              {POKER_HANDS.map((h) => (
                <div key={h.rank} className="pk-hand-row">
                  <div className="pk-hand-meta">
                    <span className="pk-hand-index">
                      {String(h.rank).padStart(2, "0")}
                    </span>
                    <div className="pk-hand-text">
                      <span className="pk-hand-name">{h.name}</span>
                      <span className="pk-hand-desc">{h.desc}</span>
                    </div>
                  </div>
                  <div className="pk-hand-cards">
                    {h.cards.map((c, idx) => (
                      <div key={idx} className="pk-hand-mini-card">
                        <PokerCard card={c} variant="compact" />
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
