const FEATURES = [
  {
    number: "01",
    title: "ATS Engine Scoring",
    description:
      "Mengevaluasi keselarasan kata kunci industri, bobot teknis, dan struktur parsing otomatis rekrutmen.",
    accent: "text-blue-600 bg-blue-50 border-blue-100",
  },
  {
    number: "02",
    title: "Actionable Feedback",
    description:
      "Menemukan kelemahan kompetitif dan memberikan solusi konkrit untuk mendongkrak daya tarik portofolio Anda.",
    accent: "text-indigo-600 bg-indigo-50 border-indigo-100",
  },
  {
    number: "03",
    title: "Neural Role Matching",
    description:
      "Mencocokkan keahlian dengan posisi teknologi relevan beserta alasan spesifik tingkat kompatibilitasnya.",
    accent: "text-sky-600 bg-sky-50 border-sky-100",
  },
];

export default function FeatureHighlights() {
  return (
    <section className="mt-16 grid grid-cols-1 md:grid-cols-3 gap-5">
      {FEATURES.map((feature) => (
        <div
          key={feature.number}
          className="p-6 rounded-2xl bg-white border border-slate-200 hover:border-blue-300 hover:shadow-[0_16px_40px_-20px_rgba(37,99,235,0.35)] transition-all duration-300"
        >
          <div
            className={`w-9 h-9 rounded-lg border ${feature.accent} flex items-center justify-center mb-4 text-sm font-semibold`}
          >
            {feature.number}
          </div>
          <h3 className="font-semibold text-slate-900 text-base mb-2">
            {feature.title}
          </h3>
          <p className="text-sm text-slate-500 leading-relaxed">
            {feature.description}
          </p>
        </div>
      ))}
    </section>
  );
}
