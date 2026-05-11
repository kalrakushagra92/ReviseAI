import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Brain, Sparkles, AlertCircle, CheckCircle2, ChevronRight, History, Loader2 } from 'lucide-react';
import { cn } from '../lib/utils';
import ReactMarkdown from 'react-markdown';
import { db, auth, handleFirestoreError, OperationType } from '../lib/firebase';
import { collection, query, where, getDocs, doc, updateDoc, serverTimestamp, orderBy, limit } from 'firebase/firestore';

interface RevisionSessionProps {
  noteId?: string;
  onClose: () => void;
}

export default function RevisionSession({ noteId, onClose }: RevisionSessionProps) {
  const [loading, setLoading] = React.useState(true);
  const [cards, setCards] = React.useState<any[]>([]);
  const [currentIndex, setCurrentIndex] = React.useState(0);
  const [isFlipped, setIsFlipped] = React.useState(false);
  const [showExplanation, setShowExplanation] = React.useState(false);

  React.useEffect(() => {
    async function fetchCards() {
      if (!auth.currentUser) return;
      try {
        let q;
        if (noteId) {
          q = query(
            collection(db, 'users', auth.currentUser.uid, 'flashcards'),
            where('noteId', '==', noteId)
          );
        } else {
          q = query(
            collection(db, 'users', auth.currentUser.uid, 'flashcards'),
            where('nextRevision', '<=', new Date().toISOString()),
            orderBy('nextRevision'),
            limit(10)
          );
        }
        const snap = await getDocs(q);
        const data = snap.docs.map(d => ({ id: d.id, ...d.data() as object }));
        setCards(data);
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, `users/${auth.currentUser?.uid}/flashcards`);
      } finally {
        setLoading(false);
      }
    }
    fetchCards();
  }, [noteId]);

  const currentCard = cards[currentIndex];

  const handleRating = async (rating: string) => {
    if (!auth.currentUser || !currentCard) return;

    // Simple SM-2 logic
    let interval = currentCard.interval || 1;
    let repetition = currentCard.repetition || 0;
    let easeFactor = currentCard.easeFactor || 2.5;

    if (rating === 'forgot') {
      repetition = 0;
      interval = 1;
    } else {
      repetition++;
      if (repetition === 1) interval = 1;
      else if (repetition === 2) interval = 6;
      else interval = Math.round(interval * easeFactor);

      // Adjust ease factor
      const q = rating === 'hard' ? 3 : rating === 'medium' ? 4 : 5;
      easeFactor = easeFactor + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02));
      if (easeFactor < 1.3) easeFactor = 1.3;
    }

    const nextDate = new Date();
    nextDate.setDate(nextDate.getDate() + interval);

    try {
      const cardRef = doc(db, 'users', auth.currentUser.uid, 'flashcards', currentCard.id);
      await updateDoc(cardRef, {
        difficulty: rating,
        repetition,
        interval,
        easeFactor,
        nextRevision: nextDate.toISOString(),
        lastRevised: serverTimestamp()
      });
    } catch (err) {
       handleFirestoreError(err, OperationType.UPDATE, `users/${auth.currentUser.uid}/flashcards/${currentCard.id}`);
    }

    setIsFlipped(false);
    setShowExplanation(false);
    if (currentIndex < cards.length - 1) {
      setCurrentIndex(i => i + 1);
    } else {
      onClose();
    }
  };

  if (loading) {
    return (
      <div className="fixed inset-0 bg-background z-50 flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (cards.length === 0) {
    return (
      <div className="fixed inset-0 bg-background z-50 flex flex-col items-center justify-center p-6 text-center space-y-6">
        <div className="w-20 h-20 bg-primary/10 rounded-full flex items-center justify-center">
          <CheckCircle2 className="w-10 h-10 text-primary" />
        </div>
        <div className="space-y-2">
          <h2 className="text-2xl font-bold text-primary">All Done!</h2>
          <p className="text-on-surface-variant">No more cards due for revision today. Take a break!</p>
        </div>
        <button onClick={onClose} className="bg-primary text-white px-8 py-3 rounded-full font-bold">
          Go Back
        </button>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-cream z-[200] flex flex-col font-sans">
      {/* Session Header */}
      <header className="p-4 md:p-8 flex items-center justify-between max-w-4xl mx-auto w-full shrink-0">
        <button 
          onClick={onClose} 
          className="w-10 h-10 md:w-12 md:h-12 flex items-center justify-center hover:bg-white/50 rounded-xl md:rounded-2xl transition-colors border border-black/5"
        >
          <X className="w-5 h-5 text-slate-400" />
        </button>
        
        <div className="flex-grow mx-4 md:mx-8">
           <div className="flex items-center justify-between mb-1.5 md:mb-2">
             <span className="text-[9px] md:text-[10px] font-bold text-slate-400 uppercase tracking-widest">Daily Alignment</span>
             <span className="text-[9px] md:text-[10px] font-bold text-indigo uppercase tracking-widest">{currentIndex + 1} of {cards.length}</span>
           </div>
           <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden border border-black/5">
              <motion.div
                className="h-full bg-indigo shadow-[0_0_8px_rgba(79,70,229,0.4)]"
                initial={{ width: 0 }}
                animate={{ width: `${((currentIndex + 1) / cards.length) * 100}%` }}
              />
           </div>
        </div>

        <div className="w-12 h-12 bg-white rounded-2xl border border-black/5 flex items-center justify-center">
           <Brain className="w-5 h-5 text-indigo animate-pulse" />
        </div>
      </header>

      {/* Card Arena */}
      <main className="flex-grow flex items-center justify-center p-4 md:p-6 perspective-[2000px] overflow-hidden">
        <div className="w-full max-w-lg h-full max-h-[500px] md:max-h-[600px] aspect-[4/5] relative">
          <AnimatePresence mode="wait">
            <motion.div
              key={currentIndex}
              initial={{ opacity: 0, x: 100, rotate: 5 }}
              animate={{ opacity: 1, x: 0, rotate: 0 }}
              exit={{ opacity: 0, x: -100, rotate: -5 }}
              className="w-full h-full relative"
            >
              <div 
                className="w-full h-full relative preserve-3d transition-transform duration-700 ease-[cubic-bezier(0.4,0,0.2,1)]"
                style={{ transform: isFlipped ? 'rotateY(180deg)' : 'rotateY(0deg)' }}
                onClick={() => setIsFlipped(!isFlipped)}
              >
                {/* Visual Front */}
                <div className="absolute inset-0 bg-white rounded-[2rem] md:rounded-[3rem] shadow-premium border border-black/5 p-6 md:p-12 flex flex-col items-center justify-center text-center backface-hidden cursor-pointer">
                  <div className="space-y-4 md:space-y-8">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.3em]">Query</span>
                    <h2 className="text-xl md:text-3xl lg:text-4xl font-bold text-slate-900 leading-tight tracking-tight">
                      {currentCard.question}
                    </h2>
                    <div className="pt-4 md:pt-8">
                       <div className="inline-flex items-center gap-2 px-4 py-2 bg-indigo/5 text-indigo rounded-full text-[10px] font-bold uppercase tracking-widest">
                          <Sparkles className="w-3.5 h-3.5" /> Tap to reveal truth
                       </div>
                    </div>
                  </div>
                </div>
 
                {/* Visual Back */}
                <div 
                  className="absolute inset-0 bg-white rounded-[2rem] md:rounded-[3rem] shadow-premium border border-black/5 p-6 md:p-12 flex flex-col backface-hidden cursor-default overflow-hidden"
                  style={{ transform: 'rotateY(180deg)' }}
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex flex-col h-full">
                    <span className="text-[10px] font-bold text-indigo uppercase tracking-[0.3em] mb-4 md:mb-8 text-center shrink-0">Synthesized Answer</span>
                    
                    <div className="flex-grow overflow-y-auto no-scrollbar flex items-center justify-center">
                       <p className="text-lg md:text-2xl lg:text-3xl font-bold text-slate-900 leading-tight text-center">
                         {currentCard.answer}
                       </p>
                    </div>
 
                    <div className="mt-4 md:mt-8 shrink-0">
                       <button
                        onClick={() => setShowExplanation(!showExplanation)}
                        className={cn(
                          "w-full py-4 rounded-3xl font-bold text-xs flex items-center justify-center gap-2 transition-all",
                          showExplanation ? "bg-indigo text-white shadow-premium" : "bg-indigo/5 text-indigo hover:bg-indigo/10"
                        )}
                      >
                        <Sparkles className="w-4 h-4" />
                        {showExplanation ? "Hide Context" : "Explain with AI Insight"}
                      </button>
                    </div>
                  </div>

                  {/* Nested AI Insight Overlay */}
                  <AnimatePresence>
                    {showExplanation && (
                      <motion.div
                        initial={{ y: '100%' }}
                        animate={{ y: 0 }}
                        exit={{ y: '100%' }}
                        transition={{ type: 'spring', damping: 25, stiffness: 200 }}
                        className="absolute inset-0 bg-indigo p-12 text-white overflow-y-auto no-scrollbar z-20"
                      >
                         <button 
                           onClick={() => setShowExplanation(false)}
                           className="absolute top-8 right-8 w-10 h-10 bg-white/10 rounded-xl flex items-center justify-center hover:bg-white/20 transition-colors"
                         >
                           <X className="w-5 h-5" />
                         </button>

                         <div className="space-y-6">
                            <div className="flex items-center gap-3">
                               <div className="w-8 h-8 bg-white/20 rounded-lg flex items-center justify-center">
                                 <Brain className="w-4 h-4" />
                               </div>
                               <h4 className="text-sm font-bold uppercase tracking-widest">AI Context</h4>
                            </div>
                            <div className="prose prose-invert prose-sm font-medium leading-relaxed opacity-90">
                              <ReactMarkdown>{currentCard.explanation}</ReactMarkdown>
                            </div>
                         </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </main>

      {/* Mastery Ratings */}
      <footer className="p-4 md:p-8 pb-8 md:pb-12 bg-white/50 backdrop-blur-xl border-t border-black/5 min-h-[140px] flex items-center justify-center shrink-0">
        <AnimatePresence mode="wait">
          {!isFlipped ? (
            <motion.button
              key="primary-flip"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              onClick={() => setIsFlipped(true)}
              className="w-full max-w-xs py-4 md:py-5 bg-indigo text-white rounded-2xl md:rounded-[2rem] font-bold shadow-premium hover:bg-indigo/90 transition-all flex items-center justify-center gap-2 group"
            >
              Flip to Verify <ChevronRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </motion.button>
          ) : (
            <motion.div
               key="rating-controls"
               initial={{ opacity: 0, scale: 0.95 }}
               animate={{ opacity: 1, scale: 1 }}
               className="grid grid-cols-2 sm:flex sm:justify-center gap-3 md:gap-4 w-full max-w-lg"
            >
              {[
                { label: 'Forgot', color: 'bg-rose-500', icon: AlertCircle, id: 'forgot' },
                { label: 'Hard', color: 'bg-orange-400', icon: History, id: 'hard' },
                { label: 'Medium', color: 'bg-blue-400', icon: ChevronRight, id: 'medium' },
                { label: 'Easy', color: 'bg-indigo', icon: CheckCircle2, id: 'easy' },
              ].map((btn) => (
                <button
                  key={btn.id}
                  onClick={() => handleRating(btn.id)}
                  className="flex flex-col items-center gap-2 group p-2 rounded-2xl hover:bg-white transition-all shadow-none hover:shadow-premium"
                >
                  <div className={cn("w-10 h-10 md:w-14 md:h-14 rounded-xl md:rounded-2xl text-white flex items-center justify-center group-hover:scale-110 transition-transform shadow-medium", btn.color)}>
                    <btn.icon className="w-5 h-5 md:w-6 md:h-6" />
                  </div>
                  <span className="text-[9px] md:text-[10px] font-bold text-slate-400 uppercase tracking-widest group-hover:text-slate-900 transition-colors">{btn.label}</span>
                </button>
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </footer>

      <style>{`
        .preserve-3d { transform-style: preserve-3d; }
        .backface-hidden { backface-visibility: hidden; }
      `}</style>
    </div>
  );
}

