import { useEffect, useRef, useState } from "react";
import { gsap } from "gsap";
import { rewards } from "../../../shared/rewards.js";
import { api } from "../lib/hotel";

const sector = 360 / rewards.length;
const point = (degrees, distance) => {
  const radians = ((degrees - 90) * Math.PI) / 180;
  return [150 + Math.cos(radians) * distance, 150 + Math.sin(radians) * distance];
};

export function RewardWheel({ stay, onClose, onSaved }) {
  const dialog = useRef(null);
  const wheel = useRef(null);
  const animation = useRef(null);
  const mounted = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(stay.rewardCode);

  useEffect(() => {
    const node = dialog.current;
    mounted.current = true;
    node.showModal();
    return () => {
      mounted.current = false;
      animation.current?.kill();
      node.close();
    };
  }, []);

  async function spin() {
    if (busy || result) return;
    setBusy(true);
    setError("");
    try {
      const { rewardCode } = await api(`/bookings/${stay.id}/reward`, {
        method: "POST",
      });
      const index = rewards.findIndex(({ code }) => code === rewardCode);
      if (!mounted.current) return;
      if (index < 0) throw new Error("The reward could not be displayed.");
      animation.current = gsap.to(wheel.current, {
        rotation: 2160 - index * sector,
        duration: window.matchMedia("(prefers-reduced-motion: reduce)").matches
          ? 0
          : 3.8,
        ease: "power4.out",
        onComplete: () => {
          setResult(rewardCode);
          setBusy(false);
          onSaved();
        },
      });
    } catch (problem) {
      if (!mounted.current) return;
      setError(problem.message);
      setBusy(false);
    }
  }

  const won = rewards.find(({ code }) => code === result);
  const savedIndex = Math.max(
    0,
    rewards.findIndex(({ code }) => code === stay.rewardCode),
  );
  return (
    <dialog
      ref={dialog}
      className="reward-dialog"
      aria-labelledby="reward-title"
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onClose();
      }}
    >
      <button
        className="reward-dialog__close"
        disabled={busy}
        onClick={onClose}
        aria-label="Close rewards"
      >
        ×
      </button>
      <p className="reward-dialog__eyebrow">StayHere · Room {stay.roomNumber}</p>
      <h2 id="reward-title">
        A little <em>extra.</em>
      </h2>
      <p>One complimentary gift with your confirmed reservation.</p>
      <div className="reward-wheel" aria-hidden="true">
        <svg
          ref={wheel}
          viewBox="0 0 300 300"
          style={{ transform: `rotate(${-savedIndex * sector}deg)` }}
        >
          {rewards.map(({ code, symbol }, index) => {
            const angle = index * sector;
            const start = point(angle - sector / 2, 143);
            const end = point(angle + sector / 2, 143);
            const [x, y] = point(angle, 99);
            return (
              <g key={code} className="reward-wheel__sector">
                <path
                  d={`M 150 150 L ${start.join(" ")} A 143 143 0 0 1 ${end.join(" ")} Z`}
                />
                <text x={x} y={y} transform={`rotate(${angle} ${x} ${y})`}>
                  {symbol}
                </text>
              </g>
            );
          })}
          <circle className="reward-wheel__rim" cx="150" cy="150" r="143" />
          <circle className="reward-wheel__hub" cx="150" cy="150" r="32" />
          <text className="reward-wheel__mark" x="150" y="150">
            S.
          </text>
        </svg>
      </div>
      {won ? (
        <div className="reward-dialog__result" role="status">
          <span>Your stay gift</span>
          <strong>{won.label}</strong>
          <p>Saved to your reservation and added to new PDF downloads.</p>
        </div>
      ) : (
        <ul className="reward-dialog__prizes">
          {rewards.map(({ code, label, symbol }) => (
            <li key={code}>
              <span aria-hidden="true">{symbol}</span> {label}
            </li>
          ))}
        </ul>
      )}
      {error && <p role="alert">{error}</p>}
      <button className="pill" disabled={busy} onClick={won ? onClose : spin}>
        {won ? "Back to my stay" : busy ? "Spinning…" : "Spin the wheel"}
      </button>
    </dialog>
  );
}
