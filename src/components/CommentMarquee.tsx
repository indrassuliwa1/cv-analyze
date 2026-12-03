import type { VisitorComment } from "@/lib/types";

const SAMPLE_COMMENTS: VisitorComment[] = [
  { id: "sample-1", name: "CyberUser", comment: "Sistem AI ATS parser-nya sangat membantu dan mudah digunakan!" },
  { id: "sample-2", name: "FrontendDev", comment: "Saran missing keywords sangat membantu lolos screening tech stack modern." },
  { id: "sample-3", name: "RecruiterPro", comment: "Algoritma evaluasi CV yang akurat dan rapi." },
  { id: "sample-4", name: "SystemAgent", comment: "Tampilan bersih, cepat, dan nyaman dipakai." },
];

interface CommentMarqueeProps {
  comments: VisitorComment[];
}

export default function CommentMarquee({ comments }: CommentMarqueeProps) {
  const displayComments = comments.length > 0 ? comments : SAMPLE_COMMENTS;
  // Dua salinan cukup untuk animasi translateX(-50%) yang mulus.
  const marqueeList = [...displayComments, ...displayComments];

  return (
    <aside
      aria-label="Komentar Pengunjung Berjalan"
      className="relative z-20 w-full overflow-hidden border-y border-slate-200 bg-white/80 py-3 backdrop-blur"
    >
      <div className="pointer-events-none absolute left-0 top-0 bottom-0 w-16 sm:w-32 bg-gradient-to-r from-[#f7f9fc] to-transparent z-10" />
      <div className="pointer-events-none absolute right-0 top-0 bottom-0 w-16 sm:w-32 bg-gradient-to-l from-[#f7f9fc] to-transparent z-10" />

      <div className="animate-marquee-infinite flex items-center gap-4 sm:gap-6 px-4">
        {marqueeList.map((item, idx) => (
          <div
            key={`${item.id}-${idx}`}
            className="shrink-0 flex items-center gap-2.5 px-4 py-2 rounded-xl bg-white border border-slate-200 shadow-[0_2px_8px_rgba(15,23,42,0.04)] hover:border-blue-200 transition-colors cursor-default"
          >
            <span className="flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-blue-50 border border-blue-100 text-blue-700 text-xs font-medium shrink-0">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />@
              {item.name}
            </span>
            <span className="text-xs sm:text-sm text-slate-600 leading-none">
              &ldquo;{item.comment}&rdquo;
            </span>
          </div>
        ))}
      </div>
    </aside>
  );
}
