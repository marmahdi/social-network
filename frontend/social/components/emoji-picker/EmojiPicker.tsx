"use client";

import { useEffect, useRef } from "react";
import styles from "./emoji-picker.module.css";

const EMOJIS = [
  "😀","😂","😍","😎","🥺","😭","😅","🤣",
  "😊","😁","😢","😤","😡","🥳","🥰","🤩",
  "👍","👎","👋","🤝","🙏","👏","💪","✌️",
  "❤️","🧡","💛","💚","💙","💜","💔","💯",
  "🎉","🎊","🔥","✨","⭐","🌟","🎯","🚀",
];

interface Props {
  onSelect: (emoji: string) => void;
  onClose: () => void;
}

export default function EmojiPicker({ onSelect, onClose }: Props) {
  const ref = useRef<HTMLDivElement>(null);

  // Close when clicking outside
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        onClose();
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [onClose]);

  return (
    <div ref={ref} className={styles.picker}>
      <div className={styles.grid}>
        {EMOJIS.map((emoji) => (
          <button
            key={emoji}
            className={styles.emojiBtn}
            onClick={() => onSelect(emoji)}
            type="button"
          >
            {emoji}
          </button>
        ))}
      </div>
    </div>
  );
}
