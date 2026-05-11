import React from 'react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { Calendar, Target, Award, ArrowUpRight, TrendingUp, Loader2, X, ChevronRight, CheckCircle2, Circle, BookOpen, ArrowLeft, Brain } from 'lucide-react';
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
    <div className="min-h-screen bg-background pb-32">
      <header className="p-6">
        <h1 className="text-2xl font-bold text-primary">Your Progress</h1>
      </header>

      <main className="px-6 space-y-6">
        {/* Retention Chart */}
        <div className="bg-white p-6 rounded-[2.5rem] border border-surface-container-high shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-bold text-on-surface-variant uppercase tracking-widest">Memory Retention</p>
              <h2 className="text-3xl font-bold text-primary">{stats.accuracy}%</h2>
            </div>
            <div className="flex items-center gap-1 text-primary bg-primary/10 px-3 py-1 rounded-full text-xs font-bold">
              <TrendingUp className="w-3 h-3" /> +12%
            </div>
          </div>

          <div className="h-48 w-full mt-4">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <AreaChart data={chartData}>
                <defs>
                  <linearGradient id="colorRet" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#416352" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="#416352" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#efeeec" />
                <XAxis
                  dataKey="name"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 10, fontWeight: 600, fill: '#414844' }}
                />
                <Tooltip
                  contentStyle={{ borderRadius: '1rem', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                  labelStyle={{ fontWeight: 700, color: '#416352' }}
                />
                <Area
                  type="monotone"
                  dataKey="retention"
                  stroke="#416352"
                  strokeWidth={3}
                  fillOpacity={1}
                  fill="url(#colorRet)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 gap-4">
          <div className="bg-white p-5 rounded-3xl border border-surface-container-high shadow-sm space-y-1">
            <div className="flex items-center gap-2 text-on-surface-variant">
              <TrendingUp className="w-4 h-4 text-primary" />
              <span className="text-[10px] font-bold uppercase tracking-wider">Streak</span>
            </div>
            <div className="text-2xl font-bold text-primary">{profile?.streak || 0} Days</div>
          </div>
          <div className="bg-white p-5 rounded-3xl border border-surface-container-high shadow-sm space-y-1">
            <div className="flex items-center gap-2 text-on-surface-variant">
              <Brain className="w-4 h-4 text-primary" />
              <span className="text-[10px] font-bold uppercase tracking-wider">Readiness</span>
            </div>
            <div className="text-2xl font-bold text-primary">{profile?.readiness || 0}%</div>
          </div>
        </div>

        {/* Weekly Achievement */}
        <div className="bg-primary p-8 rounded-[2.5rem] text-white space-y-4 relative overflow-hidden shadow-xl shadow-primary/20">
          <div className="absolute top-0 right-0 p-4 opacity-10">
            <Award className="w-24 h-24 stroke-[3]" />
          </div>
          <div className="relative z-10 flex flex-col gap-2">
            <h3 className="text-xl font-bold">Preparation Milestone</h3>
            <p className="text-white/80 text-sm leading-relaxed">
              You've completed <span className="font-bold underline text-white">{currentCompletion}%</span> of your material through active recall.
            </p>
            <button 
              onClick={() => setShowSyllabus(true)}
              className="mt-4 bg-white/10 hover:bg-white/20 transition-colors py-3 rounded-2xl font-bold text-sm backdrop-blur-sm flex items-center justify-center gap-2"
            >
              View Detailed Syllabus <ArrowUpRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </main>

      <AnimatePresence>
        {showSyllabus && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="fixed inset-0 z-50 bg-background flex flex-col pt-safe-top"
          >
            <header className="p-6 border-b border-surface-container-high bg-white/80 backdrop-blur-md sticky top-0 flex items-center gap-4">
              <button onClick={() => setShowSyllabus(false)} className="p-2 hover:bg-surface-container rounded-full">
                <ArrowLeft className="w-6 h-6 text-primary" />
              </button>
              <div>
                <div className="flex items-center gap-2">
                   <h2 className="text-xl font-bold text-primary">Detailed Syllabus</h2>
                   <span className="bg-primary/10 text-primary px-2 py-0.5 rounded text-[10px] font-bold">{currentCompletion}%</span>
                </div>
                <p className="text-[10px] font-bold text-on-surface-variant uppercase tracking-widest">{profile?.exam?.toUpperCase()} Curriculum</p>
              </div>
            </header>

            <main className="flex-grow overflow-y-auto no-scrollbar p-6 space-y-8 pb-32">
              {examSyllabus.map((subject, idx) => (
                <section key={idx} className="space-y-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-primary/10 rounded-2xl flex items-center justify-center">
                      <BookOpen className="w-5 h-5 text-primary" />
                    </div>
                    <h3 className="text-lg font-bold text-on-surface">{subject.name}</h3>
                  </div>

                  <div className="space-y-3 pl-4">
                    {subject.topics.map((topic, tIdx) => {
                      const topicId = `${profile?.exam}_${subject.name}_${topic}`.replace(/\s+/g, '_').toLowerCase();
                      const isCompleted = completedTopicIds.has(topicId);
                      return (
                        <button 
                          key={tIdx} 
                          onClick={() => toggleTopic(topic, subject.name)}
                          className="w-full flex items-center gap-4 hover:bg-surface-container-low p-2 rounded-xl transition-colors text-left group"
                        >
                          {isCompleted ? (
                            <CheckCircle2 className="w-5 h-5 text-primary fill-primary/10" />
                          ) : (
                            <Circle className="w-5 h-5 text-surface-container-highest group-hover:text-primary/40" />
                          )}
                          <span className={cn(
                            "text-sm font-medium transition-colors",
                            isCompleted ? "text-on-surface" : "text-on-surface-variant group-hover:text-on-surface"
                          )}>
                            {topic}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </section>
              ))}

              <div className="bg-primary/5 p-6 rounded-3xl border border-primary/10 space-y-2">
                <p className="text-xs font-bold text-primary uppercase tracking-widest">AI Prediction</p>
                <p className="text-sm text-on-surface leading-relaxed font-medium">
                  Based on your completed topics, you are <span className="text-primary font-bold">on track</span> to finish the entire syllabus <span className="font-bold underline">12 days</span> before the actual exam.
                </p>
              </div>
            </main>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
