import React from 'react';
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
    <div className="min-h-screen bg-background flex flex-col pb-48">
      <header className="p-6 border-b border-surface-container-high bg-white/80 backdrop-blur-md sticky top-0 z-10">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-primary rounded-2xl flex items-center justify-center">
              <Sparkles className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-primary leading-tight">AI Tutor</h1>
              <p className="text-[10px] font-bold text-on-surface-variant uppercase tracking-widest">Active Learning Mode</p>
            </div>
          </div>
          <button
            onClick={() => handleSend("Generate a 5-question challenging practice quiz based on my notes.")}
            disabled={loading || !notesContext}
            className="flex items-center gap-2 bg-primary/10 text-primary px-4 py-2 rounded-xl text-xs font-bold hover:bg-primary/20 transition-all disabled:opacity-50"
          >
            <Target className="w-4 h-4" />
            Practice Quiz
          </button>
        </div>
      </header>

      <main ref={scrollRef} className="flex-grow p-6 space-y-6 overflow-y-auto no-scrollbar">
        {messages.map((m, i) => (
          <div key={i} className={cn(
            "max-w-[85%] rounded-3xl p-5",
            m.role === 'assistant' ? "bg-white border border-surface-container-high text-on-surface rounded-tl-none shadow-sm" : "bg-primary text-white ml-auto rounded-tr-none shadow-lg shadow-primary/10"
          )}>
            <div className="prose prose-sm font-medium leading-relaxed prose-p:my-1 prose-headings:text-primary">
              <MessageContent content={m.content} />
            </div>
          </div>
        ))}
        {loading && (
          <div className="max-w-[85%] rounded-3xl p-5 bg-white border border-surface-container-high rounded-tl-none animate-pulse">
            <Loader2 className="w-5 h-5 animate-spin text-primary" />
          </div>
        )}
      </main>

      <div className="fixed bottom-24 inset-x-0 p-6 bg-gradient-to-t from-background via-background to-background/0 space-y-4 max-w-md mx-auto">
        {messages.length === 1 && !loading && (
          <div className="flex gap-2 overflow-x-auto no-scrollbar pb-2">
            {suggestions.map(s => (
              <button
                key={s}
                onClick={() => handleSend(s)}
                disabled={loading}
                className="whitespace-nowrap bg-white border border-surface-container-high px-4 py-2.5 rounded-full text-xs font-bold text-on-surface-variant hover:border-primary hover:text-primary transition-all active:scale-95 disabled:opacity-50"
              >
                {s}
              </button>
            ))}
          </div>
        )}

        <div className="relative">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSend(input)}
            placeholder="Ask me anything..."
            className="w-full bg-white border border-surface-container-high shadow-xl shadow-black/5 rounded-3xl py-5 pl-6 pr-16 focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-all font-medium text-on-surface"
          />
          <button 
            onClick={() => handleSend(input)}
            disabled={loading || !input.trim()}
            className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 bg-primary text-white rounded-2xl flex items-center justify-center shadow-lg shadow-primary/20 active:scale-95 transition-all disabled:opacity-50"
          >
            <Send className="w-5 h-5" />
          </button>
        </div>
      </div>
    </div>
  );
}

