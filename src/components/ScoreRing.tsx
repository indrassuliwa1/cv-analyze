import { getScoreColorConfig } from "@/lib/score";

interface ScoreRingProps {
  score: number;
}

export default function ScoreRing({ score }: ScoreRingProps) {
  const clamped = Math.min(100, Math.max(0, score));
  const style = getScoreColorConfig(clamped);
  const angle = clamped * 3.6;

  return (
    <div
      className={`w-36 h-36 rounded-full p-[7px] ${style.glowEffect} transition-all duration-700`}
      style={{
        background: `conic-gradient(${style.hex} ${angle}deg, #e8edf5 ${angle}deg)`,
      }}
    >
      <div className="w-full h-full rounded-full bg-white flex items-center justify-center">
        <span className={`text-5xl font-extrabold ${style.textColor} tracking-tight`}>
          {clamped}
          <span className="text-lg font-semibold text-slate-400">/100</span>
        </span>
      </div>
    </div>
  );
}
