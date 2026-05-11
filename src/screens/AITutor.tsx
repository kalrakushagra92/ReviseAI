import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Send, Sparkles, Brain, BookOpen, ChevronRight, MessageSquareText, Loader2, Target } from 'lucide-react';
import { cn } from '../lib/utils';
import ReactMarkdown from 'react-markdown';
import { chatWithTutor } from '../services/aiService';
import { db, auth } from '../lib/firebase';
import { collection, query, limit, getDocs } from 'firebase/firestore';
import { QuizWidget, SummaryWidget } from '../components/AiWidget';

const MessageContent = ({ content }: { content: string }) => {
  try {
    // Look for JSON block in the response
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      return <ReactMarkdown>{content}</ReactMarkdown>;
    }

    const data = JSON.parse(jsonMatch[0]);
    
    if (data.widget) {
      return (
        <div className="space-y-4">
          {data.text && <ReactMarkdown>{data.text}</ReactMarkdown>}
          {data.widget.type === 'quiz' && <QuizWidget questions={data.widget.questions} />}
          {data.widget.type === 'summary' && <SummaryWidget points={data.widget.points} />}
        </div>
      );
    }
    
    if (data.text) {
      return <ReactMarkdown>{data.text}</ReactMarkdown>;
    }
    
    return <ReactMarkdown>{content}</ReactMarkdown>;
  } catch (e) {
    return <ReactMarkdown>{content}</ReactMarkdown>;
  }
};

