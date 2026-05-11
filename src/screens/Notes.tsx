import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Search, Plus, Filter, MoreVertical, FileText, ImageIcon, FileCode, CheckCircle2, AlertCircle, Upload, X, Sparkles, Loader2, ArrowLeft, ChevronRight, BookOpen, Brain, Send } from 'lucide-react';
import { cn } from '../lib/utils';
import ReactMarkdown from 'react-markdown';
import ForceGraph2D from 'react-force-graph-2d';
import { db, auth, handleFirestoreError, OperationType } from '../lib/firebase';
import { collection, query, where, onSnapshot, addDoc, serverTimestamp, writeBatch, doc, orderBy } from 'firebase/firestore';
import { extractNotesAndFlashcards, generateConceptMap, chatWithTutor } from '../services/aiService';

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
  const [activeTab, setActiveTab] = React.useState<'content' | 'summary' | 'flashcards' | 'map'>('content');
  const [conceptMapData, setConceptMapData] = React.useState<any | null>(null);
  const [mapLoading, setMapLoading] = React.useState(false);
  const [tutorMessages, setTutorMessages] = React.useState<any[]>([]);
  const [tutorInput, setTutorInput] = React.useState('');
  const [tutorLoading, setTutorLoading] = React.useState(false);
  const [showTutorMobile, setShowTutorMobile] = React.useState(false);
  const [graphDimensions, setGraphDimensions] = React.useState({ width: 0, height: 0 });
  const graphContainerRef = React.useRef<HTMLDivElement>(null);
  const fgRef = React.useRef<any>();
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const uploading = uploadStatus !== 'idle';

  const [selectedNode, setSelectedNode] = React.useState<any | null>(null);
  const [hoveredNode, setHoveredNode] = React.useState<any | null>(null);

  React.useEffect(() => {
    const container = graphContainerRef.current;
    if (!container || activeTab !== 'map') return;

    const updateDimensions = () => {
      setGraphDimensions({
        width: container.clientWidth,
        height: container.clientHeight,
      });
    };

    updateDimensions();
    const observer = new ResizeObserver(updateDimensions);
    observer.observe(container);
    return () => observer.disconnect();
  }, [activeTab, conceptMapData]);

  // Adjust force simulation for better spacing
  React.useEffect(() => {
    if (fgRef.current && conceptMapData) {
      fgRef.current.d3Force('charge').strength(-500);
      fgRef.current.d3Force('link').distance(150);
      fgRef.current.d3Force('center').x(graphDimensions.width / 2).y(graphDimensions.height / 2);
    }
  }, [conceptMapData, graphDimensions.width, graphDimensions.height]);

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
      concepts: result.concepts || [],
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

  const handleTutorSend = async () => {
    if (!tutorInput.trim() || tutorLoading || !selectedNote) return;
    const msg = tutorInput;
    setTutorMessages(prev => [...prev, { role: 'user', content: msg }]);
    setTutorInput('');
    setTutorLoading(true);

    try {
      const history = tutorMessages.map(m => ({ role: m.role, content: m.content }));
      const response = await chatWithTutor(history, msg, selectedNote.content);
      setTutorMessages(prev => [...prev, { role: 'assistant', content: response }]);
    } catch (err) {
      console.error(err);
    } finally {
      setTutorLoading(false);
    }
  };

  const fetchConceptMap = async (note: any) => {
    if (conceptMapData || mapLoading) return;
    setMapLoading(true);
    try {
      const data = await generateConceptMap(note.content);
      setConceptMapData(data);
    } catch (err) {
      console.error(err);
    } finally {
      setMapLoading(false);
    }
  };

  React.useEffect(() => {
    if (selectedNote && activeTab === 'map') {
      fetchConceptMap(selectedNote);
    }
  }, [selectedNote, activeTab]);

  React.useEffect(() => {
    if (selectedNote) {
      setTutorMessages([{ role: 'assistant', content: `Hi! I'm your AI Mentor for "${selectedNote.title}". How can I help you master this material?` }]);
      setConceptMapData(null);
      setActiveTab('content');
    }
  }, [selectedNote]);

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
    <div className="min-h-screen bg-cream flex flex-col no-scrollbar">
      {/* Library View / Workspace Switcher */}
      {!selectedNote ? (
        <div className="flex-grow p-6 md:p-12 max-w-6xl mx-auto w-full">
          <header className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-12">
            <div>
              <h1 className="text-4xl font-bold tracking-tight text-slate-900">Learning <span className="font-serif italic lowercase">Hub</span></h1>
              <p className="text-slate-500 mt-2 font-medium">Your personal AI-powered knowledge garden.</p>
            </div>
            <button 
              onClick={() => setShowUpload(true)}
              className="px-6 py-3.5 bg-indigo text-white rounded-2xl font-bold text-sm shadow-premium hover:bg-indigo/90 transition-all flex items-center gap-2 w-fit"
            >
              <Plus className="w-5 h-5" /> Import New Note
            </button>
          </header>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {/* Upload Trigger Card */}
            <motion.button 
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => setShowUpload(true)}
              className="h-full min-h-[220px] border-2 border-dashed border-indigo/20 bg-indigo/5 rounded-[2.5rem] flex flex-col items-center justify-center p-8 group transition-colors hover:bg-indigo/10 cursor-pointer"
            >
               <div className="w-14 h-14 bg-indigo/10 rounded-2xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                 <Upload className="w-6 h-6 text-indigo" />
               </div>
               <span className="font-bold text-indigo">Add Course Material</span>
               <p className="text-[10px] text-indigo/60 uppercase tracking-widest mt-2 font-bold">PDF, Images or Text</p>
            </motion.button>

            {/* List Notes */}
            <AnimatePresence>
              {filteredNotes.map((note, i) => (
                <motion.div
                  key={note.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.05 }}
                  onClick={() => setSelectedNote(note)}
                  className="bg-white p-8 rounded-[2.5rem] shadow-premium border border-black/5 group cursor-pointer hover:border-indigo/20 transition-all flex flex-col justify-between"
                >
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div className={cn(
                        "w-10 h-10 rounded-xl flex items-center justify-center",
                        note.type === 'pdf' ? "bg-orange-50 text-orange-500" : "bg-indigo-50 text-indigo-500"
                      )}>
                        {note.type === 'pdf' ? <FileText className="w-5 h-5" /> : <BookOpen className="w-5 h-5" />}
                      </div>
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{note.subject}</span>
                    </div>
                    <h3 className="text-xl font-bold text-slate-900 line-clamp-2 leading-snug group-hover:text-indigo transition-colors">{note.title}</h3>
                  </div>
                  
                  <div className="mt-8 flex items-center justify-between border-t border-black/5 pt-4">
                    <div className="flex items-center gap-2">
                       <div className="w-2 h-2 rounded-full bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.5)]" />
                       <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Active Learning</span>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-indigo group-hover:translate-x-1 transition-all" />
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        </div>
      ) : (
        /* Focused Learning Mode - 3 Pane Layout */
        <motion.div 
          initial={{ opacity: 0 }} 
          animate={{ opacity: 1 }}
          className="h-screen flex flex-col md:flex-row bg-white overflow-hidden"
        >
          {/* Left Sidebar - Navigation */}
          <aside className="hidden lg:flex w-64 border-r border-black/5 flex-col p-6 space-y-8 bg-cream">
            <button 
              onClick={() => setSelectedNote(null)}
              className="flex items-center gap-3 text-slate-400 hover:text-slate-900 transition-colors group mb-4"
            >
              <ArrowLeft className="w-5 h-5 group-hover:-translate-x-1 transition-transform" />
              <span className="text-sm font-bold">Back to Hub</span>
            </button>

            <div className="space-y-1">
              <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest px-2 mb-4">Workspace</h4>
              <WorkspaceTab icon={FileText} label="Content" active={activeTab === 'content'} onClick={() => setActiveTab('content')} />
              <WorkspaceTab icon={Sparkles} label="Summary" active={activeTab === 'summary'} onClick={() => setActiveTab('summary')} />
              <WorkspaceTab icon={CheckCircle2} label="Flashcards" onClick={() => onStartRevision(selectedNote.id)} />
              <WorkspaceTab icon={Brain} label="Concept Map" active={activeTab === 'map'} onClick={() => setActiveTab('map')} />
            </div>

            <div className="mt-auto">
              <div className="p-4 bg-indigo/5 rounded-2xl border border-indigo/10 space-y-3">
                 <div className="flex items-center gap-2">
                   <div className="w-1.5 h-1.5 rounded-full bg-indigo animate-pulse" />
                   <span className="text-[10px] font-bold text-indigo uppercase tracking-widest">AI Context Loaded</span>
                 </div>
                 <p className="text-[11px] text-slate-600 leading-relaxed font-medium">AI Mentor is ready to discuss this note.</p>
              </div>
            </div>
          </aside>

          {/* Center - Active Content */}
          <main className="flex-grow flex flex-col h-full bg-white relative overflow-hidden">
            <header className="p-4 md:p-6 border-b border-black/5 flex items-center gap-4 bg-white sticky top-0 z-20 md:px-8 lg:px-12">
               <button 
                onClick={() => setSelectedNote(null)}
                className="lg:hidden p-2 -ml-2 hover:bg-slate-100 rounded-full"
              >
                <ArrowLeft className="w-5 h-5 text-slate-400" />
              </button>
              
              <div className="flex-grow min-w-0">
                  <h2 className="text-lg md:text-xl font-bold text-slate-900 truncate">{selectedNote.title}</h2>
                  <div className="hidden md:flex items-center gap-2 text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                    <span>{selectedNote.subject}</span>
                    <span>•</span>
                    <span>{selectedNote.type}</span>
                  </div>
              </div>

               <button 
                onClick={() => setShowTutorMobile(true)}
                className="lg:hidden p-2 bg-indigo/10 text-indigo rounded-xl"
              >
                <Brain className="w-5 h-5" />
              </button>

               <div className="hidden md:flex items-center gap-2">
                 <button className="p-2 hover:bg-slate-100 rounded-xl transition-colors"><MoreVertical className="w-5 h-5 text-slate-400" /></button>
               </div>
            </header>

            {/* Mobile Tab Switcher */}
            <div className="lg:hidden flex items-center gap-2 p-3 bg-white border-b border-black/5 overflow-x-auto no-scrollbar">
               {[
                 { id: 'content', label: 'Content', icon: FileText },
                 { id: 'summary', label: 'Summary', icon: Sparkles },
                 { id: 'map', label: 'Map', icon: Brain }
               ].map(tab => (
                 <button
                   key={tab.id}
                   onClick={() => setActiveTab(tab.id as any)}
                   className={cn(
                     "flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap",
                     activeTab === tab.id ? "bg-indigo text-white shadow-premium" : "bg-slate-50 text-slate-400"
                   )}
                 >
                   <tab.icon className="w-3.5 h-3.5" />
                   {tab.label}
                 </button>
               ))}
               <button
                 onClick={() => onStartRevision(selectedNote.id)}
                 className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-white text-indigo border border-indigo/20 whitespace-nowrap"
               >
                 <CheckCircle2 className="w-3.5 h-3.5" />
                 Flashcards
               </button>
            </div>
            
            <div className="flex-grow overflow-y-auto no-scrollbar p-6 md:p-8 lg:p-12 lg:px-24">
              <AnimatePresence mode="wait">
                {activeTab === 'content' && (
                  <motion.div 
                    key="content"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    className="max-w-3xl mx-auto prose prose-slate prose-lg md:prose-xl font-medium leading-relaxed prose-headings:text-slate-900 prose-headings:font-bold prose-p:text-slate-600 prose-strong:text-indigo prose-code:bg-indigo/5 prose-code:text-indigo prose-code:px-1.5 prose-code:py-0.5 prose-code:rounded-md prose-code:before:content-none prose-code:after:content-none"
                  >
                    <ReactMarkdown>{selectedNote.content}</ReactMarkdown>
                  </motion.div>
                )}

                {activeTab === 'summary' && (
                  <motion.div 
                    key="summary"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    className="max-w-3xl mx-auto space-y-8"
                  >
                    <div className="p-8 bg-indigo/5 rounded-[2rem] border border-indigo/10">
                       <h3 className="text-2xl font-bold text-indigo mb-6 flex items-center gap-3">
                         <Sparkles className="w-6 h-6" /> Knowledge Summary
                       </h3>
                       <div className="space-y-6">
                         {selectedNote.concepts?.length > 0 ? (
                           selectedNote.concepts.map((c: any, i: number) => (
                             <div key={i} className="space-y-2">
                               <h4 className="font-bold text-slate-900 border-l-2 border-indigo pl-4">{c.name}</h4>
                               <p className="text-slate-600 text-sm pl-4 leading-relaxed">{c.description}</p>
                             </div>
                           ))
                         ) : (
                           <p className="text-slate-500 italic">No specific concepts were extracted. Ask the AI Mentor to summarize this note for you!</p>
                         )}
                       </div>
                    </div>
                  </motion.div>
                )}

                {activeTab === 'map' && (
                  <motion.div 
                    key="map"
                    ref={graphContainerRef}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="w-full h-[600px] lg:h-[700px] relative rounded-[2rem] overflow-hidden bg-slate-50 border border-black/5"
                  >
                    {mapLoading ? (
                      <div className="absolute inset-0 flex flex-col items-center justify-center space-y-4">
                        <Loader2 className="w-10 h-10 text-indigo animate-spin" />
                        <p className="text-sm font-bold text-slate-400 uppercase tracking-widest">Generating Knowledge Graph...</p>
                      </div>
                    ) : conceptMapData ? (
                      <>
                        <ForceGraph2D
                          ref={fgRef}
                          graphData={conceptMapData}
                          width={graphDimensions.width}
                          height={graphDimensions.height}
                          nodeLabel="label"
                          nodeAutoColorBy="type"
                          nodeRelSize={6}
                          linkDirectionalArrowLength={3.5}
                          linkDirectionalArrowRelPos={1}
                          linkCurvature={0.25}
                          linkColor={(link: any) => {
                            const isConnectedToSelected = selectedNode && (link.source.id === selectedNode.id || link.target.id === selectedNode.id);
                            return isConnectedToSelected ? '#4f46e5' : '#4f46e511';
                          }}
                          linkWidth={(link: any) => {
                            const isConnectedToSelected = selectedNode && (link.source.id === selectedNode.id || link.target.id === selectedNode.id);
                            return isConnectedToSelected ? 2 : 1;
                          }}
                          onNodeClick={(node) => setSelectedNode(node)}
                          onBackgroundClick={() => setSelectedNode(null)}
                          onNodeHover={(node) => setHoveredNode(node)}
                          onEngineStop={() => !selectedNode && fgRef.current?.zoomToFit(400)}
                          nodeCanvasObject={(node: any, ctx, globalScale) => {
                            const label = node.label;
                            const fontSize = 14/globalScale;
                            ctx.font = `500 ${fontSize}px Inter`;
                            const textWidth = ctx.measureText(label).width;
                            const bckgDimensions = [textWidth, fontSize].map(n => n + fontSize * 0.8);

                            const typeColors: Record<string, string> = {
                              concept: '#e0e7ff',
                              entity: '#fef3c7',
                              process: '#f0fdf4',
                              default: '#ffffff'
                            };

                            const isSelected = selectedNode && node.id === selectedNode.id;
                            const isHovered = hoveredNode && node.id === hoveredNode.id;

                            ctx.fillStyle = isSelected ? '#4f46e5' : (typeColors[node.type as keyof typeof typeColors] || typeColors.default);

                            ctx.beginPath();
                            const x = node.x - bckgDimensions[0] / 2;
                            const y = node.y - bckgDimensions[1] / 2;
                            const w = bckgDimensions[0];
                            const h = bckgDimensions[1];
                            const r = h / 2;
                            ctx.moveTo(x + r, y);
                            ctx.lineTo(x + w - r, y);
                            ctx.quadraticCurveTo(x + w, y, x + w, y + r);
                            ctx.lineTo(x + w, y + h - r);
                            ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
                            ctx.lineTo(x + r, y + h);
                            ctx.quadraticCurveTo(x, y + h, x, y + h - r);
                            ctx.lineTo(x, y + r);
                            ctx.quadraticCurveTo(x, y, x + r, y);
                            ctx.closePath();
                            ctx.fill();

                            ctx.strokeStyle = isSelected ? '#ffffff' : '#4f46e5';
                            ctx.lineWidth = (isSelected || isHovered) ? 3 / globalScale : 1.5 / globalScale;
                            ctx.stroke();

                            ctx.textAlign = 'center';
                            ctx.textBaseline = 'middle';
                            ctx.fillStyle = isSelected ? '#ffffff' : '#1e293b';
                            ctx.fillText(label, node.x, node.y);

                            node.__bckgDimensions = bckgDimensions;
                          }}
                          nodePointerAreaPaint={(node: any, color, ctx) => {
                            ctx.fillStyle = color;
                            const bckgDimensions = node.__bckgDimensions;
                            bckgDimensions && ctx.fillRect(node.x - bckgDimensions[0] / 2, node.y - bckgDimensions[1] / 2, bckgDimensions[0], bckgDimensions[1]);
                          }}
                        />

                        <AnimatePresence>
                          {selectedNode && (
                            <motion.div
                              initial={{ opacity: 0, y: 20, scale: 0.95 }}
                              animate={{ opacity: 1, y: 0, scale: 1 }}
                              exit={{ opacity: 0, y: 20, scale: 0.95 }}
                              className="absolute bottom-8 left-8 right-8 md:right-auto md:w-80 bg-white/90 backdrop-blur-xl p-6 rounded-3xl border border-black/5 shadow-premium z-30"
                            >
                              <div className="flex items-start justify-between mb-4">
                                <div className="space-y-1">
                                  <span className="text-[10px] font-bold text-indigo uppercase tracking-widest">{selectedNode.type}</span>
                                  <h4 className="text-lg font-bold text-slate-900">{selectedNode.label}</h4>
                                </div>
                                <button 
                                  onClick={() => setSelectedNode(null)}
                                  className="p-1 hover:bg-slate-100 rounded-lg transition-colors"
                                >
                                  <X className="w-4 h-4 text-slate-400" />
                                </button>
                              </div>
                              <p className="text-sm text-slate-600 leading-relaxed font-medium">
                                {selectedNode.description || "Synthesizing details for this concept..."}
                              </p>
                              <div className="mt-6 flex items-center gap-2">
                                 <div className="w-full h-1 bg-slate-100 rounded-full overflow-hidden">
                                   <motion.div 
                                    initial={{ width: 0 }}
                                    animate={{ width: `${(selectedNode.val || 5) * 10}%` }}
                                    className="h-full bg-indigo"
                                   />
                                 </div>
                                 <span className="text-[10px] font-bold text-slate-400 whitespace-nowrap">Priority: {selectedNode.val || 5}/10</span>
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>
                        
                        <div className="absolute top-8 left-8 flex flex-col gap-2">
                           <div className="flex items-center gap-2 px-3 py-1.5 bg-white/80 backdrop-blur-md rounded-full border border-black/5 text-[10px] font-bold text-slate-500 uppercase tracking-widest shadow-soft">
                              <div className="w-2 h-2 rounded-full bg-indigo" /> Click node to explore
                           </div>
                           <div className="flex items-center gap-2 px-3 py-1.5 bg-white/80 backdrop-blur-md rounded-full border border-black/5 text-[10px] font-bold text-slate-500 uppercase tracking-widest shadow-soft">
                              <div className="w-2 h-2 rounded-full bg-slate-300" /> Scroll to zoom
                           </div>
                        </div>
                      </>
                    ) : (
                      <div className="absolute inset-0 flex items-center justify-center">
                        <button 
                          onClick={() => fetchConceptMap(selectedNote)}
                          className="px-6 py-3 bg-indigo text-white rounded-2xl font-bold transition-all hover:bg-indigo/90"
                        >
                          Generate Concept Map
                        </button>
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
              <div className="h-32" />
            </div>
          </main>

           {/* Right Sidebar - AI Assistant */}
          <aside className={cn(
            "fixed inset-0 lg:static lg:flex w-full lg:w-80 border-l border-black/5 flex flex-col bg-cream z-[100] lg:z-20 transition-transform duration-500",
            showTutorMobile ? "translate-y-0" : "translate-y-full lg:translate-y-0"
          )}>
             <header className="p-6 border-b border-black/5 flex items-center justify-between">
               <div className="flex items-center gap-3">
                 <div className="w-8 h-8 bg-indigo/10 rounded-xl flex items-center justify-center">
                   <Brain className="w-4 h-4 text-indigo" />
                 </div>
                 <span className="font-bold text-sm text-slate-900">AI Mentor</span>
               </div>
               <button 
                 onClick={() => setShowTutorMobile(false)}
                 className="lg:hidden p-2 hover:bg-slate-100 rounded-full"
               >
                 <X className="w-5 h-5 text-slate-400" />
               </button>
             </header>
             <div className="flex-grow flex flex-col overflow-hidden">
                <div className="flex-grow overflow-y-auto p-6 space-y-4 no-scrollbar">
                  {tutorMessages.map((m, i) => (
                    <div 
                      key={i} 
                      className={cn(
                        "p-4 rounded-2xl text-xs leading-relaxed shadow-soft",
                        m.role === 'assistant' ? "bg-white border border-black/5 text-slate-600" : "bg-indigo text-white"
                      )}
                    >
                      <ReactMarkdown>{m.content}</ReactMarkdown>
                    </div>
                  ))}
                  {tutorLoading && (
                    <div className="flex gap-1.5 p-4 bg-white border border-black/5 rounded-2xl w-fit">
                      <motion.div animate={{ opacity: [0.3, 1, 0.3] }} transition={{ repeat: Infinity, duration: 1.5 }} className="w-1 h-1 bg-indigo rounded-full" />
                      <motion.div animate={{ opacity: [0.3, 1, 0.3] }} transition={{ repeat: Infinity, duration: 1.5, delay: 0.2 }} className="w-1 h-1 bg-indigo rounded-full" />
                      <motion.div animate={{ opacity: [0.3, 1, 0.3] }} transition={{ repeat: Infinity, duration: 1.5, delay: 0.4 }} className="w-1 h-1 bg-indigo rounded-full" />
                    </div>
                  )}
                </div>
                <div className="p-6 pt-0">
                  <div className="p-1 bg-white rounded-2xl border border-black/5 shadow-premium flex items-center pr-3">
                    <input 
                      type="text" 
                      value={tutorInput}
                      onChange={(e) => setTutorInput(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && handleTutorSend()}
                      placeholder="Ask Mentor..." 
                      className="flex-grow bg-transparent border-none focus:ring-0 text-sm font-medium px-4 py-3"
                    />
                    <button 
                      onClick={handleTutorSend}
                      disabled={tutorLoading || !tutorInput.trim()}
                      className="p-2 bg-indigo text-white rounded-xl shadow-premium disabled:opacity-50"
                    >
                      <Send className="w-4 h-4" />
                    </button>
                  </div>
                </div>
             </div>
          </aside>
        </motion.div>
      )}

      {/* Magical Upload Experience */}
      <AnimatePresence>
        {showUpload && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }} 
              animate={{ opacity: 1 }} 
              exit={{ opacity: 0 }} 
              onClick={() => !uploading && setShowUpload(false)}
              className="absolute inset-0 bg-slate-900/40 backdrop-blur-md"
            />
            
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="bg-white w-full max-w-2xl rounded-[3xl] shadow-2xl relative overflow-hidden p-10 md:p-16 text-center"
            >
              {!uploading ? (
                <>
                  <button onClick={() => setShowUpload(false)} className="absolute top-8 right-8 p-3 hover:bg-slate-100 rounded-2xl transition-colors"><X className="w-6 h-6 text-slate-400" /></button>
                  <div className="space-y-8">
                    <div className="space-y-4">
                      <div className="w-20 h-20 bg-indigo/5 rounded-3xl flex items-center justify-center mx-auto mb-6 shadow-premium italic font-serif text-3xl text-indigo">Ai</div>
                      <h2 className="text-4xl font-bold tracking-tight text-slate-900 leading-tight">Transform your notes into <br /><span className="font-serif italic lowercase font-normal text-indigo">beautiful understanding</span></h2>
                      <p className="text-slate-400 font-medium max-w-md mx-auto">Upload a PDF, an image of your notebook, or simply paste your messy thoughts.</p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <button 
                         onClick={() => fileInputRef.current?.click()}
                         className="p-8 border-2 border-dashed border-slate-100 rounded-[2rem] hover:bg-slate-50 hover:border-indigo/20 transition-all group"
                      >
                         <Upload className="w-6 h-6 text-slate-400 mx-auto mb-3 group-hover:text-indigo group-hover:scale-110 transition-all" />
                         <span className="text-sm font-bold text-slate-900">Upload Media</span>
                      </button>
                      <button 
                         onClick={() => setUploadText(' ')}
                         className="p-8 border-2 border-dashed border-slate-100 rounded-[2rem] hover:bg-slate-50 hover:border-indigo/20 transition-all group"
                      >
                         <FileCode className="w-6 h-6 text-slate-400 mx-auto mb-3 group-hover:text-indigo group-hover:scale-110 transition-all" />
                         <span className="text-sm font-bold text-slate-900">Paste Text</span>
                      </button>
                    </div>

                    <input type="file" ref={fileInputRef} onChange={handleFileChange} accept="image/*,application/pdf" className="hidden" />

                    {(uploadText.length > 0) && (
                      <div className="space-y-4">
                         <textarea
                          value={uploadText}
                          onChange={(e) => setUploadText(e.target.value)}
                          placeholder="Paste notes here..."
                          className="w-full h-40 bg-slate-50 rounded-3xl p-6 border-none focus:ring-2 focus:ring-indigo/20 text-slate-700 resize-none font-medium"
                        />
                        <button 
                          onClick={handleUpload}
                          disabled={!uploadText.trim()}
                          className="w-full py-5 bg-indigo text-white rounded-full font-bold shadow-premium hover:bg-indigo/90 transition-all disabled:opacity-50"
                        >
                          Synthesize Now
                        </button>
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <div className="py-20 space-y-12">
                   <div className="relative w-32 h-32 mx-auto">
                      <motion.div 
                        animate={{ rotate: 360 }}
                        transition={{ repeat: Infinity, duration: 8, ease: "linear" }}
                        className="absolute inset-0 border-4 border-dashed border-indigo rounded-full"
                      />
                      <div className="absolute inset-4 bg-indigo/5 rounded-full flex items-center justify-center">
                        <Sparkles className="w-10 h-10 text-indigo animate-pulse" />
                      </div>
                   </div>
                   <div className="space-y-4">
                     <h3 className="text-3xl font-bold text-slate-900">
                        {uploadStatus === 'reading' ? 'Reading your input...' : uploadStatus === 'analyzing' ? 'Synthesizing knowledge...' : 'Finalizing workspace...'}
                     </h3>
                     <p className="text-slate-400 font-medium animate-pulse italic font-serif lowercase">Thinking digitally so you can learn naturally...</p>
                   </div>
                </div>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

function WorkspaceTab({ icon: Icon, label, active = false, onClick }: { icon: any, label: string, active?: boolean, onClick?: () => void }) {
  return (
    <button 
      onClick={onClick}
      className={cn(
        "w-full flex items-center gap-4 px-4 py-3 rounded-2xl transition-all duration-300 group",
        active ? "bg-white text-indigo shadow-soft" : "text-slate-400 hover:text-slate-900 hover:bg-white/50"
      )}
    >
       <Icon className={cn("w-5 h-5", active ? "text-indigo" : "text-slate-400 group-hover:text-slate-900")} />
       <span className={cn("text-sm font-bold", active ? "text-slate-900" : "")}>{label}</span>
       {active && <div className="ml-auto w-1.5 h-1.5 bg-indigo rounded-full" />}
    </button>
  );
}

