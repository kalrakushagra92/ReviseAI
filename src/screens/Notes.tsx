import React from 'react';
import { motion } from 'motion/react';
import { Search, Plus, Filter, MoreVertical, FileText, ImageIcon, FileCode, CheckCircle2, AlertCircle, Upload, X, Sparkles, Loader2, ArrowLeft } from 'lucide-react';
import { cn } from '../lib/utils';
import ReactMarkdown from 'react-markdown';
import { db, auth, handleFirestoreError, OperationType } from '../lib/firebase';
import { collection, query, where, onSnapshot, addDoc, serverTimestamp, writeBatch, doc, orderBy } from 'firebase/firestore';
import { extractNotesAndFlashcards } from '../services/aiService';

interface NotesProps {
  onStartRevision: (noteId: string) => void;
}

export default function Notes({ onStartRevision }: NotesProps) {
  const [activeCategory, setActiveCategory] = React.useState('All');
  const [notes, setNotes] = React.useState<any[]>([]);
  const [showUpload, setShowUpload] = React.useState(false);
  const [uploadText, setUploadText] = React.useState('');
  const [uploadStatus, setUploadStatus] = React.useState<'idle' | 'reading' | 'analyzing' | 'saving'>('idle');
  const [search, setSearch] = React.useState('');
  const [selectedNote, setSelectedNote] = React.useState<any | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const uploading = uploadStatus !== 'idle';

  const categories = ['All', ...new Set(notes.map(n => n.subject))];

  React.useEffect(() => {
    if (!auth.currentUser) return;
    const q = query(
      collection(db, 'users', auth.currentUser.uid, 'notes'),
      orderBy('createdAt', 'desc')
    );
    const unsubscribe = onSnapshot(q, (snap) => {
      const data = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      setNotes(data);
    }, (err) => {
      handleFirestoreError(err, OperationType.LIST, `users/${auth.currentUser?.uid}/notes`);
    });
    return unsubscribe;
  }, []);

  const saveContentResult = async (result: any, rawContent: string, type: string) => {
    if (!auth.currentUser) return;
    setUploadStatus('saving');
    
    // Save Note
    const noteData = {
      userId: auth.currentUser.uid,
      title: result.title || rawContent.split('\n')[0].substring(0, 50) || 'New Note',
      content: result.content || rawContent,
      subject: result.subject || 'General',
      type,
      status: 'needs-review',
      retention: 0,
      createdAt: serverTimestamp(),
    };
    
    const noteRef = await addDoc(collection(db, 'users', auth.currentUser.uid, 'notes'), noteData);

    // Save Flashcards (Batch)
    const batch = writeBatch(db);
    (result.flashcards || []).forEach((card: any) => {
      const cardRef = doc(collection(db, 'users', auth.currentUser!.uid, 'flashcards'));
      batch.set(cardRef, {
        ...card,
        userId: auth.currentUser!.uid,
        noteId: noteRef.id,
        difficulty: 'forgot',
        nextRevision: new Date().toISOString(),
        repetition: 0,
        interval: 1,
        easeFactor: 2.5,
        createdAt: serverTimestamp(),
      });
    });
    await batch.commit();
  };

  const handleUpload = async () => {
    if (!auth.currentUser || !uploadText.trim()) return;
    setUploadStatus('analyzing');
    try {
      const result = await extractNotesAndFlashcards(uploadText);
      await saveContentResult(result, uploadText, 'text');
      setUploadText('');
      setShowUpload(false);
    } catch (err) {
      console.error(err);
    } finally {
      setUploadStatus('idle');
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !auth.currentUser) return;

    setUploadStatus('reading');
    setShowUpload(true); 

    const reader = new FileReader();
    reader.onload = async (event) => {
      const base64 = event.target?.result as string;
      const strippedBase64 = base64.split(',')[1];
      
      try {
        setUploadStatus('analyzing');
        const result = await import('../services/aiService').then(m => m.processImageWithAI(strippedBase64, file.type));
        await saveContentResult(result, "Extracted from image", file.type.includes('image') ? 'image' : 'pdf');
        setShowUpload(false);
      } catch (err) {
        console.error("AI Error:", err);
      } finally {
        setUploadStatus('idle');
      }
    };
    reader.readAsDataURL(file);
  };

  const filteredNotes = notes.filter(n => {
    const matchesCat = activeCategory === 'All' || n.subject === activeCategory;
    const matchesSearch = n.title.toLowerCase().includes(search.toLowerCase());
    return matchesCat && matchesSearch;
  });

  return (
    <div className="min-h-screen bg-background pb-32">
      <header className="p-6 space-y-4">
        <h1 className="text-2xl font-bold text-primary">Notes Library</h1>

        <div className="relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-on-surface-variant" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search your notes..."
            className="w-full bg-surface-container-low border-none rounded-2xl py-4 pl-12 pr-4 focus:ring-2 focus:ring-primary/20 transition-all font-medium text-on-surface"
          />
        </div>

        <div className="flex gap-2 overflow-x-auto no-scrollbar -mx-6 px-6">
          {categories.map(cat => (
            <button
              key={cat}
              onClick={() => setActiveCategory(cat)}
              className={cn(
                "px-4 py-2 rounded-full font-semibold text-sm transition-all whitespace-nowrap",
                activeCategory === cat ? "bg-primary text-white shadow-md shadow-primary/20" : "bg-white border border-surface-container-high text-on-surface-variant"
              )}
            >
              {cat}
            </button>
          ))}
        </div>
      </header>

      <main className="px-6 space-y-4">
        {filteredNotes.length === 0 && (
          <div className="text-center py-20 space-y-4">
             <div className="w-16 h-16 bg-surface-container-high rounded-full flex items-center justify-center mx-auto opacity-50">
               <FileText className="w-8 h-8 text-on-surface-variant" />
             </div>
             <p className="text-on-surface-variant font-medium">No notes found. Upload your first material.</p>
          </div>
        )}
        {filteredNotes.map(note => (
          <div
            key={note.id}
            onClick={() => setSelectedNote(note)}
            className="bg-white p-5 rounded-3xl border border-surface-container-high shadow-sm flex items-center justify-between group hover:border-primary/30 transition-all cursor-pointer active:scale-[0.98]"
          >
            <div className="flex items-center gap-4">
              <div className={cn(
                "w-12 h-12 rounded-2xl flex items-center justify-center",
                note.type === 'pdf' ? "bg-secondary-container text-on-secondary-container" : "bg-primary-container text-on-primary-container"
              )}>
                {note.type === 'pdf' ? <FileText className="w-6 h-6" /> : note.type === 'image' ? <ImageIcon className="w-6 h-6" /> : <FileCode className="w-6 h-6" />}
              </div>
              <div>
                <h3 className="font-bold text-on-surface group-hover:text-primary transition-colors">{note.title}</h3>
                <p className="text-xs text-on-surface-variant font-medium mt-0.5">{note.subject} • {note.createdAt?.toDate?.()?.toLocaleDateString() || 'Recently'}</p>
                <div className="mt-2 flex items-center gap-1.5">
                  {note.status === 'good' ? (
                    <span className="flex items-center gap-1 text-[10px] font-bold text-primary uppercase bg-primary/5 px-2 py-0.5 rounded-md">
                      <CheckCircle2 className="w-2.5 h-2.5" /> Good Retention
                    </span>
                  ) : note.status === 'critical' ? (
                     <span className="flex items-center gap-1 text-[10px] font-bold text-error uppercase bg-error/5 px-2 py-0.5 rounded-md">
                      <AlertCircle className="w-2.5 h-2.5" /> Needs Focus
                    </span>
                  ) : (
                    <span className="flex items-center gap-1 text-[10px] font-bold text-tertiary uppercase bg-tertiary/5 px-2 py-0.5 rounded-md">
                      Review Pending
                    </span>
                  )}
                </div>
              </div>
            </div>
            <button className="p-2 text-on-surface-variant hover:bg-surface-container-low rounded-full">
              <MoreVertical className="w-5 h-5" />
            </button>
          </div>
        ))}
      </main>

      {/* Upload Modal */}
      {showUpload && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center p-4">
          <motion.div
            initial={{ y: 100, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            className="bg-white w-full max-w-lg rounded-[2.5rem] p-8 space-y-6 shadow-2xl relative"
          >
            <button onClick={() => setShowUpload(false)} className="absolute top-6 right-6 p-2 hover:bg-surface-container-low rounded-full">
              <X className="w-6 h-6 text-on-surface-variant" />
            </button>
            <div className="space-y-2">
              <h2 className="text-2xl font-bold text-primary">Upload Material</h2>
              <p className="text-on-surface-variant text-sm">Paste text or upload notes. AI will extract flashcards.</p>
            </div>
            
            <div className="space-y-4">
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileChange}
                accept="image/*,application/pdf"
                className="hidden"
              />
              <button
                onClick={() => fileInputRef.current?.click()}
                className="w-full border-2 border-dashed border-primary/20 bg-primary/5 p-8 rounded-3xl flex flex-col items-center gap-2 hover:bg-primary/10 transition-all group"
              >
                <div className="p-3 bg-white rounded-2xl shadow-sm group-hover:scale-110 transition-transform"><Upload className="w-6 h-6 text-primary" /></div>
                <span className="font-bold text-primary">Choose PDF or Image</span>
              </button>

              <div className="relative">
                <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-surface-container-high"></div></div>
                <div className="relative flex justify-center text-xs uppercase"><span className="bg-white px-4 text-on-surface-variant font-bold tracking-widest">Or Paste Text</span></div>
              </div>

              <textarea
                value={uploadText}
                onChange={(e) => setUploadText(e.target.value)}
                placeholder="Paste your notes here..."
                className="w-full h-40 bg-surface-container-low rounded-3xl p-6 border-none focus:ring-2 focus:ring-primary/20 text-on-surface resize-none font-medium"
              />
            </div>

            <button
              onClick={handleUpload}
              disabled={uploading || (!uploadText.trim() && uploadStatus === 'idle')}
              className="w-full bg-primary text-white py-4 rounded-full font-bold flex items-center justify-center gap-3 disabled:opacity-50 transition-all shadow-lg shadow-primary/20"
            >
              {uploadStatus === 'reading' && (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Reading File...
                </>
              )}
              {uploadStatus === 'analyzing' && (
                <>
                  <Sparkles className="w-5 h-5 animate-spin" />
                  AI Extracting Flashcards...
                </>
              )}
              {uploadStatus === 'saving' && (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Syncing to Library...
                </>
              )}
              {uploadStatus === 'idle' && (
                <>
                  <Sparkles className="w-5 h-5" /> Process with AI
                </>
              )}
            </button>
          </motion.div>
        </div>
      )}

      {/* Note Detail Modal */}
      {selectedNote && (
        <div className="fixed inset-0 bg-background z-[60] flex flex-col">
          <header className="p-6 border-b border-surface-container-high flex items-center justify-between bg-white/80 backdrop-blur-md sticky top-0">
            <div className="flex items-center gap-4">
              <button onClick={() => setSelectedNote(null)} className="p-2 hover:bg-surface-container-low rounded-full transition-colors">
                <ArrowLeft className="w-6 h-6 text-primary" />
              </button>
              <div>
                <h2 className="font-bold text-on-surface line-clamp-1">{selectedNote.title}</h2>
                <p className="text-[10px] font-bold text-on-surface-variant uppercase tracking-widest">{selectedNote.subject}</p>
              </div>
            </div>
            <button className="p-2 text-on-surface-variant hover:bg-surface-container-low rounded-full">
              <MoreVertical className="w-5 h-5" />
            </button>
          </header>
          
          <main className="flex-grow p-6 overflow-y-auto no-scrollbar">
            <div className="max-w-prose mx-auto space-y-6">
              <div className="flex items-center gap-3">
                <div className={cn(
                  "p-3 rounded-2xl",
                  selectedNote.type === 'pdf' ? "bg-secondary-container text-on-secondary-container" : "bg-primary-container text-on-primary-container"
                )}>
                  {selectedNote.type === 'pdf' ? <FileText className="w-6 h-6" /> : selectedNote.type === 'image' ? <ImageIcon className="w-6 h-6" /> : <FileCode className="w-6 h-6" />}
                </div>
                <div>
                   <span className="text-[10px] font-bold text-on-surface-variant uppercase tracking-widest">Studied on</span>
                   <p className="font-bold text-on-surface">{selectedNote.createdAt?.toDate?.()?.toLocaleDateString() || 'Recently'}</p>
                </div>
              </div>

              <div className="prose prose-sm md:prose-base font-medium leading-relaxed prose-headings:text-primary prose-headings:mb-4 prose-p:mb-4 prose-strong:text-primary">
                <ReactMarkdown>{selectedNote.content}</ReactMarkdown>
              </div>
              
              <div className="pt-12 pb-24 border-t border-surface-container-high">
                 <div className="bg-primary/5 rounded-3xl p-6 border border-primary/10 space-y-4">
                    <div className="flex items-center gap-2">
                       <Sparkles className="w-5 h-5 text-primary" />
                       <h3 className="font-bold text-primary">Revision Summary</h3>
                    </div>
                    <p className="text-sm text-on-surface font-medium leading-relaxed">
                      AI has already generated active recall cards for this material. You can find them in your daily revision queue or start a mock test in the AI Tutor.
                    </p>
                 </div>
              </div>
            </div>
          </main>

          <div className="p-6 bg-white border-t border-surface-container-high flex gap-4 shadow-[0_-8px_24px_rgba(0,0,0,0.05)]">
             <button 
                onClick={() => {
                  onStartRevision(selectedNote.id);
                  setSelectedNote(null);
                }}
                className="flex-grow bg-primary text-white py-4 rounded-full font-bold shadow-lg shadow-primary/20 active:scale-95 transition-all"
             >
                Start Revision
             </button>
          </div>
        </div>
      )}

      {/* FAB */}
      <button 
        onClick={() => setShowUpload(true)}
        className="fixed bottom-28 right-6 w-14 h-14 bg-primary text-white rounded-2xl shadow-xl shadow-primary/20 flex items-center justify-center active:scale-95 transition-all"
      >
        <Plus className="w-8 h-8" />
      </button>
    </div>
  );
}

