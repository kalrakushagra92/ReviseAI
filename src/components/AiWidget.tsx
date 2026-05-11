import React from 'react';
import { motion } from 'motion/react';
import { Brain, CheckCircle2, ChevronRight, X, Sparkles, AlertCircle } from 'lucide-react';
import { cn } from '../lib/utils';

interface QuizProps {
  questions: {
    q: string;
    options: string[];
    a: string;
    explanation?: string;
  }[];
}

export function QuizWidget({ questions }: QuizProps) {
  const [current, setCurrent] = React.useState(0);
  const [selected, setSelected] = React.useState<string | null>(null);
  const [showExplanation, setShowExplanation] = React.useState(false);
  const [score, setScore] = React.useState(0);
  const [finished, setFinished] = React.useState(false);

  if (!questions || questions.length === 0) {
    return (
      <div className="bg-surface-container p-6 rounded-3xl text-center">
        <AlertCircle className="w-8 h-8 text-on-surface-variant mx-auto mb-2 opacity-50" />
        <p className="text-sm font-bold text-on-surface-variant">Quiz content unavailable</p>
      </div>
    );
  }

  const q = questions[current];

  const handleSelect = (opt: string) => {
    if (selected) return;
    setSelected(opt);
    if (opt === q.a) setScore(s => s + 1);
  };

  const handleNext = () => {
    if (current < questions.length - 1) {
      setCurrent(current + 1);
      setSelected(null);
      setShowExplanation(false);
    } else {
      setFinished(true);
    }
  };

  if (finished) {
    return (
      <div className="bg-primary/5 rounded-3xl p-6 border border-primary/10 text-center space-y-4">
        <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto">
          <Sparkles className="w-8 h-8 text-primary" />
        </div>
        <div>
          <h3 className="font-bold text-primary">Quiz Completed!</h3>
          <p className="text-sm text-on-surface-variant font-medium">You scored {score} out of {questions.length}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-3xl p-6 border border-surface-container-high shadow-lg space-y-6">
      <div className="flex justify-between items-center text-[10px] font-bold text-on-surface-variant uppercase tracking-widest">
        <span>Question {current + 1}/{questions.length}</span>
        <span>Score: {score}</span>
      </div>

      <h3 className="font-bold text-on-surface text-lg leading-tight">{q.q}</h3>

      <div className="space-y-3">
        {q.options.map((opt, i) => {
          const isCorrect = opt === q.a;
          const isSelected = selected === opt;
          return (
            <button
              key={i}
              onClick={() => handleSelect(opt)}
              className={cn(
                "w-full text-left p-4 rounded-2xl border-2 transition-all font-medium text-sm flex justify-between items-center",
                isSelected && isCorrect && "bg-primary/10 border-primary text-primary",
                isSelected && !isCorrect && "bg-error/10 border-error text-error",
                !selected && "border-surface-container-high hover:border-primary/30 hover:bg-surface-container-low",
                selected && !isSelected && isCorrect && "border-primary/50 opacity-60",
                selected && !isSelected && !isCorrect && "border-surface-container-high opacity-40"
              )}
            >
              {opt}
              {isSelected && (isCorrect ? <CheckCircle2 className="w-4 h-4" /> : <X className="w-4 h-4" />)}
            </button>
          );
        })}
      </div>

      {selected && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-4"
        >
          {q.explanation && (
            <div className="bg-surface-container-low p-4 rounded-2xl text-xs text-on-surface-variant leading-relaxed italic border border-surface-container-high">
              <span className="font-bold text-primary block mb-1">AI Explanation</span>
              {q.explanation}
            </div>
          )}
          <button
            onClick={handleNext}
            className="w-full bg-primary text-white py-4 rounded-2xl font-bold flex items-center justify-center gap-2 shadow-lg shadow-primary/20 active:scale-95 transition-all"
          >
            {current < questions.length - 1 ? "Next Question" : "Finish Quiz"}
            <ChevronRight className="w-4 h-4" />
          </button>
        </motion.div>
      )}
    </div>
  );
}

export function SummaryWidget({ points }: { points: string[] }) {
  if (!points || points.length === 0) return null;
  return (
    <div className="bg-primary/5 rounded-3xl p-6 border border-primary/10 space-y-4">
      <div className="flex items-center gap-2">
        <Sparkles className="w-5 h-5 text-primary" />
        <h3 className="font-bold text-primary text-sm uppercase tracking-widest">Key Concept Summary</h3>
      </div>
      <ul className="space-y-3">
        {points.map((p, i) => (
          <li key={i} className="flex gap-3 text-sm text-on-surface font-medium leading-relaxed">
            <span className="w-1.5 h-1.5 bg-primary rounded-full mt-2 shrink-0" />
            {p}
          </li>
        ))}
      </ul>
    </div>
  );
}
