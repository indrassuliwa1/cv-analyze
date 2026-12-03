import {
  AlertCircle,
  Award,
  Briefcase,
  CheckCircle2,
  ChevronRight,
  ExternalLink,
  KeyRound,
  Lightbulb,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import { getScoreColorConfig } from "@/lib/score";
import type { AnalysisResult } from "@/lib/types";
import ScoreRing from "./ScoreRing";

interface AnalysisResultsProps {
  result: AnalysisResult;
  onReset: () => void;
}

export default function AnalysisResults({ result, onReset }: AnalysisResultsProps) {
  const currentScore =
    typeof result.score === "number" ? result.score : result.atsScore || 0;
  const scoreStyle = getScoreColorConfig(currentScore);

  const missingList = result.missing_keywords || result.missingKeywords || [];
  const suggestionsList =
    result.suggestions || result.revisionTips || result.improvements || [];

  return (
    <section
      id="results-section"
      className="mt-14 space-y-7 animate-in fade-in slide-in-from-bottom-6 duration-500"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 flex items-center gap-3">
            <span className="w-9 h-9 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center">
              <Award className="w-5 h-5 text-blue-600" />
            </span>
            <span>Hasil Evaluasi AI</span>
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            Laporan diagnostik ATS & pencocokan peluang karir.
          </p>
        </div>
        <button
          onClick={onReset}
          className="self-start sm:self-auto inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-600 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl hover:border-blue-300 transition-all cursor-pointer"
        >
          <RefreshCw className="w-4 h-4" />
          <span>Reset</span>
        </button>
      </div>

      {/* Score & Summary */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div
          className={`bg-white rounded-2xl p-6 border ${scoreStyle.borderColor} ${scoreStyle.glowEffect} flex flex-col items-center justify-center text-center relative overflow-hidden`}
        >
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
            Skor Kecocokan ATS
          </span>
          <div className="relative flex items-center justify-center my-3">
            <ScoreRing score={currentScore} />
          </div>
          <span
            className={`inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1 rounded-full border ${scoreStyle.badgeBg} mt-2`}
          >
            {scoreStyle.status === "good" ? (
              <CheckCircle2 className="w-3.5 h-3.5" />
            ) : (
              <AlertCircle className="w-3.5 h-3.5" />
            )}
            {scoreStyle.categoryText}
          </span>
        </div>

        <div className="md:col-span-2 bg-white rounded-2xl p-6 sm:p-7 border border-slate-200 shadow-[0_2px_10px_rgba(15,23,42,0.04)] flex flex-col justify-center">
          <span className="text-xs font-semibold uppercase tracking-wider text-blue-600 flex items-center gap-2 mb-3">
            <Sparkles className="w-4 h-4" />
            Ringkasan Evaluasi ATS
          </span>
          <p className="text-slate-600 text-sm sm:text-base leading-relaxed">
            {result.summary}
          </p>
        </div>
      </div>

      {/* Strengths & Missing Keywords */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="bg-emerald-50/60 rounded-2xl p-6 sm:p-7 border border-emerald-200">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-9 h-9 rounded-lg bg-white border border-emerald-200 flex items-center justify-center text-emerald-600">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-emerald-800">
                Kekuatan CV
              </h3>
              <p className="text-xs text-emerald-600/80">
                Syarat dan kualifikasi yang berhasil dipenuhi
              </p>
            </div>
          </div>

          {result.strengths.length > 0 ? (
            <ul className="space-y-2.5">
              {result.strengths.map((item, idx) => (
                <li
                  key={idx}
                  className="text-sm text-emerald-900/90 flex items-start gap-3 leading-relaxed bg-white/70 p-3 rounded-xl border border-emerald-100"
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 mt-2 shrink-0" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-emerald-700/70">
              Belum ada data kekuatan terdeteksi.
            </p>
          )}
        </div>

        <div className="bg-rose-50/60 rounded-2xl p-6 sm:p-7 border border-rose-200">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-9 h-9 rounded-lg bg-white border border-rose-200 flex items-center justify-center text-rose-600">
              <KeyRound className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-rose-800">
                Missing Keywords
              </h3>
              <p className="text-xs text-rose-600/80">
                Keahlian kunci yang tidak terdeteksi di CV Anda
              </p>
            </div>
          </div>

          {missingList.length > 0 ? (
            <div className="flex flex-wrap gap-2 pt-1">
              {missingList.map((keyword, idx) => (
                <span
                  key={idx}
                  className="px-3 py-1.5 text-xs font-medium rounded-lg bg-white text-rose-700 border border-rose-200 flex items-center gap-2"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                  {keyword}
                </span>
              ))}
            </div>
          ) : (
            <p className="text-xs text-rose-700/70">
              Tidak ada missing keywords krusial yang terdeteksi.
            </p>
          )}
        </div>
      </div>

      {/* Suggestions */}
      {suggestionsList.length > 0 && (
        <div className="bg-blue-50/60 rounded-2xl p-6 sm:p-7 border border-blue-200">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-9 h-9 rounded-lg bg-white border border-blue-200 flex items-center justify-center text-blue-600">
              <Lightbulb className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-blue-900">
                Saran Perbaikan
              </h3>
              <p className="text-xs text-blue-600/80">
                Rekomendasi taktis untuk meningkatkan kalimat pada CV
              </p>
            </div>
          </div>

          <ul className="space-y-2.5">
            {suggestionsList.map((tip, idx) => (
              <li
                key={idx}
                className="text-sm text-blue-900/90 flex items-start gap-3 leading-relaxed bg-white/70 p-3.5 rounded-xl border border-blue-100"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-blue-500 mt-2 shrink-0" />
                <span>{tip}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Job Recommendations */}
      {result.jobRecommendations && result.jobRecommendations.length > 0 && (
        <div className="space-y-5">
          <div>
            <h3 className="text-xl font-bold text-slate-900 flex items-center gap-2.5">
              <Briefcase className="w-5 h-5 text-blue-600" />
              <span>Rekomendasi Posisi Pekerjaan</span>
            </h3>
            <p className="text-sm text-slate-500 mt-1">
              Peran dengan kecocokan tertinggi berdasarkan kualifikasi CV Anda.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
            {result.jobRecommendations.map((job, idx) => {
              const jobBadgeStyle = getScoreColorConfig(job.matchScore);
              const searchUrl = `https://www.linkedin.com/jobs/search/?keywords=${encodeURIComponent(
                job.title
              )}`;

              return (
                <div
                  key={idx}
                  className="bg-white rounded-xl p-5 border border-slate-200 hover:border-blue-300 hover:shadow-[0_16px_40px_-20px_rgba(37,99,235,0.4)] transition-all duration-300 flex flex-col justify-between group"
                >
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <span
                        className={`text-xs font-semibold px-2.5 py-0.5 rounded-md border ${jobBadgeStyle.badgeBg}`}
                      >
                        {job.matchScore}% Match
                      </span>
                      <ExternalLink className="w-4 h-4 text-slate-300 group-hover:text-blue-500 transition-colors" />
                    </div>
                    <h4 className="font-semibold text-slate-900 text-base group-hover:text-blue-700 transition-colors">
                      {job.title}
                    </h4>
                    {job.reason ? (
                      <p className="text-xs text-slate-500 mt-2 leading-relaxed">
                        {job.reason}
                      </p>
                    ) : (
                      <>
                        {job.company && (
                          <p className="text-xs text-slate-500 mt-1">{job.company}</p>
                        )}
                        {job.location && (
                          <p className="text-xs text-slate-400 mt-0.5">{job.location}</p>
                        )}
                      </>
                    )}

                    <div className="flex flex-wrap gap-1.5 mt-4">
                      {job.skillsMatch.map((skill, sIdx) => (
                        <span
                          key={sIdx}
                          className="text-[11px] px-2 py-0.5 rounded-md bg-slate-50 text-blue-700 border border-slate-200"
                        >
                          {skill}
                        </span>
                      ))}
                    </div>
                  </div>

                  <a
                    href={searchUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-5 w-full py-2.5 px-3 rounded-lg text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 transition-colors flex items-center justify-center gap-1.5"
                  >
                    <span>Cari Lowongan Terkait</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </a>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
