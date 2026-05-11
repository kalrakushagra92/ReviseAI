export interface Topic {
  id: string;
  name: string;
  subject: string;
  retention: number; // 0-100
  lastRevised: string;
  nextRevision: string;
  status: 'good' | 'needs-review' | 'critical';
}

export interface Flashcard {
  id: string;
  topicId: string;
  question: string;
  answer: string;
  difficulty?: 'easy' | 'medium' | 'hard' | 'forgot';
}

export interface UserStats {
  streak: number;
  readiness: number; // 0-100
  confidenceTrend: number[];
  syllabusCompletion: number;
}
