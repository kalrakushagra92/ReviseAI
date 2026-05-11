import React from 'react';
import { motion } from 'motion/react';
import { Search, Bell, History, CheckCircle, TrendingUp, BookOpen, Brain, Play, BarChart3, Settings, LogOut } from 'lucide-react';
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
    <div className="min-h-screen bg-background pb-32">
      {/* Header */}
      <header className="p-6 pb-0 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-full bg-surface-container-highest overflow-hidden border-2 border-white shadow-sm">
            <img
              src={auth.currentUser?.photoURL || "https://images.unsplash.com/photo-1599566150163-29194dcaad36?q=80&w=2574&auto=format&fit=crop"}
              alt="Profile"
              className="w-full h-full object-cover"
            />
          </div>
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-primary">Hi, {profile.name.split(' ')[0]}</h1>
            <p className="text-sm text-on-surface-variant">{profile.exam} Candidate</p>
          </div>
        </div>
        <div className="flex gap-2">
          <button onClick={logout} className="p-2 text-on-surface-variant hover:bg-error/10 hover:text-error rounded-full transition-colors">
            <LogOut className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Main Stats */}
      <section className="p-6 grid grid-cols-2 gap-4">
        <div className="bg-white p-5 rounded-3xl border border-surface-container-high shadow-sm space-y-1">
          <div className="flex items-center gap-2 text-on-surface-variant">
            <TrendingUp className="w-4 h-4 text-primary" />
            <span className="text-[10px] font-bold uppercase tracking-wider">Streak</span>
          </div>
          <div className="text-2xl font-bold text-primary">{profile.streak || 0} Days</div>
        </div>
        <div className="bg-white p-5 rounded-3xl border border-surface-container-high shadow-sm space-y-1">
          <div className="flex items-center gap-2 text-on-surface-variant">
            <Brain className="w-4 h-4 text-primary" />
            <span className="text-[10px] font-bold uppercase tracking-wider">Readiness</span>
          </div>
          <div className="text-2xl font-bold text-primary">{profile.readiness || 0}%</div>
        </div>
      </section>

      {/* Primary CTA */}
      <section className="px-6">
        <button
          onClick={onStartRevision}
          className="w-full bg-primary text-white p-8 rounded-[2.5rem] shadow-xl shadow-primary/20 flex flex-col items-center gap-3 active:scale-95 transition-all relative overflow-hidden group"
        >
          <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:scale-110 transition-transform">
            <Play className="w-24 h-24 stroke-[4]" />
          </div>
          <div className="z-10 flex flex-col items-center">
            <span className="text-white/80 font-medium">Daily Revision Queue</span>
            <span className="text-3xl font-bold">Start Revision</span>
            <span className="text-white/60 text-sm mt-1">{dueCount} cards due today</span>
          </div>
        </button>
      </section>

      {/* Weak Topics */}
      <section className="p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-primary">Focus Areas</h2>
          {weakTopics.length > 0 && <button onClick={onNavigateNotes} className="text-sm text-primary font-bold">View all</button>}
        </div>
        
        {weakTopics.length === 0 ? (
          <div className="bg-white/50 border border-dashed border-surface-container-highest p-8 rounded-3xl text-center">
            <p className="text-on-surface-variant text-sm font-medium">No weak topics detected yet. Keep studying!</p>
          </div>
        ) : (
          <div className="flex gap-4 overflow-x-auto no-scrollbar -mx-6 px-6">
            {weakTopics.map((item, i) => (
              <button 
                key={i} 
                onClick={onNavigateNotes}
                className="min-w-[240px] bg-white p-5 rounded-3xl border border-surface-container-high shadow-sm space-y-4 text-left active:scale-95 transition-all"
              >
                <div>
                  <span className={cn(
                    "text-[10px] font-bold uppercase tracking-widest px-2 py-1 rounded-md",
                    item.difficulty === 'forgot' ? "bg-error/10 text-error" : "bg-tertiary-fixed text-on-tertiary-fixed"
                  )}>
                    {item.difficulty === 'forgot' ? 'Critical' : 'Needs Review'}
                  </span>
                  <h3 className="font-bold text-on-surface mt-2 line-clamp-1">{item.question}</h3>
                </div>
                <div className="flex items-center gap-2 text-xs text-on-surface-variant font-bold">
                  <History className="w-3.5 h-3.5" />
                  Due since {new Date(item.nextRevision).toLocaleDateString()}
                </div>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Insights */}
      <section className="p-6 space-y-4">
        <h2 className="text-lg font-bold text-primary">Smart Insights</h2>
        <button 
          onClick={onNavigateProgress}
          className="w-full text-left bg-primary/5 p-6 rounded-3xl space-y-4 border border-primary/10 hover:bg-primary/10 transition-colors"
        >
          <div className="flex items-center gap-4">
            <div className="p-3 bg-primary text-white rounded-2xl">
              <BarChart3 className="w-6 h-6" />
            </div>
            <div>
              <p className="text-sm text-on-surface-variant leading-relaxed font-medium">
                Our AI suggests focusing on <span className="text-primary font-bold">Active Recall</span> for better long-term retention.
              </p>
            </div>
          </div>
        </button>
      </section>
    </div>
  );
}

