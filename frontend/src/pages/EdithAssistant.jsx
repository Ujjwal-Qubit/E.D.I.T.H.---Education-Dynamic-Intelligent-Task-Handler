import { useState, useRef, useEffect } from 'react';
import { mockUser } from '../mockData';
import { Send, Brain, Folder, ChevronDown, ChevronRight, FileText } from 'lucide-react';
import { Button } from '../components/ui/button';
import { Textarea } from '../components/ui/textarea';
import { Checkbox } from '../components/ui/checkbox';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '../components/ui/popover';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import ErrorBoundary from '../components/ErrorBoundary';
import { listDocCategories, listDocuments as apiListDocuments, getDocumentText } from '../lib/api';


const EdithAssistant = () => {
  const [messages, setMessages] = useState([]);
  const [inputMessage, setInputMessage] = useState('');
  const [isDeepReasoning, setIsDeepReasoning] = useState(false);
  const [selectedDocuments, setSelectedDocuments] = useState([]);
  const [isSending, setIsSending] = useState(false);
  const [expandedCategories, setExpandedCategories] = useState([]);
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadedFilePaths, setUploadedFilePaths] = useState([]);
  const [lastUploadedFilePath, setLastUploadedFilePath] = useState(null);
  const [docCategories, setDocCategories] = useState([]);
  const [docs, setDocs] = useState([]);
  const messagesEndRef = useRef(null);
  const folderInputRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  useEffect(() => {
    const load = async () => {
      try {
        const [cats, dres] = await Promise.all([listDocCategories(), apiListDocuments()]);
        setDocCategories(cats.categories || []);
        setDocs(dres.documents || []);
      } catch (e) {
        console.error('Failed to load docs', e);
      }
    };
    load();
  }, []);

  const canUseDeepReasoning = mockUser.deepReasoningUsed < mockUser.deepReasoningLimit;

  const handleSend = async () => {
    if (!inputMessage.trim()) return;

    try {
      setIsSending(true);
      const newUserMessage = {
        id: `msg${messages.length + 1}`,
        role: 'user',
        content: inputMessage,
        timestamp: new Date().toISOString(),
        usedDeepReasoning: isDeepReasoning
      };

      // Add user message to chat
      const updatedMessages = [...messages, newUserMessage];
      setMessages(updatedMessages);
      setInputMessage('');

      // Create chat history for API
      const chatHistory = updatedMessages.map(msg => ({
        role: msg.role,
        content: msg.content
      }));

      // Gather selected document text context (truncate to ~50k total)
      let activeDocText = '';
      if (selectedDocuments.length > 0) {
        try {
          const texts = await Promise.all(selectedDocuments.map(id => getDocumentText(id)));
          const parts = [];
          let total = 0;
          for (const t of texts) {
            const chunk = (t.text || '').slice(0, 15000);
            if (chunk) {
              parts.push(`\n\n===== Document ${t.id} =====\n` + chunk);
              total += chunk.length;
              if (total > 48000) break;
            }
          }
          activeDocText = parts.join('');
        } catch (e) {
          console.warn('Failed to fetch document text', e);
        }
      }

      // Send message to backend (include deep_research flag)
      const response = await fetch("http://127.0.0.1:8000/api/chat", {
        method: "POST",
        headers: { 
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          user_message: inputMessage,
          chat_history: chatHistory,
          active_doc_text: activeDocText,
          file_path: lastUploadedFilePath || null
          , deep_research: isDeepReasoning
        })
      });

      if (!response.ok) {
        // If the backend enforces a deep reasoning limit it may return 429
        if (response.status === 429) {
          // Mark deep reasoning as unavailable in the UI
          setIsDeepReasoning(false);
          // update mockUser usage to the limit so toggle becomes disabled
          mockUser.deepReasoningUsed = mockUser.deepReasoningLimit;
          const limitMsg = "Deep Reasoning limit reached for today.";
          // show a visible assistant message indicating the fallback
          const errorResponse = {
            id: `msg${messages.length + 2}`,
            role: "assistant",
            content: `${limitMsg} I'll continue with standard reasoning.`,
            timestamp: new Date().toISOString(),
            isError: true
          };
          setMessages(prev => [...prev, errorResponse]);
          setIsSending(false);
          return;
        }

        throw new Error(`HTTP error! status: ${response.status}`);
      }

      let data;
        try {
          data = await response.json();
        } catch (err) {
          console.error("Error parsing JSON:", err);
          throw new Error("Invalid response from server");
        }
        
        // If deep reasoning was used successfully, consume one usage
        if (isDeepReasoning) {
          mockUser.deepReasoningUsed = Math.min(mockUser.deepReasoningLimit, mockUser.deepReasoningUsed + 1);
        }

        // Normalize reply to a string so the UI and markdown renderer are safe
        let replyText = '';
        if (data && typeof data.reply === 'string') replyText = data.reply;
        else if (data && data.reply !== undefined) {
          try { replyText = JSON.stringify(data.reply); } catch { replyText = String(data.reply); }
        } else if (typeof data === 'string') replyText = data;
        else {
          try { replyText = JSON.stringify(data); } catch { replyText = String(data); }
        }
      
      const aiResponse = {
        id: `msg${messages.length + 2}`,
        role: "assistant",
         content: replyText,
        timestamp: new Date().toISOString(),
        usedDeepReasoning: isDeepReasoning
      };

      setMessages(messages => [...messages, aiResponse]);
    } catch (error) {
      console.error("Error sending message:", error);
      // Add error message to chat
      const errorResponse = {
        id: `msg${messages.length + 2}`,
        role: "assistant",
        content: "Sorry, I encountered an error while processing your message. Please try again.",
        timestamp: new Date().toISOString(),
        isError: true
      };
      setMessages(prev => [...prev, errorResponse]);
    } finally {
      setIsSending(false);
    }
  };

  // Drag & Drop + Folder Picker Upload
  const allowedExtensions = new Set(['.pdf', '.docx', '.pptx', '.txt', '.jpg', '.jpeg', '.png']);

  const getFileExtension = (name) => {
    const dot = name.lastIndexOf('.');
    return dot >= 0 ? name.slice(dot).toLowerCase() : '';
  };

  const filterSupportedFiles = (fileList) => {
    const files = Array.from(fileList || []);
    return files.filter((f) => allowedExtensions.has(getFileExtension(f.name)));
  };

  const uploadFilesToBackend = async (files) => {
    if (!files.length) return { uploaded: [], errors: [] };
    setIsUploading(true);
    const uploaded = [];
    const errors = [];
    for (const file of files) {
      try {
        const form = new FormData();
        form.append('file', file, file.name);
        const res = await fetch('http://127.0.0.1:8000/api/upload', {
          method: 'POST',
          body: form,
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        // Expecting { file_path: "..." }
        if (data && data.file_path) {
          uploaded.push({ name: file.name, file_path: data.file_path });
          setLastUploadedFilePath(data.file_path);
        } else {
          throw new Error('Invalid response');
        }
      } catch (e) {
        errors.push({ name: file.name, error: String(e) });
      }
    }
    setUploadedFilePaths((prev) => [...prev, ...uploaded.map(u => u.file_path)]);
    setIsUploading(false);

    if (uploaded.length) {
      const names = uploaded.map(u => `- ${u.name}`).join('\n');
      const infoMsg = {
        id: `msg${messages.length + 1}-upload`,
        role: 'assistant',
        content: `Uploaded files successfully:\n${names}\n\nThe most recent upload will be used as context for your next message.`,
        timestamp: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, infoMsg]);
    }
    if (errors.length) {
      const errNames = errors.map(e => `- ${e.name} (${e.error})`).join('\n');
      const errMsg = {
        id: `msg${messages.length + 2}-upload-error`,
        role: 'assistant',
        content: `Some files failed to upload:\n${errNames}`,
        timestamp: new Date().toISOString(),
        isError: true,
      };
      setMessages((prev) => [...prev, errMsg]);
    }
    return { uploaded, errors };
  };

  const onDrop = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    const files = filterSupportedFiles(e.dataTransfer.files);
    await uploadFilesToBackend(files);
  };

  const onDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const onDragLeave = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const onFolderPick = async (e) => {
    const files = filterSupportedFiles(e.target.files);
    await uploadFilesToBackend(files);
    // reset input to allow picking same folder again
    if (folderInputRef.current) folderInputRef.current.value = '';
  };

  const toggleCategory = (categoryId) => {
    setExpandedCategories((prev) =>
      prev.includes(categoryId)
        ? prev.filter((id) => id !== categoryId)
        : [...prev, categoryId]
    );
  };

  const handleDocumentSelect = (docId) => {
    setSelectedDocuments((prev) =>
      prev.includes(docId) ? prev.filter((id) => id !== docId) : [...prev, docId]
    );
  };

  const formatTime = (timestamp) => {
    const date = new Date(timestamp);
    return date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
  };

  // Ensure we always pass a string to the markdown renderer to avoid runtime errors
  const renderContent = (content) => {
    if (content === null || content === undefined) return '';
    if (typeof content === 'string') return content;
    try {
      return JSON.stringify(content);
    } catch (e) {
      return String(content);
    }
  };

  return (
    <ErrorBoundary>
      <div className="flex h-full bg-[#0A0A0B]">
        {/* Chat Area */}
        <div className="flex-1 flex flex-col">
        {/* Header */}
        <div className="p-6 border-b border-white/10 bg-[#111113]/50 backdrop-blur-xl">
          <h1 className="text-2xl font-bold text-white mb-1">E.D.I.T.H. Assistant</h1>
          <p className="text-white/60 text-sm">Your AI-powered study companion</p>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {messages.length === 0 ? (
            // 👇 Empty State UI (shows when no chat yet)
            <div className="flex flex-col items-center justify-center h-full text-white/70 text-center space-y-4">
              <h2 className="text-2xl font-semibold text-white mb-2">Meet E.D.I.T.H.</h2>
              <p className="max-w-md text-sm text-white/60">
                Your AI-powered academic assistant — ready to help you study smarter, stay organized, and boost productivity.
              </p>
              <ul className="text-sm text-white/70 space-y-2 text-left max-w-md">
                <li>• Answer academic questions and explain complex topics</li>
                <li>• Summarize notes, and research papers</li>
                <li>• Create study plans, flashcards, and practice questions</li>
                <li>• Track assignments, exams, and manage your calendar</li>
                <li>• Generate reports, essays, and presentations</li>
                <li>• Organize and analyze your uploaded documents</li>
                <li>• Support productivity with focus tools and insights</li>
                <li>• Supports multiple document formats (.pdf, .docx, .pptx, .txt, .jpg, .png)</li>
              </ul>
              <p className="text-sm text-white/50 mt-6 italic">
                Type a message below to get started ✨
              </p>
            </div>
          ) : (
            <>
              {messages.map((message) => (
                <div
                  key={message.id}
                  className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[80%] rounded-2xl p-4 ${
                      message.role === 'user'
                        ? 'bg-gradient-to-r from-cyan-500 to-blue-500 text-white'
                        : 'bg-[#111113]/80 backdrop-blur-xl border border-white/10 text-white'
                    }`}
                  >
                    {message.usedDeepReasoning && (
                      <div className="flex items-center gap-2 mb-2 text-xs opacity-80">
                        <Brain size={12} />
                        <span>Deep Reasoning</span>
                      </div>
                    )}
                    <div className="markdown-content text-sm leading-relaxed">
                      <ReactMarkdown remarkPlugins={[remarkGfm]}> 
                        {renderContent(message.content)}
                      </ReactMarkdown>
                    </div>
                    <p
                      className={`text-xs mt-2 ${
                        message.role === 'user' ? 'text-white/70' : 'text-white/40'
                      }`}
                    >
                      {formatTime(message.timestamp)}
                    </p>
                  </div>
                </div>
              ))}
              {isSending && (
                <div className="flex justify-start">
                  <div className="bg-[#111113]/80 backdrop-blur-xl border border-white/10 rounded-2xl p-4">
                    <div className="flex gap-2">
                      <div className="w-2 h-2 bg-cyan-400 rounded-full animate-bounce"></div>
                      <div
                        className="w-2 h-2 bg-cyan-400 rounded-full animate-bounce"
                        style={{ animationDelay: '0.1s' }}
                      ></div>
                      <div
                        className="w-2 h-2 bg-cyan-400 rounded-full animate-bounce"
                        style={{ animationDelay: '0.2s' }}
                      ></div>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
          <div ref={messagesEndRef} />
        </div>


        {/* Upload / Drag-Drop Area */}
        <div
          onDrop={onDrop}
          onDragOver={onDragOver}
          onDragLeave={onDragLeave}
          className={`mx-6 mt-4 rounded-xl border text-white/70 transition-colors ${
            isDragging ? 'border-cyan-400 bg-cyan-400/10' : 'border-white/10 bg-white/5'
          }`}
        >
          <div className="p-4 flex items-center justify-between gap-3">
            <div className="text-sm">
              <div className="font-medium text-white">Drag & drop files or folders</div>
              <div className="text-white/50">
                Supports .pdf, .docx, .pptx, .txt, .jpg, .png
                {isUploading && <span className="ml-2 text-cyan-400">Uploading...</span>}
              </div>
            </div>
            <div>
              <input
                ref={folderInputRef}
                type="file"
                webkitdirectory=""
                directory=""
                multiple
                onChange={onFolderPick}
                className="hidden"
              />
              <Button
                variant="outline"
                onClick={() => folderInputRef.current?.click()}
                className="bg-white/5 text-white/60 hover:bg-white/10 border-white/10"
              >
                Choose Folder
              </Button>
            </div>
          </div>
        </div>

        {/* Input Area */}
        <div className="p-6 border-t border-white/10 bg-[#111113]/50 backdrop-blur-xl">
          <div className="flex gap-3 mb-3">
            {/* Deep Reasoning Toggle */}
            <div className="relative group">
              <button
                onClick={() => canUseDeepReasoning && setIsDeepReasoning(!isDeepReasoning)}
                disabled={!canUseDeepReasoning}
                className={`px-4 py-2 rounded-lg font-medium text-sm transition-all duration-200 ${
                  isDeepReasoning
                    ? 'bg-gradient-to-r from-purple-500 to-pink-500 text-white shadow-lg shadow-purple-500/20'
                    : canUseDeepReasoning
                    ? 'bg-white/5 text-white/60 hover:bg-white/10 border border-white/10'
                    : 'bg-white/5 text-white/30 cursor-not-allowed border border-white/10'
                }`}
              >
                <div className="flex items-center gap-2">
                  <Brain size={16} />
                  <span>Deep Reasoning</span>
                  {canUseDeepReasoning && (
                    <span className="text-xs">({mockUser.deepReasoningLimit - mockUser.deepReasoningUsed} left)</span>
                  )}
                </div>
              </button>
              <div className="absolute bottom-full left-0 mb-2 hidden group-hover:block w-64 p-3 bg-[#1a1a1c] rounded-lg border border-white/10 text-xs text-white/80 shadow-xl z-10">
                Deep reasoning mode for complex tasks, coding, and high accuracy. Limited to 5 uses per day.
              </div>
            </div>

            {/* Document Selector */}
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  className="bg-white/5 text-white/60 hover:bg-white/10 border-white/10"
                >
                  <Folder size={16} className="mr-2" />
                  Documents {selectedDocuments.length > 0 && `(${selectedDocuments.length})`}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-80 bg-[#1a1a1c] border-white/10 text-white p-4">
                <h3 className="font-semibold mb-3">Select Documents for Context</h3>
                <div className="space-y-2 max-h-96 overflow-y-auto">
                  {docCategories.map((category) => (
                    <div key={category.id}>
                      <button
                        onClick={() => toggleCategory(category.id)}
                        className="flex items-center gap-2 w-full text-left p-2 hover:bg-white/5 rounded transition-colors"
                      >
                        {expandedCategories.includes(category.id) ? (
                          <ChevronDown size={16} />
                        ) : (
                          <ChevronRight size={16} />
                        )}
                        <Folder size={16} className="text-cyan-400" />
                        <span className="text-sm">{category.name}</span>
                      </button>
                      {expandedCategories.includes(category.id) && (
                        <div className="ml-8 space-y-1 mt-1">
                          {docs
                            .filter((doc) => doc.category_id === category.id)
                            .map((doc) => (
                              <label
                                key={doc.id}
                                className="flex items-center gap-2 p-2 hover:bg-white/5 rounded cursor-pointer"
                              >
                                <Checkbox
                                  checked={selectedDocuments.includes(doc.id)}
                                  onCheckedChange={() => handleDocumentSelect(doc.id)}
                                />
                                <FileText size={14} className="text-white/40" />
                                <span className="text-xs text-white/80">{doc.title}</span>
                              </label>
                            ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </PopoverContent>
            </Popover>
          </div>

          <div className="flex gap-3">
            <Textarea
              value={inputMessage}
              onChange={(e) => setInputMessage(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
              placeholder="Ask EDITH anything..."
              className="flex-1 bg-white/5 border-white/10 text-white placeholder:text-white/40 resize-none min-h-[60px]"
            />
            <Button
              onClick={handleSend}
              disabled={!inputMessage.trim() || isSending}
              className="bg-gradient-to-r from-cyan-500 to-blue-500 hover:from-cyan-600 hover:to-blue-600 text-white px-6"
            >
              <Send size={20} />
            </Button>
          </div>
        </div>
        </div>
      </div>
    </ErrorBoundary>
  );
};

export default EdithAssistant;
