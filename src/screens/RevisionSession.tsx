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
        const data = snap.docs.map(d => ({ id: d.id, ...d.data() }));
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
    <div className="fixed inset-0 bg-background z-50 flex flex-col">
      {/* Header */}
      <header className="p-4 flex items-center justify-between">
        <button onClick={onClose} className="p-2 hover:bg-surface-container-low rounded-full transition-colors">
          <X className="w-6 h-6 text-on-surface-variant" />
        </button>
        <div className="flex-grow mx-4">
          <div className="w-full h-1.5 bg-surface-container-high rounded-full overflow-hidden">
            <motion.div
              className="h-full bg-primary"
              initial={{ width: 0 }}
              animate={{ width: `${((currentIndex + 1) / cards.length) * 100}%` }}
            />
          </div>
        </div>
        <div className="text-sm font-bold text-primary px-3 py-1 bg-primary/10 rounded-full">
          {currentIndex + 1}/{cards.length}
        </div>
      </header>

      <main className="flex-grow p-6 flex flex-col items-center justify-center overflow-hidden">
        {/* Flashcard */}
        <div className="w-full max-w-sm flex-grow flex flex-col relative py-4">
          <div className="flex-grow relative perspective-[1000px]">
            <motion.div
              animate={{ rotateY: isFlipped ? 180 : 0 }}
              transition={{ duration: 0.6, type: "spring", stiffness: 260, damping: 20 }}
              className="w-full h-full relative preserve-3d cursor-pointer"
              onClick={() => setIsFlipped(!isFlipped)}
            >
              {/* Front */}
              <div className={cn(
                "absolute inset-0 bg-white rounded-[2.5rem] p-8 shadow-xl border border-surface-container-high flex flex-col items-center justify-center text-center backface-hidden",
                isFlipped ? "opacity-0 invisible" : "opacity-100 visible"
              )}>
                <span className="text-xs font-bold text-primary uppercase tracking-[0.2em] mb-4">Question</span>
                <h2 className="text-2xl font-semibold text-on-surface leading-normal px-2">
                  {currentCard.question}
                </h2>
                <div className="mt-8 text-on-surface-variant flex flex-col items-center gap-2">
                  <div className="p-3 bg-surface-container rounded-full">
                    <Brain className="w-6 h-6 opacity-40 shrink-0" />
                  </div>
                  <span className="text-sm font-medium opacity-60">Tap to see answer</span>
                </div>
              </div>

              {/* Back */}
              <div className={cn(
                "absolute inset-0 bg-white rounded-[2.5rem] p-8 shadow-xl border border-primary/20 flex flex-col backface-hidden rotate-y-180",
                isFlipped ? "opacity-100 visible" : "opacity-0 invisible"
              )}>
                <span className="text-xs font-bold text-primary uppercase tracking-[0.2em] mb-4 text-center">Correct Answer</span>
                <div className="flex-grow flex items-center justify-center overflow-y-auto pt-4 pb-4">
                  <p className="text-xl text-on-surface leading-relaxed text-center">
                    {currentCard.answer}
                  </p>
                </div>

                {/* AI Explanation Toggle */}
                {currentCard.explanation && (
                  <button
                    onClick={(e) => { e.stopPropagation(); setShowExplanation(!showExplanation); }}
                    className="mt-6 flex items-center gap-2 text-primary font-semibold text-sm bg-primary/5 p-3 rounded-2xl self-center"
                  >
                    <Sparkles className="w-4 h-4" />
                    {showExplanation ? "Hide AI Explanation" : "Explain with AI"}
                  </button>
                )}
              </div>
            </motion.div>

            {/* AI Explanation Panel */}
            <AnimatePresence>
              {showExplanation && isFlipped && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 10 }}
                  className="absolute inset-x-0 -bottom-4 bg-primary text-white p-6 rounded-3xl shadow-2xl z-20 space-y-2 pointer-events-auto max-h-[50%] overflow-y-auto"
                >
                  <div className="flex items-center gap-2 mb-2">
                    <Sparkles className="w-4 h-4" />
                    <span className="text-xs font-bold uppercase tracking-widest">AI Context</span>
                  </div>
                  <div className="text-sm leading-relaxed opacity-90 italic">
                    <ReactMarkdown>{currentCard.explanation}</ReactMarkdown>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </main>

      {/* Action Footer */}
      <footer className="p-6 bg-white border-t border-surface-container-high relative z-30 min-h-32">
        <AnimatePresence mode="wait">
          {!isFlipped ? (
            <motion.div
              key="show-answer"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="w-full"
            >
               <button
                onClick={() => setIsFlipped(true)}
                className="w-full bg-primary text-white py-5 rounded-3xl font-bold shadow-lg shadow-primary/20 transition-all active:scale-95 cursor-pointer"
              >
                Show Answer
              </button>
            </motion.div>
          ) : (
            <motion.div
               key="ratings"
               initial={{ opacity: 0, y: 20 }}
               animate={{ opacity: 1, y: 0 }}
               className="grid grid-cols-4 gap-2"
            >
              {[
                { label: 'Forgot', color: 'bg-error', icon: AlertCircle, id: 'forgot' },
                { label: 'Hard', color: 'bg-tertiary', icon: History, id: 'hard' },
                { label: 'Medium', color: 'bg-secondary', icon: ChevronRight, id: 'medium' },
                { label: 'Easy', color: 'bg-primary', icon: CheckCircle2, id: 'easy' },
              ].map((btn) => (
                <button
                  key={btn.id}
                  onClick={() => handleRating(btn.id)}
                  className="flex flex-col items-center gap-2 p-2 rounded-2xl hover:bg-surface-container transition-colors group cursor-pointer"
                >
                  <div className={cn("p-4 rounded-xl text-white group-hover:scale-110 transition-transform", btn.color)}>
                    <btn.icon className="w-5 h-5" />
                  </div>
                  <span className="text-[10px] font-bold text-on-surface-variant uppercase tracking-tighter">{btn.label}</span>
                </button>
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </footer>

      <style>{`
        .perspective-1000 { perspective: 1000px; }
        .preserve-3d { transform-style: preserve-3d; }
        .backface-hidden { backface-visibility: hidden; }
        .rotate-y-180 { transform: rotateY(180deg); }
      `}</style>
    </div>
  );
}

