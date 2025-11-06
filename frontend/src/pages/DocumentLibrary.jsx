import { useEffect, useState } from 'react';
import {
  Folder,
  FolderOpen,
  FileText,
  Upload,
  Lock,
  Download,
  Trash2,
  ChevronRight,
  MessageSquare,
  Eye
} from 'lucide-react';
import { Button } from '../components/ui/button';
import { Card, CardContent } from '../components/ui/card';
import { Badge } from '../components/ui/badge';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '../components/ui/dialog';
import { useNavigate } from 'react-router-dom';
import {
  listDocCategories,
  createDocCategory,
  listDocuments as apiListDocuments,
  createDocument as apiCreateDocument,
  deleteDocument as apiDeleteDocument,
  getDocumentDownloadUrl,
  getDocumentText,
  uploadDocument as apiUploadDocument,
  API_ROOT,
} from '../lib/api';

const DocumentLibrary = () => {
  const navigate = useNavigate();
  const [documents, setDocuments] = useState([]);
  const [categories, setCategories] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [expandedCategories, setExpandedCategories] = useState([]);
  const [selectedDocuments, setSelectedDocuments] = useState([]);
  const [isDragging, setIsDragging] = useState(false);
  const [pendingFiles, setPendingFiles] = useState([]);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [rename, setRename] = useState('');
  const [renameError, setRenameError] = useState('');
  const [level1, setLevel1] = useState('');
  const [newLevel1, setNewLevel1] = useState('');
  const [vaultPromptOpen, setVaultPromptOpen] = useState(false);
  const [vaultPasswordInput, setVaultPasswordInput] = useState('');
  const [vaultMode, setVaultMode] = useState(''); // 'set' | 'unlock'
  const [vaultActionLabel, setVaultActionLabel] = useState('');
  const [vaultResolver, setVaultResolver] = useState(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [talkOpen, setTalkOpen] = useState(false);
  const [talkBusy, setTalkBusy] = useState(false);
  const [talkError, setTalkError] = useState('');
  const [talkResponse, setTalkResponse] = useState('');
  const [talkInput, setTalkInput] = useState('');
  const [talkDoc, setTalkDoc] = useState(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewTitle, setPreviewTitle] = useState('');
  const [previewUrl, setPreviewUrl] = useState('');
  const [previewText, setPreviewText] = useState('');
  const [previewLoading, setPreviewLoading] = useState(false);

  // Load from backend
  useEffect(() => {
    const load = async () => {
      try {
        const [catRes, docRes] = await Promise.all([
          listDocCategories(),
          apiListDocuments(),
        ]);
        const cats = (catRes.categories || []).map(c => ({ id: c.id, name: c.name }));
        setCategories(cats);
        setDocuments((docRes.documents || []).map(d => ({
          id: d.id,
          name: d.title,
          title: d.title,
          category: d.category_id || null,
          category_id: d.category_id || null,
          file_path: d.file_path || null,
          isPrivate: false,
          size: d.size || '',
          uploadDate: d.uploadedAt || new Date().toISOString(),
        })));
      } catch (e) {
        console.error('Failed to load library', e);
      }
    };
    load();
  }, []);

  const allowedExtensions = new Set(['.pdf', '.docx', '.pptx', '.txt', '.jpg', '.jpeg', '.png', '.csv', '.ics']);
  const getExt = (name) => {
    const i = name.lastIndexOf('.');
    return i >= 0 ? name.slice(i).toLowerCase() : '';
  };
  const filterFiles = (list) => Array.from(list || []).filter(f => allowedExtensions.has(getExt(f.name)));

  const openCategoryDialog = (fileOrFiles) => {
    const files = Array.isArray(fileOrFiles) ? fileOrFiles : [fileOrFiles];
    setPendingFiles(files);
    const first = files[0];
    setRename(first?.name || '');
    setRenameError('');
    setLevel1('');
    setNewLevel1('');
    setIsDialogOpen(true);
  };

  // Vault helpers
  const textToHashHex = async (text) => {
    const enc = new TextEncoder().encode(text);
    const digest = await crypto.subtle.digest('SHA-256', enc);
    const arr = Array.from(new Uint8Array(digest));
    return arr.map(b => b.toString(16).padStart(2, '0')).join('');
  };
  const ensureVaultAccess = async (actionLabel = '') => {
    const hash = localStorage.getItem('vaultPasswordHash');
    if (!hash) {
      setVaultMode('set');
      setVaultActionLabel(actionLabel);
      setVaultPasswordInput('');
      setVaultPromptOpen(true);
      return await new Promise((resolve) => setVaultResolver(() => resolve));
    } else {
      setVaultMode('unlock');
      setVaultActionLabel(actionLabel);
      setVaultPasswordInput('');
      setVaultPromptOpen(true);
      return await new Promise((resolve) => setVaultResolver(() => resolve));
    }
  };

  const toggleCategory = (categoryId) => {
    setExpandedCategories((prev) =>
      prev.includes(categoryId)
        ? prev.filter((id) => id !== categoryId)
        : [...prev, categoryId]
    );
  };

  const handleUpload = () => {
    // Fallback to system picker; after user picks, we open category dialog per file
    const input = document.createElement('input');
    input.type = 'file';
    input.multiple = true;
    input.accept = Array.from(allowedExtensions).join(',');
    input.onchange = () => {
      const files = input.files && Array.from(input.files);
      if (files && files.length) openCategoryDialog(filterFiles(files));
    };
    input.click();
  };

  const handleTakeToEdith = async (docId) => {
    const doc = documents.find(d => d.id === docId);
    if (!doc) return;
    if (doc.isPrivate) {
      const ok = await ensureVaultAccess('open file in Private Vault');
      if (!ok) return;
    }
    setTalkDoc(doc);
    setTalkInput('');
    setTalkResponse('');
    setTalkError('');
    setTalkOpen(true);
  };

  const onTalkSubmit = async () => {
    if (!talkDoc || !talkInput.trim()) return;
    setTalkBusy(true); setTalkError(''); setTalkResponse('');
    try {
      const res = await fetch('http://127.0.0.1:8000/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_message: talkInput,
          chat_history: [],
          active_doc_text: '',
          file_path: talkDoc.file_path || null,
          deep_research: false,
        })
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const reply = typeof data.reply === 'string' ? data.reply : JSON.stringify(data.reply);
      setTalkResponse(reply);
    } catch (e) {
      console.error(e);
      setTalkError('Could not reach E.D.I.T.H. Try again later.');
    } finally {
      setTalkBusy(false);
    }
  };

  const findCategoryById = (id) => categories.find(c => c.id === id) || null;
  const getFilteredDocuments = () => {
    if (!selectedCategory) return documents;
    return documents.filter((d) => (d.category || d.category_id) === selectedCategory);
  };

  const filteredDocuments = getFilteredDocuments();

  // Drag & Drop over whole page
  const onDrop = async (e) => {
    e.preventDefault(); e.stopPropagation();
    setIsDragging(false);
    const files = filterFiles(e.dataTransfer.files);
    if (files.length) openCategoryDialog(files);
  };
  const onDragOver = (e) => { e.preventDefault(); e.stopPropagation(); setIsDragging(true); };
  const onDragLeave = (e) => { e.preventDefault(); e.stopPropagation(); setIsDragging(false); };

  const genId = () => Math.random().toString(36).slice(2);
  const addCategoryIfNeeded = async (name) => {
    const exists = categories.find(c => c.name.toLowerCase() === name.toLowerCase());
    if (exists) return exists.id;
    const res = await createDocCategory(name);
    const cat = res.category;
    const next = [...categories, { id: cat.id, name: cat.name }];
    setCategories(next);
    return cat.id;
  };

  const resolveSelectedCategoryId = async () => {
    // Create new category if user typed it
    let l1 = level1;
    if (!l1 && newLevel1.trim()) l1 = await addCategoryIfNeeded(newLevel1.trim());
    return l1 || null;
  };

  const isVaultCategory = (catId) => {
    const cat = findCategoryById(catId);
    if (!cat) return false;
    return cat.name?.toLowerCase() === 'private vault';
  };

  const validateRename = (name, originalExt) => {
    if (!name || !name.trim()) return 'Name is required';
    if (name.length > 120) return 'Name is too long (max 120 characters)';
    if (/[\\/:*?"<>|]/.test(name)) return 'Name contains forbidden characters';
    const ext = getExt(name);
    if (!ext && originalExt) return `Keep the file extension ${originalExt}`;
    return '';
  };

  const onConfirmUpload = async () => {
    const catId = await resolveSelectedCategoryId();
    if (isVaultCategory(catId)) {
      const ok = await ensureVaultAccess('save file to Private Vault');
      if (!ok) return;
    }
    setUploadError('');
    if (!pendingFiles.length) return;
    const file = pendingFiles[0];
    const originalExt = getExt(file.name);
    const err = validateRename(rename, originalExt);
    if (err) { setRenameError(err); return; }
    setRenameError('');
    const finalName = getExt(rename) ? rename : (rename + originalExt);
    // Duplicate check within category (client-side only)
    const dupe = documents.some(d => (d.category || d.category_id) === catId && (d.name || d.title).toLowerCase() === finalName.toLowerCase());
    if (dupe) { setUploadError('A file with this name already exists in the selected category.'); return; }
    setIsUploading(true);
    try {
      const data = await apiUploadDocument(file, finalName);
      const newDoc = {
        // Temporary UI fields
        size: `${Math.ceil((file.size || 0)/1024)} KB`,
        uploadDate: new Date().toISOString(),
      };
      const created = await apiCreateDocument({ title: finalName, category_id: catId, file_path: data.file_path });
      const d = created.document;
      const uiDoc = {
        id: d.id,
        name: d.title,
        title: d.title,
        category: d.category_id,
        category_id: d.category_id,
        isPrivate: isVaultCategory(catId),
        file_path: d.file_path,
        ...newDoc,
      };
      const nextDocs = [uiDoc, ...documents];
      setDocuments(nextDocs);
      // advance queue
      const remaining = pendingFiles.slice(1);
      if (remaining.length) {
        setPendingFiles(remaining);
        const next = remaining[0];
        setRename(next.name || '');
      } else {
        setIsDialogOpen(false);
      }
    } catch (e) {
      console.error(e);
      setUploadError('Upload failed. Please retry.');
    } finally {
      setIsUploading(false);
    }
  };

  const onVaultSubmit = async () => {
    if (vaultMode === 'set') {
      if (vaultPasswordInput.trim().length < 4) return alert('Use at least 4 characters.');
      const hash = await textToHashHex(vaultPasswordInput.trim());
      localStorage.setItem('vaultPasswordHash', hash);
      setVaultPromptOpen(false);
      if (vaultResolver) vaultResolver(true);
    } else {
      const stored = localStorage.getItem('vaultPasswordHash');
      const hash = await textToHashHex(vaultPasswordInput.trim());
      if (stored && stored === hash) {
        setVaultPromptOpen(false);
        if (vaultResolver) vaultResolver(true);
      } else alert('Incorrect password');
    }
  };

  return (
    <div
      className="p-8 space-y-6"
      onDrop={onDrop}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
    >
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-white mb-1">Document Library</h1>
          <p className="text-white/60">Organize and manage your study materials</p>
        </div>
        <Button
          onClick={handleUpload}
          className="bg-gradient-to-r from-cyan-500 to-blue-500 hover:from-cyan-600 hover:to-blue-600 text-white"
        >
          <Upload size={18} className="mr-2" />
          Upload Document
        </Button>
      </div>

      {/* Main Content */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Category Sidebar */}
        <Card className="bg-[#111113]/50 backdrop-blur-xl border-white/10">
          <CardContent className="p-6">
            <h3 className="text-white font-semibold mb-4">Categories</h3>
            <div className="space-y-1">
              <button
                onClick={() => setSelectedCategory(null)}
                className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg transition-colors ${
                  selectedCategory === null
                    ? 'bg-cyan-500/20 text-cyan-400'
                    : 'text-white/60 hover:bg-white/5 hover:text-white'
                }`}
              >
                <FolderOpen size={18} />
                <span className="text-sm font-medium">All Documents</span>
                <span className="ml-auto text-xs">{documents.length}</span>
              </button>

              {categories.map((category) => (
                <div key={category.id}>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => toggleCategory(category.id)}
                      className="p-2 hover:bg-white/5 rounded transition-colors"
                    >
                      <ChevronRight
                        size={14}
                        className={`text-white/40 transition-transform ${
                          expandedCategories.includes(category.id) ? 'rotate-90' : ''
                        }`}
                      />
                    </button>
                    <button
                      onClick={() => setSelectedCategory(category.id)}
                      className={`flex-1 flex items-center gap-2 px-3 py-2 rounded-lg transition-colors ${
                        selectedCategory === category.id
                          ? 'bg-cyan-500/20 text-cyan-400'
                          : 'text-white/60 hover:bg-white/5 hover:text-white'
                      }`}
                    >
                      <Folder size={18} />
                      <span className="text-sm font-medium">{category.name}</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Documents Grid */}
        <div className="lg:col-span-3">
          {filteredDocuments.length === 0 ? (
            <Card className="bg-[#111113]/50 backdrop-blur-xl border-white/10">
              <CardContent className="p-12 text-center">
                <FileText size={48} className="mx-auto text-white/20 mb-4" />
                <h3 className="text-white font-semibold mb-2">No documents found</h3>
                <p className="text-white/60 text-sm mb-6">
                  Upload your first document to get started
                </p>
                <Button
                  onClick={handleUpload}
                  className="bg-gradient-to-r from-cyan-500 to-blue-500 hover:from-cyan-600 hover:to-blue-600 text-white"
                >
                  <Upload size={18} className="mr-2" />
                  Upload Document
                </Button>
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredDocuments.map((doc) => (
                <Card
                  key={doc.id}
                  className="bg-[#111113]/50 backdrop-blur-xl border-white/10 hover:border-white/20 transition-colors"
                >
                  <CardContent className="p-6">
                    <div className="flex items-start gap-4">
                      {/* Document Icon */}
                      <div className="p-3 bg-gradient-to-br from-cyan-500/20 to-blue-500/20 rounded-lg border border-cyan-500/20">
                        <FileText className="text-cyan-400" size={24} />
                      </div>

                      {/* Document Info */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2 mb-2">
                          <h4 className="font-semibold text-white text-sm truncate">
                            {doc.name}
                          </h4>
                          {doc.isPrivate && (
                            <Lock size={14} className="text-yellow-400 flex-shrink-0" />
                          )}
                        </div>
                        <div className="flex items-center gap-2 mb-3">
                          <Badge className="text-xs bg-white/5 text-white/60 border-white/10">
                            {doc.size}
                          </Badge>
                          <span className="text-xs text-white/40">
                            {new Date(doc.uploadDate).toLocaleDateString('en-US', {
                              month: 'short',
                              day: 'numeric'
                            })}
                          </span>
                        </div>

                        {/* Actions */}
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => handleTakeToEdith(doc.id)}
                            className="flex items-center gap-1 px-3 py-1.5 bg-gradient-to-r from-cyan-500/20 to-blue-500/20 hover:from-cyan-500/30 hover:to-blue-500/30 border border-cyan-500/30 rounded-md text-cyan-400 text-xs font-medium transition-colors"
                            aria-label="Talk to E.D.I.T.H."
                          >
                            <MessageSquare size={12} />
                            Take to EDITH
                          </button>
                          <button
                            onClick={async () => {
                              // Try text preview for any type; fallback to media preview when possible
                              setPreviewTitle(doc.name || doc.title);
                              setPreviewText('');
                              setPreviewUrl('');
                              setPreviewLoading(true);
                              try {
                                const ext = getExt(doc.name || doc.title);
                                // For images/pdf, try direct preview via /uploads URL
                                const basename = (doc.file_path || '').split(/[/\\\\]/).pop();
                                const uploadsUrl = basename ? `${API_ROOT}/uploads/${basename}` : '';
                                if (uploadsUrl && ['.jpg','.jpeg','.png','.pdf'].includes(ext)) {
                                  setPreviewUrl(uploadsUrl);
                                } else {
                                  const res = await getDocumentText(doc.id);
                                  setPreviewText(res.text || '');
                                }
                              } catch (e) {
                                setPreviewText('Preview unavailable. Try downloading the file.');
                              } finally {
                                setPreviewLoading(false);
                                setPreviewOpen(true);
                              }
                            }}
                            className="p-1.5 hover:bg-white/10 rounded text-white/60 hover:text-white transition-colors"
                            aria-label="Preview"
                          >
                            <Eye size={14} />
                          </button>
                          <a
                            href={getDocumentDownloadUrl(doc.id)}
                            className="p-1.5 hover:bg-white/10 rounded text-white/60 hover:text-white transition-colors"
                            aria-label="Download"
                          >
                            <Download size={14} />
                          </a>
                          <button
                            onClick={async () => {
                              if (!confirm('Delete this document?')) return;
                              try {
                                await apiDeleteDocument(doc.id);
                                setDocuments(prev => prev.filter(d => d.id !== doc.id));
                              } catch (e) {
                                alert('Failed to delete');
                              }
                            }}
                            className="p-1.5 hover:bg-red-500/20 rounded text-white/60 hover:text-red-400 transition-colors"
                            aria-label="Delete"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Drag overlay */}
      {isDragging && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-40 flex items-center justify-center pointer-events-none">
          <div className="px-6 py-4 rounded-xl border border-white/20 bg-white/10 text-white">Drop files to upload</div>
        </div>
      )}

      {/* Category selection dialog */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="bg-[#111113] border-white/10 text-white max-w-xl">
          <DialogHeader>
            <DialogTitle className="text-2xl font-bold">Save Document</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label className="text-white/80">File name</Label>
              <Input value={rename} onChange={(e) => { setRename(e.target.value); setRenameError(''); }} className="bg-white/5 border-white/10 text-white" aria-label="File name" />
              {renameError && <div className="text-xs text-red-400">{renameError}</div>}
              {uploadError && <div className="text-xs text-red-400">{uploadError}</div>}
              {pendingFiles.length > 1 && <div className="text-xs text-white/50">{pendingFiles.length} files in queue</div>}
            </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label className="text-white/80">Category</Label>
                  <select value={level1} onChange={(e)=>{ setLevel1(e.target.value); }} className="w-full bg-white/5 border border-white/10 rounded p-2 text-white/90" aria-label="Category">
                    <option value="">— Select —</option>
                    {categories.map((c)=> (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-2">
                  <Label className="text-white/80">Or create category</Label>
                  <Input placeholder="New category name" value={newLevel1} onChange={(e)=>setNewLevel1(e.target.value)} className="bg-white/5 border-white/10 text-white" aria-label="New category" />
                </div>
              </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={()=>setIsDialogOpen(false)} className="bg-white/5 border-white/10 text-white hover:bg-white/10">Cancel</Button>
            <Button onClick={onConfirmUpload} disabled={isUploading} className="bg-gradient-to-r from-cyan-500 to-blue-500 hover:from-cyan-600 hover:to-blue-600 text-white">{isUploading ? 'Uploading…' : 'Save'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Vault password prompt */}
      <Dialog open={vaultPromptOpen} onOpenChange={setVaultPromptOpen}>
        <DialogContent className="bg-[#111113] border-white/10 text-white max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold">{vaultMode === 'set' ? 'Set Vault Password' : 'Enter Vault Password'}</DialogTitle>
          </DialogHeader>
          {vaultActionLabel && <div className="text-xs text-white/60 mb-2">Action: {vaultActionLabel}</div>}
          <div className="space-y-3">
            <Input type="password" value={vaultPasswordInput} onChange={(e)=>setVaultPasswordInput(e.target.value)} placeholder="Password" className="bg-white/5 border-white/10 text-white" aria-label="Vault password" />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={()=>{ setVaultPromptOpen(false); if (vaultResolver) vaultResolver(false); }} className="bg-white/5 border-white/10 text-white hover:bg-white/10">Cancel</Button>
            <Button onClick={onVaultSubmit} className="bg-gradient-to-r from-cyan-500 to-blue-500 hover:from-cyan-600 hover:to-blue-600 text-white">Continue</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Preview Dialog */}
      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent className="bg-[#111113] border-white/10 text-white max-w-3xl h-[80vh]">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold">Preview: {previewTitle}</DialogTitle>
          </DialogHeader>
          <div className="flex-1 overflow-auto">
            {previewLoading ? (
              <div className="p-4 text-white/60">Loading preview…</div>
            ) : previewUrl ? (
              <iframe title="preview" src={previewUrl} className="w-full h-[60vh] bg-white" />
            ) : (
              <pre className="whitespace-pre-wrap text-sm p-4 bg-white/5 border border-white/10 rounded max-h-[60vh] overflow-auto">{previewText || 'No preview available.'}</pre>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={()=>setPreviewOpen(false)} className="bg-white/5 border-white/10 text-white hover:bg-white/10">Close</Button>
            <a href={talkDoc?.id ? getDocumentDownloadUrl(talkDoc.id) : '#'} className="hidden" />
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Talk to E.D.I.T.H. */}
      <Dialog open={talkOpen} onOpenChange={setTalkOpen}>
        <DialogContent className="bg-[#111113] border-white/10 text-white max-w-2xl">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold">Talk to E.D.I.T.H.</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="text-xs text-white/60">Document: {talkDoc?.name}</div>
            <Label className="text-white/80">Your question</Label>
            <Input value={talkInput} onChange={(e)=>setTalkInput(e.target.value)} placeholder="Ask about this document..." className="bg-white/5 border-white/10 text-white" />
            {talkError && <div className="text-xs text-red-400">{talkError}</div>}
            {talkResponse && (
              <div className="mt-2 p-3 bg-white/5 border border-white/10 rounded text-sm whitespace-pre-wrap">{talkResponse}</div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={()=>setTalkOpen(false)} className="bg-white/5 border-white/10 text-white hover:bg-white/10">Close</Button>
            <Button onClick={onTalkSubmit} disabled={talkBusy || !talkInput.trim()} className="bg-gradient-to-r from-cyan-500 to-blue-500 hover:from-cyan-600 hover:to-blue-600 text-white">{talkBusy ? 'Asking…' : 'Ask'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default DocumentLibrary;