export default function AITutor() {
  const [messages, setMessages] = React.useState<any[]>([
    { role: 'assistant', content: "Hello! I'm your ReviseAI Tutor. I can explain complex concepts, test your understanding, or generate challenging practice questions from your notes. What should we tackle today?" }
  ]);
  const [input, setInput] = React.useState('');
  const [loading, setLoading] = React.useState(false);
  const [notesContext, setNotesContext] = React.useState('');
  const scrollRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    async function fetchNotesContext() {
      if (!auth.currentUser) return;
      try {
        const q = query(collection(db, 'users', auth.currentUser.uid, 'notes'), limit(5));
        const snap = await getDocs(q);
        const notesText = snap.docs.map(d => `Title: ${d.data().title}\nContent: ${d.data().content}`).join('\n\n---\n\n');
        setNotesContext(notesText);
      } catch (err) {
        console.error("Failed to fetch notes for context", err);
      }
    }
    fetchNotesContext();
  }, []);

  React.useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTo(0, scrollRef.current.scrollHeight);
    }
  }, [messages]);

  const handleSend = async (text: string) => {
    const msg = text || input;
    if (!msg.trim()) return;

    setMessages(prev => [...prev, { role: 'user', content: msg }]);
    setInput('');
    setLoading(true);

    try {
      // We pass the history but only the actual user/assistant roles
      const history = messages.map(m => ({ role: m.role, content: m.content }));
      const response = await chatWithTutor(history, msg, notesContext);
      setMessages(prev => [...prev, { role: 'assistant', content: response }]);
    } catch (err) {
      console.error(err);
      setMessages(prev => [...prev, { role: 'assistant', content: "I'm sorry, I encountered an error. Please try again." }]);
    } finally {
      setLoading(false);
    }
  };

  const suggestions = [
    "Test me on my latest notes",
    "Generate 5 tough practice questions",
    "Identify weak areas in my notes",
  ];

  return (
    <div className="min-h-screen bg-cream flex flex-col no-scrollbar">
      {/* Premium Chat Header */}
      <header className="p-8 pb-4 flex flex-col md:flex-row md:items-end md:justify-between gap-6 max-w-4xl mx-auto w-full">
        <div className="space-y-1">
          <div className="flex items-center gap-2 mb-2">
            <span className="px-2.5 py-0.5 bg-indigo/10 text-indigo text-[10px] font-bold uppercase tracking-widest rounded-full">
              Study Protocol Enabled
            </span>
          </div>
          <h1 className="text-4xl font-bold tracking-tight text-slate-900 leading-[1.1]">
            AI <span className="text-indigo italic font-serif lowercase">companion</span>.
          </h1>
          <p className="text-slate-400 font-medium text-sm">Deep learning assistant powered by your materials.</p>
        </div>

        <button
          onClick={() => handleSend("Generate a 5-question challenging practice quiz based on my notes.")}
          disabled={loading || !notesContext}
          className="flex items-center gap-2 bg-indigo text-white px-5 py-2.5 rounded-2xl text-xs font-bold shadow-premium hover:bg-indigo/90 transition-all disabled:opacity-50 w-fit"
        >
          <Target className="w-4 h-4" />
          Test My Knowledge
        </button>
      </header>

      {/* Chat Space */}
      <main ref={scrollRef} className="flex-grow max-w-4xl mx-auto w-full p-8 space-y-8 overflow-y-auto no-scrollbar scroll-smooth">
        <AnimatePresence>
          {messages.map((m, i) => (
            <motion.div 
              key={i} 
              initial={{ opacity: 0, y: 10, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.3 }}
              className={cn(
                "flex flex-col group",
                m.role === 'assistant' ? "items-start" : "items-end"
              )}
            >
              <div className={cn(
                "max-w-[95%] md:max-w-[75%] px-5 md:px-6 py-3 md:py-4 rounded-[1.5rem] md:rounded-[2rem]",
                m.role === 'assistant' 
                  ? "bg-white border border-black/5 text-slate-900 rounded-tl-none shadow-soft" 
                  : "bg-indigo text-white rounded-tr-none shadow-premium"
              )}>
                <div className={cn(
                  "prose prose-sm font-medium leading-relaxed prose-headings:text-indigo prose-strong:text-indigo",
                  m.role === 'user' ? "prose-p:text-white prose-strong:text-white" : ""
                )}>
                  <MessageContent content={m.content} />
                </div>
              </div>
              <span className="mt-2 text-[8px] font-bold text-slate-300 uppercase tracking-widest px-2">
                {m.role === 'assistant' ? 'Mentor • Ready' : 'You'}
              </span>
            </motion.div>
          ))}
        </AnimatePresence>
        
        {loading && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex flex-col items-start"
          >
            <div className="bg-indigo/5 border border-indigo/10 px-6 py-4 rounded-[2rem] rounded-tl-none">
              <div className="flex gap-1.5">
                 <motion.div animate={{ opacity: [0.3, 1, 0.3] }} transition={{ repeat: Infinity, duration: 1.5 }} className="w-1.5 h-1.5 bg-indigo rounded-full" />
                 <motion.div animate={{ opacity: [0.3, 1, 0.3] }} transition={{ repeat: Infinity, duration: 1.5, delay: 0.2 }} className="w-1.5 h-1.5 bg-indigo rounded-full" />
                 <motion.div animate={{ opacity: [0.3, 1, 0.3] }} transition={{ repeat: Infinity, duration: 1.5, delay: 0.4 }} className="w-1.5 h-1.5 bg-indigo rounded-full" />
              </div>
            </div>
            <span className="mt-2 text-[8px] font-bold text-indigo/40 uppercase tracking-widest px-2">Mentor is thinking...</span>
          </motion.div>
        )}
        <div className="h-32" />
      </main>

      {/* Floating Input Dock */}
      <div className="fixed bottom-24 md:bottom-8 inset-x-0 px-4 md:px-8 max-w-4xl mx-auto w-full z-30">
        <div className="bg-white/80 backdrop-blur-xl border border-black/5 p-1.5 md:p-2 rounded-[2rem] md:rounded-[2.5rem] shadow-premium flex flex-col gap-1 md:gap-2">
          {messages.length === 1 && !loading && (
            <div className="flex gap-2 overflow-x-auto no-scrollbar px-3 md:px-4 pt-2">
              {suggestions.map(s => (
                <button
                  key={s}
                  onClick={() => handleSend(s)}
                  disabled={loading}
                  className="whitespace-nowrap bg-indigo/5 px-4 py-2 rounded-xl text-[10px] font-bold text-indigo hover:bg-indigo/10 transition-all active:scale-95 disabled:opacity-50 border border-indigo/5"
                >
                  {s}
                </button>
              ))}
            </div>
          )}

          <div className="relative flex items-center pr-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSend(input)}
              placeholder="Ask me anything..."
              className="flex-grow bg-transparent border-none focus:ring-0 px-6 py-5 text-sm font-bold text-slate-900 placeholder:text-slate-300"
            />
            <button 
              onClick={() => handleSend(input)}
              disabled={loading || !input.trim()}
              className="w-12 h-12 bg-indigo text-white rounded-2xl flex items-center justify-center shadow-premium active:scale-95 transition-all disabled:opacity-50"
            >
              <Send className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

