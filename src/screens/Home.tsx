import React from 'react';
import { motion } from 'motion/react';
import { Search, Bell, History, CheckCircle, TrendingUp, BookOpen, Brain, Play, BarChart3, Settings, LogOut, Sparkles } from 'lucide-react';
import { cn } from '../lib/utils';
import { auth, logout, db } from '../lib/firebase';
import { collection, query, where, limit, onSnapshot, orderBy } from 'firebase/firestore';

interface HomeProps {
  profile: any;
  onStartRevision: () => void;
  onNavigateNotes: () => void;
  onNavigateProgress: () => void;
}

export default function Home({ profile, onStartRevision, onNavigateNotes, onNavigateProgress }: HomeProps) {
  const [weakTopics, setWeakTopics] = React.useState<any[]>([]);
  const [dueCount, setDueCount] = React.useState(0);

  React.useEffect(() => {
    if (!auth.currentUser) return;

    // Fetch weak cards (difficulty 'forgot' or 'hard')
    const q = query(
      collection(db, 'users', auth.currentUser.uid, 'flashcards'),
      where('difficulty', 'in', ['forgot', 'hard']),
      limit(5)
    );
    const unsubscribeWeak = onSnapshot(q, (snap) => {
      setWeakTopics(snap.docs.map(d => d.data()));
    });

    // Fetch due count
    const qDue = query(
      collection(db, 'users', auth.currentUser.uid, 'flashcards'),
      where('nextRevision', '<=', new Date().toISOString())
    );
    const unsubscribeDue = onSnapshot(qDue, (snap) => {
      setDueCount(snap.size);
    });

    return () => {
      unsubscribeWeak();
      unsubscribeDue();
    };
  }, []);

  return (
    <div className="min-h-screen pb-32 md:pb-8 pt-6 md:pt-16 px-4 md:px-8 lg:px-12 max-w-7xl mx-auto w-full overflow-x-hidden">
      {/* Personalized Header */}
      <header className="flex flex-col md:flex-row md:items-end md:justify-between gap-6 mb-8 md:mb-12">
        <motion.div 
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          className="space-y-1 min-w-0"
        >
          <div className="flex items-center gap-2 mb-2 flex-wrap">
            <span className="px-2.5 py-0.5 bg-indigo/10 text-indigo text-[10px] font-bold uppercase tracking-widest rounded-full whitespace-nowrap">
              {profile.exam} Candidate
            </span>
            <div className="flex items-center gap-1 text-[10px] font-bold text-orange-500 uppercase tracking-widest whitespace-nowrap">
              <TrendingUp className="w-3 h-3" />
              <span>{profile.streak} Day's Streak</span>
            </div>
          </div>
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-slate-900 leading-[1.1] break-words">
            Welcome back, <br className="sm:hidden" />
            <span className="text-indigo italic font-serif lowercase">{profile.name.split(' ')[0]}</span>.
          </h1>
        </motion.div>

        <motion.div 
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="flex items-center gap-4 bg-white/50 p-1.5 md:p-2 pr-4 md:pr-6 rounded-full border border-black/5 shadow-soft w-fit"
        >
          <div className="w-10 h-10 md:w-12 md:h-12 rounded-full overflow-hidden shadow-premium shrink-0">
            <img
              src={auth.currentUser?.photoURL || `https://api.dicebear.com/7.x/notionists/svg?seed=${profile.name}`}
              alt="Profile"
              className="w-full h-full object-cover"
              referrerPolicy="no-referrer"
            />
          </div>
          <div className="flex flex-col">
            <span className="text-[10px] md:text-xs font-bold text-slate-900 uppercase tracking-wider">{profile.readiness}% Ready</span>
            <div className="w-16 md:w-24 h-1 bg-slate-200 rounded-full mt-1 overflow-hidden">
              <motion.div 
                initial={{ width: 0 }}
                animate={{ width: `${profile.readiness}%` }}
                className="h-full bg-indigo rounded-full shadow-[0_0_8px_rgba(79,70,229,0.5)]"
              />
            </div>
          </div>
        </motion.div>
      </header>

      {/* Dynamic Learning Workspace */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 md:gap-8 mb-12 min-w-0">
        {/* Primary Action Card */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="lg:col-span-8 group relative min-w-0"
        >
          <button
            onClick={onStartRevision}
            className="w-full h-full text-left bg-white p-6 md:p-10 rounded-[2rem] md:rounded-[3xl] shadow-premium border border-black/5 flex flex-col justify-between overflow-hidden relative"
          >
            <div className="absolute top-0 right-0 p-12 pointer-events-none group-hover:scale-110 transition-transform duration-700 ease-out hidden md:block">
              <Sparkles className="w-48 h-48 text-indigo/5" />
            </div>

            <div className="space-y-3 md:space-y-4 max-w-md relative z-10">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 bg-indigo/10 rounded-xl flex items-center justify-center">
                  <Play className="w-4 h-4 text-indigo fill-indigo" />
                </div>
                <span className="text-[10px] md:text-xs font-bold text-indigo uppercase tracking-widest">Recommended for now</span>
              </div>
              <h2 className="text-2xl md:text-3xl font-bold tracking-tight text-slate-900 leading-tight">Start your daily <span className="font-serif italic lowercase">Focus Session</span></h2>
              <p className="text-sm md:text-base text-slate-500 leading-relaxed">
                You have <span className="font-bold text-indigo">{dueCount} concepts</span> due for review. Let's maintain that {profile.streak}-day momentum.
              </p>
            </div>

            <div className="mt-8 md:mt-12 flex items-center gap-4 relative z-10">
              <div className="px-5 md:px-6 py-3 md:py-3.5 bg-indigo text-white rounded-xl md:rounded-2xl font-bold text-xs md:text-sm shadow-premium group-hover:bg-indigo/90 transition-colors">
                Begin Session
              </div>
              <div className="flex -space-x-2">
                {[1, 2, 3].map(i => (
                  <div key={i} className="w-6 h-6 md:w-8 md:h-8 rounded-full border-2 border-white bg-slate-100 overflow-hidden">
                    <img src={`https://picsum.photos/seed/${i + 10}/100`} alt="" referrerPolicy="no-referrer" />
                  </div>
                ))}
                <div className="w-6 h-6 md:w-8 md:h-8 rounded-full border-2 border-white bg-indigo text-[8px] md:text-[10px] flex items-center justify-center font-bold text-white">
                  +{dueCount > 3 ? dueCount - 3 : 0}
                </div>
              </div>
            </div>
          </button>
        </motion.div>

        {/* Quick Stats Sidebar */}
        <div className="lg:col-span-4 space-y-6">
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="bg-lavender/5 p-6 md:p-8 rounded-[2rem] md:rounded-[3xl] border border-lavender/10"
          >
            <div className="flex items-center gap-3 mb-4">
              <Brain className="w-5 h-5 text-lavender" />
              <h3 className="font-bold text-slate-900">AI Wisdom</h3>
            </div>
            <p className="text-sm text-slate-600 leading-[1.6]">
              Study sessions between <span className="font-bold text-indigo italic">7PM - 9PM</span> show your highest retention. Try finishing 10 cards now.
            </p>
            <button 
              onClick={onNavigateProgress}
              className="mt-6 flex items-center gap-2 text-indigo text-xs font-bold group"
            >
              Analyze Productivity <TrendingUp className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
            </button>
          </motion.div>

          {/* Recently Learned */}
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className="bg-white p-6 md:p-8 rounded-[2rem] md:rounded-[3xl] border border-black/5 shadow-soft"
          >
            <div className="flex items-center justify-between mb-6">
              <h3 className="font-bold text-slate-900">Recently Learned</h3>
              <button 
                onClick={onNavigateNotes}
                className="text-[10px] font-bold text-indigo uppercase tracking-widest hover:underline"
              >
                View Hub
              </button>
            </div>
            <div className="space-y-4">
              {profile.syllabusCompletion > 0 ? (
                <div className="flex items-center gap-3 p-3 bg-slate-50 rounded-2xl group hover:bg-slate-100 transition-colors cursor-pointer" onClick={onNavigateNotes}>
                  <div className="w-10 h-10 bg-indigo/10 rounded-xl flex items-center justify-center group-hover:scale-110 transition-transform">
                    <BookOpen className="w-5 h-5 text-indigo" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900 truncate">Quantum Phys...</p>
                    <p className="text-[10px] text-slate-400">85% Complete</p>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-slate-400 italic">No notes uploaded yet.</p>
              )}
            </div>
          </motion.div>
        </div>
      </section>

      {/* Focus Areas - Horizontal Scroll */}
      <section className="space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="text-xl md:text-2xl font-bold tracking-tight text-slate-900">
            Current <span className="font-serif italic lowercase font-normal">blindspots</span>
          </h2>
        </div>

        {weakTopics.length === 0 ? (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="bg-white/40 border-2 border-dashed border-black/5 p-12 md:p-16 rounded-[2rem] md:rounded-[3xl] text-center"
          >
             <Sparkles className="w-10 h-10 text-slate-200 mx-auto mb-4" />
             <p className="text-slate-400 text-sm font-medium italic">Your revision path is currently clean. Keep it up!</p>
          </motion.div>
        ) : (
          <div className="flex gap-4 md:gap-6 overflow-x-auto no-scrollbar -mx-4 md:-mx-6 px-4 md:px-6 py-4 min-w-0">
            {weakTopics.map((item, i) => (
              <motion.button 
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.1 }}
                key={i} 
                onClick={onNavigateNotes}
                className="min-w-[280px] md:min-w-[340px] bg-white p-6 md:p-8 rounded-[2rem] md:rounded-[2.5rem] shadow-premium border border-black/5 text-left group hover:scale-[1.02] transition-transform"
              >
                <div className="flex flex-col h-full justify-between gap-6 md:gap-8">
                  <div className="space-y-3 md:space-y-4">
                    <span className={cn(
                      "text-[9px] md:text-[10px] font-bold uppercase tracking-widest px-3 py-1 rounded-full",
                      item.difficulty === 'forgot' ? "bg-red-50 text-red-500" : "bg-orange-50 text-orange-500"
                    )}>
                      {item.difficulty === 'forgot' ? 'Critical Review' : 'Waning Memory'}
                    </span>
                    <h3 className="text-lg md:text-xl font-bold text-slate-900 leading-snug line-clamp-2">
                       {item.question}
                    </h3>
                  </div>
                  <div className="flex items-center justify-between text-[10px] md:text-[11px] font-bold text-slate-400 uppercase tracking-widest border-t border-black/5 pt-4">
                     <span className="flex items-center gap-1 md:gap-2"><History className="w-3.5 h-3.5" /> Overdue</span>
                     <span className="text-indigo">Strengthen Now</span>
                  </div>
                </div>
              </motion.button>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

