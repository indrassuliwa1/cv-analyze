export interface ScoreColorConfig {
  hex: string;
  textColor: string;
  bgColor: string;
  borderColor: string;
  ringBorderColor: string;
  glowEffect: string;
  badgeBg: string;
  categoryText: string;
  status: "good" | "warning" | "danger";
}

// Score thresholds styling:
// < 60: Rose
// 60 - 70: Amber
// > 70: Emerald
export const getScoreColorConfig = (score: number): ScoreColorConfig => {
  if (score > 70) {
    return {
      hex: "#059669",
      textColor: "text-emerald-600",
      bgColor: "bg-emerald-50",
      borderColor: "border-emerald-200",
      ringBorderColor: "border-emerald-500",
      glowEffect: "shadow-[0_10px_30px_-10px_rgba(5,150,105,0.35)]",
      badgeBg: "bg-emerald-50 text-emerald-700 border-emerald-200",
      categoryText: "Kategori: Sangat Baik (ATS Match)",
      status: "good",
    };
  }

  if (score >= 60) {
    return {
      hex: "#d97706",
      textColor: "text-amber-600",
      bgColor: "bg-amber-50",
      borderColor: "border-amber-200",
      ringBorderColor: "border-amber-500",
      glowEffect: "shadow-[0_10px_30px_-10px_rgba(217,119,6,0.3)]",
      badgeBg: "bg-amber-50 text-amber-700 border-amber-200",
      categoryText: "Kategori: Cukup / Perlu Peningkatan",
      status: "warning",
    };
  }

  return {
    hex: "#e11d48",
    textColor: "text-rose-600",
    bgColor: "bg-rose-50",
    borderColor: "border-rose-200",
    ringBorderColor: "border-rose-500",
    glowEffect: "shadow-[0_10px_30px_-10px_rgba(225,29,72,0.3)]",
    badgeBg: "bg-rose-50 text-rose-700 border-rose-200",
    categoryText: "Kategori: Kurang / Perlu Revisi Besar",
    status: "danger",
  };
};
