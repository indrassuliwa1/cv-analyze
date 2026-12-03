export interface JobRecommendation {
  title: string;
  company?: string;
  location?: string;
  reason?: string;
  matchScore: number;
  skillsMatch: string[];
}

export interface AnalysisResult {
  score?: number;
  atsScore?: number;
  summary: string;
  strengths: string[];
  missing_keywords?: string[];
  missingKeywords?: string[];
  suggestions?: string[];
  revisionTips?: string[];
  improvements?: string[];
  jobRecommendations?: JobRecommendation[];
}

export interface VisitorComment {
  id: string | number;
  name: string;
  comment: string;
  created_at?: string;
}
