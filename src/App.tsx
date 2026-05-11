import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Home as HomeIcon, BookOpen, BarChart3, Sparkles, LogIn } from 'lucide-react';
import { cn } from './lib/utils';
import Onboarding from './screens/Onboarding';
import Home from './screens/Home';
import Notes from './screens/Notes';
import Progress from './screens/Progress';
import AITutor from './screens/AITutor';
import RevisionSession from './screens/RevisionSession';
import { auth, db, loginWithGoogle, OperationType, handleFirestoreError } from './lib/firebase';
import { onAuthStateChanged, User } from 'firebase/auth';
import { doc, getDoc, setDoc, getDocs, collection } from 'firebase/firestore';

type Screen = 'onboarding' | 'home' | 'notes' | 'progress' | 'tutor';

export default function App() {
  const [user, setUser] = React.useState<User | null>(null);
  const [profile, setProfile] = React.useState<any>(null);
  const [loading, setLoading] = React.useState(true);
  const [currentScreen, setCurrentScreen] = React.useState<Screen>('home');
  const [isRevisionStarted, setIsRevisionStarted] = React.useState(false);
  const [revisionFilterId, setRevisionFilterId] = React.useState<string | null>(null);

  React.useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      if (u) {
        const userDoc = doc(db, 'users', u.uid);
        try {
          const snap = await getDoc(userDoc);
          if (snap.exists()) {
            const profileData = snap.data();
            setProfile(profileData);
            updateProfileStats(profileData); 
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.GET, `users/${u.uid}`);
        }
      } else {
        setProfile(null);
      }
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  const handleOnboardingComplete = async (onboardingData: any) => {
    if (!user) return;
    const newProfile = {
      userId: user.uid,
      name: user.displayName || 'Student',
      exam: onboardingData.exam,
      pains: onboardingData.pains,
      streak: 1,
      readiness: 0,
      syllabusCompletion: 0,
      createdAt: new Date().toISOString(),
      lastStudyDate: new Date().toISOString(),
    };
    try {
      await setDoc(doc(db, 'users', user.uid), newProfile);
      setProfile(newProfile);
      setCurrentScreen('home');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}`);
    }
  };

  const startRevision = (noteId?: string) => {
    setRevisionFilterId(noteId || null);
    setIsRevisionStarted(true);
  };

  const updateProfileStats = async (currentProfile?: any) => {
    const activeProfile = currentProfile || profile;
    if (!user || !activeProfile) return;
    try {
      const userDocRef = doc(db, 'users', user.uid);
      const flashcardsSnap = await getDocs(collection(db, 'users', user.uid, 'flashcards'));
      const cards = flashcardsSnap.docs.map(d => d.data());
      
      let newReadiness = 0;
      if (cards.length > 0) {
        // Weighted readiness: (repetition 1 = 10%, 2 = 50%, 3+ = 100%)
        const totalWeight = cards.reduce((acc, c) => {
          if (c.repetition >= 3) return acc + 1;
          if (c.repetition === 2) return acc + 0.5;
          if (c.repetition === 1) return acc + 0.1;
          return acc;
        }, 0);
        newReadiness = Math.round((totalWeight / cards.length) * 100);
      }

      const now = new Date();
      const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();
      const lastDate = activeProfile.lastStudyDate ? new Date(activeProfile.lastStudyDate) : null;
      const lastStudyStr = lastDate ? new Date(lastDate.getFullYear(), lastDate.getMonth(), lastDate.getDate()).toISOString() : null;

      let newStreak = activeProfile.streak || 0;
      
      if (!lastStudyStr) {
        // First time studying ever
        newStreak = 1;
      } else if (lastStudyStr !== today) {
        const yesterday = new Date(now);
        yesterday.setDate(yesterday.getDate() - 1);
        const yesterdayStr = new Date(yesterday.getFullYear(), yesterday.getMonth(), yesterday.getDate()).toISOString();
        
        if (lastStudyStr === yesterdayStr) {
          // Consecutive day
          newStreak += 1;
        } else {
          // Streak broken
          newStreak = 1;
        }
      } else if (newStreak === 0) {
        // Active today but streak was 0 for some reason, fix it
        newStreak = 1;
      }

      const updates = {
        readiness: newReadiness,
        streak: newStreak,
        lastStudyDate: today
      };

      await setDoc(userDocRef, updates, { merge: true });
      setProfile({ ...activeProfile, ...updates });
    } catch (err) {
      console.error("Failed to update profile stats:", err);
    }
  };

  const NavItem = ({ screen, icon: Icon, label }: { screen: Screen, icon: any, label: string }) => {
    const isActive = currentScreen === screen;
    return (
      <button
        onClick={() => setCurrentScreen(screen)}
        className={cn(
          "flex flex-col items-center gap-1.5 p-2 rounded-2xl transition-all duration-300 relative group",
          isActive ? "text-primary scale-110" : "text-on-surface-variant hover:text-primary/70"
        )}
      >
        <div className={cn(
          "p-2 rounded-xl transition-all duration-300",
          isActive ? "bg-primary/10" : "bg-transparent"
        )}>
          <Icon className={cn("w-6 h-6", isActive ? "stroke-[3px]" : "stroke-[2px]")} />
        </div>
        <span className={cn(
          "text-[10px] font-bold uppercase tracking-widest transition-all duration-300",
          isActive ? "opacity-100 translate-y-0" : "opacity-0 translate-y-1"
        )}>
          {label}
        </span>
        {isActive && (
          <motion.div
            layoutId="navTab"
            className="absolute -top-1 w-1 h-1 bg-primary rounded-full"
          />
        )}
      </button>
    );
  };

  if (loading) {
    return (
      <div className="h-screen flex items-center justify-center bg-background">
        <motion.div
          animate={{ scale: [1, 1.1, 1], opacity: [0.5, 1, 0.5] }}
          transition={{ repeat: Infinity, duration: 2 }}
          className="w-16 h-16 bg-primary/20 rounded-full flex items-center justify-center"
        >
          <Sparkles className="w-8 h-8 text-primary" />
        </motion.div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="h-screen flex flex-col items-center justify-center bg-background p-6 space-y-8">
        <div className="w-24 h-24 bg-primary/10 rounded-[2.5rem] flex items-center justify-center">
          <Sparkles className="w-12 h-12 text-primary" />
        </div>
        <div className="text-center space-y-2">
          <h1 className="text-3xl font-bold tracking-tight text-primary">ReviseAI</h1>
          <p className="text-on-surface-variant max-w-xs">Your calm, focused revision companion for exams.</p>
        </div>
        <button
          onClick={loginWithGoogle}
          className="w-full max-w-xs bg-primary text-white py-4 rounded-full font-bold flex items-center justify-center gap-3 shadow-lg shadow-primary/20"
        >
          <LogIn className="w-5 h-5" /> Sign in with Google
        </button>
      </div>
    );
  }

  if (!profile) {
    return <Onboarding onComplete={handleOnboardingComplete} />;
  }

  return (
    <NavigationContext.Provider value={{ currentScreen, setCurrentScreen }}>
      <div className="min-h-screen bg-cream selection:bg-indigo-100 flex flex-col md:flex-row font-sans">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex flex-col w-64 glass border-r border-black/5 p-6 sticky top-0 h-screen z-50">
        <div className="flex items-center gap-3 mb-10 px-2">
          <div className="w-10 h-10 bg-indigo rounded-2xl flex items-center justify-center shadow-premium">
            <Sparkles className="w-5 h-5 text-white" />
          </div>
          <span className="font-bold text-xl tracking-tight text-indigo">ReviseAI</span>
        </div>

        <div className="flex-grow space-y-2">
          <DesktopNavItem screen="home" icon={HomeIcon} label="Dashboard" />
          <DesktopNavItem screen="notes" icon={BookOpen} label="Learning Hub" />
          <DesktopNavItem screen="progress" icon={BarChart3} label="Insights" />
          <DesktopNavItem screen="tutor" icon={Sparkles} label="AI Mentor" />
        </div>

        <div className="mt-auto pt-6 border-t border-black/5">
          <div className="flex items-center gap-3 px-2">
            <div className="w-8 h-8 rounded-full bg-indigo/10 flex items-center justify-center text-indigo font-bold text-xs">
              {profile?.name?.charAt(0)}
            </div>
            <div className="flex flex-col">
              <span className="text-xs font-bold truncate max-w-[120px]">{profile?.name}</span>
              <span className="text-[10px] text-on-surface-variant uppercase tracking-widest">{profile?.exam}</span>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-grow relative flex flex-col min-w-0">
        <div className="flex-grow overflow-y-auto no-scrollbar pb-32 md:pb-0 w-full min-w-0">
          <AnimatePresence mode="wait">
            {currentScreen === 'home' && (
              <motion.div
                key="home"
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.98 }}
                transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                className="max-w-7xl mx-auto w-full"
              >
                <Home profile={profile} onStartRevision={() => startRevision()} onNavigateNotes={() => setCurrentScreen('notes')} onNavigateProgress={() => setCurrentScreen('progress')} />
              </motion.div>
            )}
            {currentScreen === 'notes' && (
              <motion.div
                key="notes"
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.98 }}
                transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                className="max-w-7xl mx-auto w-full"
              >
                <Notes onStartRevision={(id) => startRevision(id)} />
              </motion.div>
            )}
            {currentScreen === 'progress' && (
              <motion.div
                key="progress"
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.98 }}
                transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                className="max-w-7xl mx-auto w-full"
              >
                <Progress profile={profile} />
              </motion.div>
            )}
            {currentScreen === 'tutor' && (
              <motion.div
                key="tutor"
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.98 }}
                transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                className="max-w-7xl mx-auto w-full"
              >
                <AITutor />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </main>

      <AnimatePresence>
        {isRevisionStarted && (
          <RevisionSession 
            noteId={revisionFilterId || undefined}
            onClose={() => {
              setIsRevisionStarted(false);
              setRevisionFilterId(null);
              updateProfileStats();
            }} 
          />
        )}
      </AnimatePresence>

      {/* Mobile Bottom Navigation */}
      <nav className="md:hidden fixed bottom-6 inset-x-6 h-20 glass rounded-[2.5rem] px-6 z-50 flex items-center justify-between">
        <MobileNavItem screen="home" icon={HomeIcon} label="Home" />
        <MobileNavItem screen="notes" icon={BookOpen} label="Notes" />
        <MobileNavItem screen="progress" icon={BarChart3} label="Stats" />
        <MobileNavItem screen="tutor" icon={Sparkles} label="Tutor" />
      </nav>
    </div>
    </NavigationContext.Provider>
  );
}

function MobileNavItem({ screen, icon: Icon, label }: { screen: Screen, icon: any, label: string }) {
  const { currentScreen, setCurrentScreen } = React.useContext(NavigationContext);
  const isActive = currentScreen === screen;
  return (
    <button
      onClick={() => setCurrentScreen(screen)}
      className={cn(
        "flex flex-col items-center justify-center p-2 rounded-full transition-all duration-500 relative",
        isActive ? "text-indigo" : "text-slate-400"
      )}
    >
      <div className={cn(
        "p-2 rounded-full transition-all duration-500",
        isActive ? "bg-indigo/10" : "hover:bg-indigo/5"
      )}>
        <Icon className={cn("w-6 h-6", isActive ? "stroke-[2.5px]" : "stroke-[2px]")} />
      </div>
      <AnimatePresence>
        {isActive && (
          <motion.span
            initial={{ opacity: 0, y: 5 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 5 }}
            className="text-[9px] font-bold uppercase tracking-widest absolute -bottom-1"
          >
            {label}
          </motion.span>
        )}
      </AnimatePresence>
      {isActive && (
        <motion.div
          layoutId="mobileNavDot"
          className="absolute -top-1 w-1 h-1 bg-indigo rounded-full"
        />
      )}
    </button>
  );
}

function DesktopNavItem({ screen, icon: Icon, label }: { screen: Screen, icon: any, label: string }) {
  const { currentScreen, setCurrentScreen } = React.useContext(NavigationContext);
  const isActive = currentScreen === screen;
  return (
    <button
      onClick={() => setCurrentScreen(screen)}
      className={cn(
        "w-full flex items-center gap-4 px-4 py-3.5 rounded-2xl transition-all duration-300 group",
        isActive ? "bg-indigo text-white shadow-premium" : "text-slate-500 hover:bg-slate-100"
      )}
    >
      <Icon className={cn("w-5 h-5", isActive ? "stroke-[2.5px]" : "stroke-[2px]")} />
      <span className={cn("font-bold text-sm", isActive ? "text-white" : "text-slate-600 group-hover:text-indigo")}>{label}</span>
      {isActive && (
        <motion.div
          layoutId="desktopNavActive"
          className="ml-auto w-1.5 h-1.5 bg-white rounded-full"
        />
      )}
    </button>
  );
}

const NavigationContext = React.createContext<{
  currentScreen: Screen;
  setCurrentScreen: (s: Screen) => void;
}>({ currentScreen: 'home', setCurrentScreen: () => {} });

