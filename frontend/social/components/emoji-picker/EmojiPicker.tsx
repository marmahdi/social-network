"use client";

import styles from "./emoji-picker.module.css";

const EMOJIS = [
  "😀","😂","😍","😎","🥺","😭","😅","🤣",
  "😊","😁","😢","😤","😡","🥳","🥰","🤩",
  "👍","👎","👋","🤝","🙏","👏","💪","✌️",
  "❤️","🧡","💛","💚","💙","💜","🩵","💔",
  "🎉","💯","🔥","✨","⭐","🌟","🎯","🚀",
];

interface Props {
  onSelect: (emoji: string) => void;
  onClose: () => void;
}

export default function EmojiPicker({ onSelect, onClose }: Props) {
  return (
    <>
      {/* Full-screen backdrop — clicking anywhere outside closes the picker */}
      <div className={styles.backdrop} onClick={onClose} />

      <div className={styles.picker}>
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
    </>
  );
}
