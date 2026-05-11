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
    <div className="min-h-screen bg-cream p-4 md:p-8 flex flex-col items-center justify-center font-sans">
      <div className="max-w-md w-full">
        <AnimatePresence mode="wait">
          {step === 1 && (
            <motion.div
              key="step1"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-10"
            >
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <span className="w-8 h-1 bg-indigo rounded-full" />
                  <span className="text-[10px] font-bold text-indigo uppercase tracking-widest">Protocol 01/03</span>
                </div>
                <h1 className="text-4xl font-bold tracking-tight text-slate-900 leading-tight">
                  Welcome to <span className="font-serif italic text-indigo">ReviseAI</span>.
                </h1>
                <p className="text-slate-400 font-medium">Identify your target academic objective.</p>
              </div>

              <div className="space-y-3">
                {EXAMS.map(e => (
                  <button
                    key={e.id}
                    onClick={() => { setExam(e.id); next(); }}
                    className={cn(
                      "w-full p-6 rounded-3xl border text-left transition-all group",
                      exam === e.id 
                        ? "bg-indigo text-white border-indigo shadow-premium" 
                        : "bg-white border-black/5 hover:border-indigo/30 hover:bg-white shadow-soft"
                    )}
                  >
                    <div className="flex justify-between items-center">
                      <div>
                        <div className="font-bold text-lg">{e.name}</div>
                        <div className={cn("text-xs font-medium", exam === e.id ? "text-white/80" : "text-slate-400")}>{e.description}</div>
                      </div>
                      <ChevronRight className={cn("w-5 h-5 transition-transform group-hover:translate-x-1", exam === e.id ? "text-white" : "text-indigo")} />
                    </div>
                  </button>
                ))}
              </div>
            </motion.div>
          )}

          {step === 2 && (
            <motion.div
              key="step2"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-10"
            >
               <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <span className="w-4 h-1 bg-indigo/20 rounded-full" />
                  <span className="w-8 h-1 bg-indigo rounded-full" />
                  <span className="text-[10px] font-bold text-indigo uppercase tracking-widest">Protocol 02/03</span>
                </div>
                <h1 className="text-4xl font-bold tracking-tight text-slate-900 leading-tight">Define your <span className="font-serif italic text-indigo">hurdles</span>.</h1>
                <p className="text-slate-400 font-medium">What prevents you from achieving full mastery?</p>
              </div>

              <div className="space-y-3">
                {PAIN_POINTS.map(p => (
                  <button
                    key={p.id}
                    onClick={() => togglePain(p.id)}
                    className={cn(
                      "w-full p-6 rounded-3xl border text-left transition-all flex items-center justify-between group",
                      pains.includes(p.id) 
                        ? "bg-indigo/5 border-indigo text-indigo" 
                        : "bg-white border-black/5 shadow-soft hover:border-black/10"
                    )}
                  >
                    <span className="font-bold">{p.label}</span>
                    {pains.includes(p.id) ? (
                      <div className="bg-indigo text-white p-1 rounded-full"><Check className="w-3 h-3" /></div>
                    ) : (
                      <div className="w-5 h-5 rounded-full border border-black/10 group-hover:border-indigo/30" />
                    )}
                  </button>
                ))}
              </div>

              <button
                disabled={pains.length === 0}
                onClick={next}
                className="w-full bg-indigo text-white py-5 rounded-3xl font-bold flex items-center justify-center gap-2 disabled:opacity-50 transition-all shadow-premium hover:bg-indigo/90"
              >
                Proceed to Setup <ArrowRight className="w-5 h-5" />
              </button>
            </motion.div>
          )}

          {step === 3 && (
            <motion.div
              key="step3"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="flex flex-col items-center text-center space-y-10"
            >
              <div className="w-24 h-24 bg-white border border-black/5 rounded-[2.5rem] shadow-premium flex items-center justify-center">
                <Upload className="w-10 h-10 text-indigo animate-bounce" />
              </div>

              <div className="space-y-4">
                <div className="flex items-center justify-center gap-2">
                  <span className="w-4 h-1 bg-indigo/20 rounded-full" />
                  <span className="w-4 h-1 bg-indigo/20 rounded-full" />
                  <span className="w-8 h-1 bg-indigo rounded-full" />
                </div>
                <h1 className="text-4xl font-bold tracking-tight text-slate-900 leading-[1.1]">
                  Inject your <span className="font-serif italic text-indigo">data</span>.
                </h1>
                <p className="text-slate-400 font-medium max-w-xs mx-auto">
                  Upload existing material to initialize your personalized study graph.
                </p>
              </div>

              <div className="w-full space-y-6">
                <button
                  onClick={() => onComplete({ exam, pains })}
                  className="w-full border-2 border-dashed border-indigo/20 bg-white p-10 rounded-[3rem] flex flex-col items-center gap-4 hover:bg-indigo/[0.02] hover:border-indigo/40 transition-all group"
                >
                  <div className="p-4 bg-indigo/5 rounded-2xl group-hover:scale-110 transition-transform"><Upload className="w-6 h-6 text-indigo" /></div>
                  <div className="space-y-1">
                    <span className="font-bold text-indigo block">Choose source materials</span>
                    <span className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">Supports PDF, JPG, PNG</span>
                  </div>
                </button>

                <button
                  onClick={() => onComplete({ exam, pains })}
                  className="text-slate-400 font-bold text-[10px] uppercase tracking-widest hover:text-indigo transition-colors"
                >
                  Skip for later
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
