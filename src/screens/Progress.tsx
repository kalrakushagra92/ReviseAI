import React from 'react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { Calendar, Target, Award, ArrowUpRight, TrendingUp, Loader2, X, ChevronRight, CheckCircle2, Circle, BookOpen, ArrowLeft, Brain, Sparkles } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { db, auth } from '../lib/firebase';
import { collection, query, getDocs, doc, setDoc, deleteDoc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { cn } from '../lib/utils';

const SYLLABI: Record<string, { name: string, topics: string[] }[]> = {
  jee: [
    { name: 'Physics', topics: ['Mechanics', 'Thermodynamics', 'Electromagnetism', 'Modern Physics', 'Optics'] },
    { name: 'Chemistry', topics: ['S-Block Elements', 'Chemical Bonding', 'Equilibrium', 'Organic Chemistry', 'Coordination Compounds'] },
    { name: 'Mathematics', topics: ['Calculus', 'Complex Numbers', 'Trigonometry', 'Coordinate Geometry', 'Probability'] },
  ],
  neet: [
    { name: 'Biology', topics: ['Plant Physiology', 'Human Physiology', 'Genetics', 'Cell Biology', 'Ecology'] },
    { name: 'Chemistry', topics: ['Organic Chemistry', 'Inorganic Chemistry', 'Physical Chemistry'] },
    { name: 'Physics', topics: ['Mechanics', 'Optics', 'Nuclear Physics'] },
  ],
  upsc: [
    { name: 'History', topics: ['Ancient India', 'Medieval India', 'Modern India', 'World History'] },
    { name: 'Geography', topics: ['Physical Geography', 'Indian Geography', 'World Geography'] },
    { name: 'Polity', topics: ['Indian Constitution', 'Governance', 'International Relations'] },
    { name: 'Economy', topics: ['Macroeconomics', 'Microeconomics', 'Indian Economy'] },
  ],
  cat: [
    { name: 'Quantitative Ability', topics: ['Arithmetic', 'Algebra', 'Geometry', 'Number Systems', 'Modern Math'] },
    { name: 'VARC', topics: ['Reading Comprehension', 'Verbal Logic', 'Parajumbles', 'Vocabulary'] },
    { name: 'DILR', topics: ['Data Interpretation', 'Logical Reasoning', 'Puzzles'] },
  ],
  gate: [
    { name: 'Engineering Math', topics: ['Linear Algebra', 'Calculus', 'Probability', 'Differential Equations'] },
    { name: 'Core Subjects', topics: ['Theory of Computation', 'OS', 'DBMS', 'Computer Networks', 'Architecture'] },
    { name: 'General Aptitude', topics: ['Verbal Ability', 'Numerical Ability'] },
  ]
};

interface ProgressProps {
  profile: any;
}

export default function Progress({ profile }: ProgressProps) {
  const [stats, setStats] = React.useState({
    total: 0,
    readiness: 0,
    accuracy: 0,
    streak: profile?.streak || 0,
  });
  const [loading, setLoading] = React.useState(true);
  const [showSyllabus, setShowSyllabus] = React.useState(false);
  const [completedTopicIds, setCompletedTopicIds] = React.useState<Set<string>>(new Set());

  const examSyllabus = SYLLABI[profile?.exam] || SYLLABI['jee'];
  const totalTopicsCount = React.useMemo(() => 
    examSyllabus.reduce((acc, curr) => acc + curr.topics.length, 0),
  [examSyllabus]);

  React.useEffect(() => {
    async function fetchData() {
      if (!auth.currentUser) return;
      try {
        // Fetch Flashcards Stats
        const qCards = query(collection(db, 'users', auth.currentUser.uid, 'flashcards'));
        const snapCards = await getDocs(qCards);
        const cards = snapCards.docs.map(d => d.data());
        
        if (cards.length > 0) {
          const wellKnown = cards.filter(c => c.difficulty === 'easy' || c.difficulty === 'medium').length;
          const accuracy = Math.round((wellKnown / cards.length) * 100);
          
          setStats(prev => ({ ...prev, total: cards.length, accuracy }));
        }

        // Fetch Completed Topics
        const qTopics = query(collection(db, 'users', auth.currentUser.uid, 'completedTopics'));
        const snapTopics = await getDocs(qTopics);
        setCompletedTopicIds(new Set(snapTopics.docs.map(d => d.id)));

      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, [profile?.exam]);

  const toggleTopic = async (topicName: string, subjectName: string) => {
    if (!auth.currentUser) return;
    
    // We use a safe ID for the document
    const topicId = `${profile?.exam}_${subjectName}_${topicName}`.replace(/\s+/g, '_').toLowerCase();
    const newCompleted = new Set(completedTopicIds);
    const userRef = doc(db, 'users', auth.currentUser.uid);
    const topicDocRef = doc(db, 'users', auth.currentUser.uid, 'completedTopics', topicId);

    if (newCompleted.has(topicId)) {
      newCompleted.delete(topicId);
      await deleteDoc(topicDocRef);
    } else {
      newCompleted.add(topicId);
      await setDoc(topicDocRef, { topicId, completedAt: new Date().toISOString() });
    }

    setCompletedTopicIds(newCompleted);

    // Update syllabusCompletion percentage in profile
    const completionPercentage = Math.round((newCompleted.size / totalTopicsCount) * 100);
    await updateDoc(userRef, { syllabusCompletion: completionPercentage });
  };

  const currentCompletion = Math.round((completedTopicIds.size / totalTopicsCount) * 100);

  const chartData = [
    { name: 'Mon', retention: 65 },
    { name: 'Tue', retention: 68 },
    { name: 'Wed', retention: 75 },
    { name: 'Thu', retention: 72 },
    { name: 'Fri', retention: 80 },
    { name: 'Sat', retention: 84 },
    { name: 'Sun', retention: stats.accuracy || 88 },
  ];

  if (loading) {
    return (
      <div className="h-screen flex items-center justify-center bg-background">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background pb-32 md:pb-8 pt-4 md:pt-16 px-4 md:px-8 lg:px-12 max-w-7xl mx-auto overflow-x-hidden">
      {/* Performance Header */}
      <header className="flex flex-col md:flex-row md:items-end md:justify-between gap-6 mb-8 md:mb-12">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2 mb-2">
            <span className="px-2.5 py-0.5 bg-indigo/10 text-indigo text-[10px] font-bold uppercase tracking-widest rounded-full whitespace-nowrap">
              Insight Dashboard
            </span>
          </div>
          <h1 className="text-3xl md:text-5xl font-bold tracking-tight text-slate-900 leading-[1.1] break-words">
            Your <br className="sm:hidden" />
            <span className="text-indigo italic font-serif lowercase">understanding</span> graph.
          </h1>
        </div>

        <div className="flex items-center gap-3 bg-white p-2 md:p-3 pr-4 md:pr-6 rounded-xl md:rounded-2xl shadow-soft border border-black/5 w-fit shrink-0">
           <div className="w-8 h-8 md:w-10 md:h-10 bg-indigo rounded-lg md:rounded-xl flex items-center justify-center text-white font-serif italic text-lg md:text-xl shrink-0">R</div>
           <div>
             <p className="text-[9px] md:text-[10px] font-bold text-slate-400 uppercase tracking-widest leading-none">Readiness</p>
             <p className="text-lg md:text-xl font-bold text-slate-900">{stats.accuracy}%</p>
           </div>
        </div>
      </header>

      <main className="space-y-6 md:space-y-8 min-w-0">
        {/* Main Analytics Card */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white p-6 md:p-10 rounded-[2rem] md:rounded-[3xl] shadow-premium border border-black/5 overflow-hidden"
        >
          <div className="flex items-center justify-between mb-8 flex-wrap gap-4">
            <div className="space-y-1">
              <h3 className="text-lg font-bold text-slate-900">Knowledge Retention</h3>
              <p className="text-xs text-slate-400 font-medium">Daily average recall accuracy over time.</p>
            </div>
            <div className="flex items-center gap-1.5 px-3 py-1.5 bg-green-50 text-green-600 rounded-full text-xs font-bold">
              <TrendingUp className="w-3.5 h-3.5" /> +12% Efficiency
            </div>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={250}>
              <AreaChart data={chartData}>
                <defs>
                  <linearGradient id="colorIndigo" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.1}/>
                    <stop offset="95%" stopColor="#4f46e5" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis
                  dataKey="name"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 10, fontWeight: 700, fill: '#94a3b8' }}
                  dy={10}
                />
                <Tooltip
                  cursor={{ stroke: '#4f46e5', strokeWidth: 1 }}
                  contentStyle={{ 
                    borderRadius: '1.5rem', 
                    border: 'none', 
                    boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.1)',
                    padding: '12px 16px' 
                  }}
                  itemStyle={{ fontWeight: 700, fontSize: '12px', color: '#4f46e5' }}
                />
                <Area
                  type="monotone"
                  dataKey="retention"
                  stroke="#4f46e5"
                  strokeWidth={4}
                  fillOpacity={1}
                  fill="url(#colorIndigo)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </motion.div>

        {/* Stats Grid */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6 min-w-0">
           <StatusCard icon={Target} label="Topics" value={`${currentCompletion}%`} subValue={`${completedTopicIds.size}/${totalTopicsCount}`} />
           <StatusCard icon={Calendar} label="Streak" value={`${profile.streak}d`} subValue="Top 5%" />
           <StatusCard icon={Brain} label="Concepts" value={stats.total.toString()} subValue="AI Synthesized" />
           <StatusCard icon={Award} label="Level" value="Expert" subValue="Physics & Math" />
        </section>

        {/* Syllabus Progress */}
        <section className="bg-white p-6 md:p-10 rounded-[2rem] md:rounded-[3xl] shadow-premium border border-black/5 overflow-hidden">
           <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-10">
              <div className="space-y-1">
                 <h3 className="text-xl md:text-2xl font-bold text-slate-900 leading-tight">Current <span className="font-serif italic lowercase font-normal">roadmap</span></h3>
                 <p className="text-xs md:text-sm text-slate-400 font-medium">Tracking your {profile.exam} curriculum progress.</p>
              </div>
              <div className="px-4 py-2 bg-slate-50 text-slate-900 text-xs font-bold rounded-xl md:rounded-2xl border border-black/5 w-fit">
                 {currentCompletion}% Complete
              </div>
           </div>

           <div className="space-y-12">
             {examSyllabus.map((subject, idx) => (
                <div key={idx} className="space-y-6">
                   <div className="flex items-center gap-3 group cursor-default">
                      <div className="w-10 h-10 bg-indigo/5 text-indigo rounded-xl flex items-center justify-center group-hover:scale-110 transition-transform">
                        <BookOpen className="w-5 h-5" />
                      </div>
                      <h4 className="font-bold text-slate-900">{subject.name}</h4>
                   </div>

                   <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {subject.topics.map((topic, tIdx) => {
                         const topicId = `${profile?.exam}_${subject.name}_${topic}`.replace(/\s+/g, '_').toLowerCase();
                         const isCompleted = completedTopicIds.has(topicId);
                         return (
                            <button 
                              key={tIdx} 
                              onClick={() => toggleTopic(topic, subject.name)}
                              className={cn(
                                "p-5 rounded-2xl border transition-all text-left group flex items-start gap-4",
                                isCompleted 
                                  ? "bg-indigo/5 border-indigo/10" 
                                  : "bg-white border-black/5 hover:border-indigo/20"
                              )}
                            >
                               <div className={cn(
                                 "mt-0.5 w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 transition-all",
                                 isCompleted ? "bg-indigo border-indigo" : "border-slate-200 group-hover:border-indigo/40"
                               )}>
                                  {isCompleted && <CheckCircle2 className="w-3.5 h-3.5 text-white" />}
                               </div>
                               <span className={cn(
                                 "text-sm font-bold transition-colors leading-tight",
                                 isCompleted ? "text-indigo" : "text-slate-500 group-hover:text-slate-900"
                               )}>
                                 {topic}
                               </span>
                            </button>
                         );
                      })}
                   </div>
                </div>
             ))}
           </div>
        </section>

        {/* AI Insight Footer */}
        <div className="bg-indigo p-12 rounded-[3.5rem] text-white relative overflow-hidden group shadow-premium">
           <div className="absolute top-0 right-0 p-12 pointer-events-none opacity-10 group-hover:scale-110 transition-transform duration-1000">
              <Sparkles className="w-64 h-64" />
           </div>
           <div className="max-w-2xl relative z-10 space-y-6">
              <div className="w-12 h-12 bg-white/10 backdrop-blur-md rounded-2xl flex items-center justify-center">
                 <Brain className="w-6 h-6" />
              </div>
              <h3 className="text-3xl font-bold tracking-tight">Your AI Prediction</h3>
              <p className="text-white/80 text-lg leading-relaxed font-medium">
                "At your current pace of <span className="text-white underline">12 concepts/day</span>, you're projected to achieve <span className="italic font-serif">96% mastery</span> two weeks before your deadline."
              </p>
           </div>
        </div>
      </main>
    </div>
  );
}

function StatusCard({ icon: Icon, label, value, subValue }: { icon: any, label: string, value: string, subValue: string }) {
   return (
      <motion.div 
        whileHover={{ y: -4 }}
        className="bg-white p-4 md:p-8 rounded-2xl md:rounded-[2.5rem] border border-black/5 shadow-soft space-y-3 md:space-y-4"
      >
         <div className="w-10 h-10 md:w-12 md:h-12 bg-slate-50 text-slate-400 rounded-xl md:rounded-2xl flex items-center justify-center shrink-0">
            <Icon className="w-5 h-5 md:w-6 md:h-6" />
         </div>
         <div className="min-w-0">
            <p className="text-[9px] md:text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-0.5 md:mb-1 truncate">{label}</p>
            <p className="text-xl md:text-3xl font-black text-slate-900 tracking-tight truncate">{value}</p>
            <p className="text-[10px] md:text-[11px] font-bold text-indigo italic mt-0.5 md:mt-1 truncate">{subValue}</p>
         </div>
      </motion.div>
   );
}
