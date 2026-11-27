import { Angry, Minus, ThumbsDown, ThumbsUp } from "lucide-react";

export const SENTIMENTS = [
  { value: "POSITIVE", label: "Positive", Icon: ThumbsUp },
  { value: "NEGATIVE", label: "Negative", Icon: ThumbsDown },
  { value: "NEUTRAL", label: "Neutral", Icon: Minus },
  { value: "TROLL", label: "Troll", Icon: Angry },
];

export default function SentimentPill({ value, onChange, disabled = false }) {
  return (
    <div className="sentiment-group" role="group" aria-label="Classify sentiment">
      {SENTIMENTS.map(({ value: v, label, Icon }) => {
        const active = value === v;
        return (
          <button
            key={v}
            type="button"
            className={`sentiment-btn ${v}${active ? " active" : ""}`}
            aria-pressed={active}
            disabled={disabled}
            onClick={() => onChange(v)}
          >
            <Icon size={14} aria-hidden="true" />
            {label}
          </button>
        );
      })}
    </div>
  );
}
