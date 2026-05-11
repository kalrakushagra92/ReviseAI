import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ChevronRight, Check, Upload, ArrowRight } from 'lucide-react';
import { EXAMS, PAIN_POINTS } from '../constants';
import { cn } from '../lib/utils';

interface OnboardingProps {
  onComplete: (data: any) => void;
}

export default function Onboarding({ onComplete }: OnboardingProps) {
  const [step, setStep] = React.useState(1);
  const [exam, setExam] = React.useState('');
  const [pains, setPains] = React.useState<string[]>([]);

  const togglePain = (id: string) => {
    setPains(prev => prev.includes(id) ? prev.filter(p => p !== id) : [...prev, id]);
  };

  const next = () => setStep(s => s + 1);

  return (
    <div className="min-h-screen bg-background p-6 flex flex-col">
      <AnimatePresence mode="wait">
        {step === 1 && (
          <motion.div
            key="step1"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="flex-grow flex flex-col"
          >
            <div className="mt-12 space-y-2">
              <h1 className="text-3xl font-semibold tracking-tight text-primary">Welcome to ReviseAI</h1>
              <p className="text-on-surface-variant">Which exam are you preparing for?</p>
            </div>

            <div className="mt-8 space-y-3">
              {EXAMS.map(e => (
                <button
                  key={e.id}
                  onClick={() => { setExam(e.id); next(); }}
                  className={cn(
                    "w-full p-5 rounded-2xl border text-left transition-all",
                    exam === e.id ? "bg-primary text-white border-primary" : "bg-white border-surface-container-high hover:border-primary/50"
                  )}
                >
                  <div className="flex justify-between items-center">
                    <div>
                      <div className="font-semibold">{e.name}</div>
                      <div className={cn("text-sm", exam === e.id ? "text-white/80" : "text-on-surface-variant")}>{e.description}</div>
                    </div>
                    <ChevronRight className="w-5 h-5 opacity-50" />
                  </div>
                </button>
              ))}
            </div>
          </motion.div>
        )}

        {step === 2 && (
          <motion.div
            key="step2"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="flex-grow flex flex-col"
          >
             <div className="mt-12 space-y-2">
              <h1 className="text-3xl font-semibold tracking-tight text-primary">Let's find your focus</h1>
              <p className="text-on-surface-variant">What are your biggest challenges right now?</p>
            </div>

            <div className="mt-8 space-y-3">
              {PAIN_POINTS.map(p => (
                <button
                  key={p.id}
                  onClick={() => togglePain(p.id)}
                  className={cn(
                    "w-full p-5 rounded-2xl border text-left transition-all flex items-center justify-between",
                    pains.includes(p.id) ? "bg-primary/5 border-primary text-primary" : "bg-white border-surface-container-high"
                  )}
                >
                  <span className="font-medium">{p.label}</span>
                  {pains.includes(p.id) && <div className="bg-primary text-white p-1 rounded-full"><Check className="w-3 h-3" /></div>}
                </button>
              ))}
            </div>

            <div className="mt-auto pb-8">
              <button
                disabled={pains.length === 0}
                onClick={next}
                className="w-full bg-primary text-white py-4 rounded-full font-semibold flex items-center justify-center gap-2 disabled:opacity-50 transition-all"
              >
                Continue <ArrowRight className="w-5 h-5" />
              </button>
            </div>
          </motion.div>
        )}

        {step === 3 && (
          <motion.div
            key="step3"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="flex-grow flex flex-col items-center justify-center text-center space-y-8"
          >
            <div className="w-24 h-24 bg-primary/10 rounded-full flex items-center justify-center">
              <Upload className="w-10 h-10 text-primary" />
            </div>
            <div className="space-y-2">
              <h1 className="text-3xl font-semibold tracking-tight text-primary">Upload your first notes</h1>
              <p className="text-on-surface-variant max-w-xs mx-auto">
                PDFs, screenshots, or handwritten notes. AI will extract concepts for you.
              </p>
            </div>

            <div className="w-full space-y-4">
              <button
                onClick={() => onComplete({ exam, pains })}
                className="w-full border-2 border-dashed border-primary/20 bg-white p-8 rounded-3xl flex flex-col items-center gap-2 hover:bg-primary/5 transition-all"
              >
                <div className="p-3 bg-primary/10 rounded-2xl"><Upload className="w-6 h-6 text-primary" /></div>
                <span className="font-medium text-primary">Choose files to upload</span>
                <span className="text-xs text-on-surface-variant">Supports PDF, JPG, PNG</span>
              </button>

              <button
                onClick={() => onComplete({ exam, pains })}
                className="text-on-surface-variant underline py-2"
              >
                Skip for now
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
