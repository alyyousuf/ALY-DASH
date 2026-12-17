import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Code2, List, ExternalLink, RefreshCw, Maximize, Minimize, Image as ImageIcon, Plus, X, Languages, Loader2 } from 'lucide-react';
import JSZip from 'jszip';
import { useLanguage } from '../LanguageContext';
import { injectGeminiApiIntoHtml } from '../utils/gemini';

// --- Code Editor ---
export function CodeEditor({ content, onSave, isFullscreen, onToggleFullscreen }: { content: string, onSave: (c: string) => void, isFullscreen: boolean, onToggleFullscreen: () => void }) {
  const { t } = useLanguage();
  const [localContent, setLocalContent] = useState(content);
  const [showSourceModal, setShowSourceModal] = useState(false);

  const handleSourceChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const val = e.target.value;
    setLocalContent(val);
    onSave(val);
  };

  const handleSaveModal = () => {
    onSave(localContent);
    setShowSourceModal(false);
  };

  return (
    <div className="flex flex-col h-full relative group">
      <div className="absolute top-4 right-4 z-50 flex items-center gap-1 p-1 bg-slate-900/60 backdrop-blur-md text-white rounded-lg shadow-lg border border-white/10 opacity-40 hover:opacity-100 transition-opacity">
        <button onClick={() => setShowSourceModal(true)} className="p-2 hover:bg-white/20 rounded-md transition-colors" title={t('sourceCode')}>
          <Code2 className="w-4 h-4" />
        </button>
        <button onClick={onToggleFullscreen} className="p-2 hover:bg-white/20 rounded-md transition-colors" title={t('fullscreen')}>
          {isFullscreen ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}
        </button>
      </div>

      <div className="flex-1 bg-white relative">
        <iframe
          srcDoc={injectGeminiApiIntoHtml(localContent)}
          className="w-full h-full border-none absolute inset-0 bg-white"
          title="preview"
          sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-downloads allow-modals"
        />
      </div>

      {showSourceModal && (
        <div className="fixed inset-0 bg-primary-dark/80 z-[100] flex items-center justify-center p-4 backdrop-blur-sm" onClick={() => setShowSourceModal(false)}>
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-4xl flex flex-col overflow-hidden border border-slate-200 h-[80vh]" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between p-3 border-b border-slate-200 bg-slate-50">
              <div className="flex items-center gap-4">
                <h3 className="text-primary font-bold flex items-center gap-2"><Code2 className="w-5 h-5"/> {t('sourceCode')}</h3>
              </div>
              <button onClick={() => setShowSourceModal(false)} className="text-slate-400 hover:text-primary"><X className="w-5 h-5"/></button>
            </div>
            <div className="flex-1 relative bg-slate-900 flex flex-col">
              <textarea 
                value={localContent} 
                onChange={handleSourceChange}
                className="flex-1 w-full bg-transparent text-emerald-400 p-4 font-mono text-sm focus:outline-none resize-none" 
                dir="ltr" 
                spellCheck={false}
              />
              <div className="p-4 border-t border-slate-800 flex justify-end gap-2 bg-slate-900/50">
                <button onClick={() => { navigator.clipboard.writeText(localContent); alert(t('copied')); }} className="bg-slate-800 text-white px-4 py-2 rounded shadow-lg text-sm font-bold hover:bg-slate-700 transition-colors">{t('copyCode')}</button>
                <button onClick={handleSaveModal} className="bg-emerald-600 text-white px-5 py-2 rounded shadow-lg text-sm font-bold hover:bg-emerald-500 transition-colors">حفظ التعديلات</button>
                <button onClick={() => setShowSourceModal(false)} className="bg-secondary text-primary px-6 py-2 rounded shadow-lg text-sm font-bold hover:bg-secondary-light transition-colors">{t('close')}</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// --- Notes Editor ---
interface NoteTab { id: string; title: string; html: string; }

export function NotesEditor({ content, onSave, isFullscreen, onToggleFullscreen }: { content: string, onSave: (c: string) => void, isFullscreen: boolean, onToggleFullscreen: () => void }) {
  const { t } = useLanguage();
  const [tabs, setTabs] = useState<NoteTab[]>(() => {
    try { const parsed = JSON.parse(content); return Array.isArray(parsed) && parsed.length > 0 ? parsed : [{ id: '1', title: 'مقدمة', html: content }]; } 
    catch { return [{ id: '1', title: 'مقدمة', html: content }]; }
  });
  const [activeTabId, setActiveTabId] = useState(tabs[0]?.id);
  const [bgColor, setBgColor] = useState('#0d1f1f');
  const [textColor, setTextColor] = useState('#ffffff');
  const editorRef = useRef<HTMLDivElement>(null);

  const updateTabsAndSave = (updater: (prev: NoteTab[]) => NoteTab[]) => {
    setTabs(prev => {
      const next = updater(prev);
      onSave(JSON.stringify(next));
      return next;
    });
  };

  const activeTab = tabs.find(t => t.id === activeTabId);

  useEffect(() => {
    if (editorRef.current && activeTab && editorRef.current.innerHTML !== activeTab.html) {
      editorRef.current.innerHTML = activeTab.html;
    }
  }, [activeTabId, activeTab]);

  const handleInput = () => {
    if (editorRef.current) {
      const html = editorRef.current.innerHTML;
      updateTabsAndSave(prev => prev.map(t => t.id === activeTabId ? { ...t, html } : t));
    }
  };

  const switchTab = (newId: string) => {
    if (editorRef.current && activeTabId) {
      const html = editorRef.current.innerHTML;
      updateTabsAndSave(prev => prev.map(t => t.id === activeTabId ? { ...t, html } : t));
    }
    setActiveTabId(newId);
  };

  const exec = (cmd: string, val?: string) => { document.execCommand(cmd, false, val); editorRef.current?.focus(); handleInput(); };

  const handlePaste = (e: React.ClipboardEvent) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (let i = 0; i < items.length; i++) {
      if (items[i].type.indexOf('image') !== -1) {
        e.preventDefault();
        const blob = items[i].getAsFile();
        if (blob) {
          const reader = new FileReader();
          reader.onload = (event) => { document.execCommand('insertImage', false, event.target?.result as string); };
          reader.readAsDataURL(blob);
        }
      }
    }
  };

  const handleTranslateSelection = async () => {
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0) return;
    const text = selection.toString();
    if (!text.trim()) {
      alert(t('selectTextFirst'));
      return;
    }
    
    const isArabic = /[\u0600-\u06FF]/.test(text);
    const fromLang = isArabic ? 'ar' : 'en';
    const toLang = isArabic ? 'en' : 'ar';

    try {
      const res = await fetch('/api/translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, from: fromLang, to: toLang })
      });
      const data = await res.json();
      if (data.translatedText) {
        document.execCommand('insertText', false, data.translatedText);
        handleInput();
      } else {
        alert(t('translationError'));
      }
    } catch {
      alert(t('translationFailed'));
    }
  };

  const addTab = () => {
    const newTab = { id: Date.now().toString(), title: t('newTab'), html: `<h2 style="color:#03A678;">${t('newTab')}</h2><p>${t('startTyping')}</p>` };
    updateTabsAndSave(prev => [...prev, newTab]);
    setActiveTabId(newTab.id);
  };

  const deleteNoteTab = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    if (tabs.length === 1) return alert(t('lastTabError'));
    if (confirm(t('deleteTabConfirm'))) {
      updateTabsAndSave(prev => {
        const newTabs = prev.filter(t => t.id !== id);
        if (activeTabId === id && newTabs.length > 0) setActiveTabId(newTabs[0].id);
        return newTabs;
      });
    }
  };

  return (
    <div className="flex flex-col h-full bg-slate-900 w-full relative overflow-hidden" style={{ direction: 'rtl' }}>
      {isFullscreen && (
        <button onClick={onToggleFullscreen} className="absolute top-4 left-4 z-50 p-2 bg-slate-800 text-slate-300 rounded-full hover:bg-slate-700 transition-colors shadow-sm" title={t('exitFullscreen')}>
          <Minimize className="w-4 h-4" />
        </button>
      )}

      {!isFullscreen && (
        <>
          <div className="flex bg-slate-950 p-2 gap-1 overflow-x-auto border-b border-slate-800 custom-scrollbar items-end h-12">
            {tabs.map(t => (
              <div key={t.id} onClick={() => switchTab(t.id)} className={`group flex items-center gap-2 px-4 py-2 rounded-t-lg cursor-pointer transition-all ${activeTabId === t.id ? 'bg-slate-800 text-white font-bold border-b-2 border-emerald-500 shadow-sm' : 'bg-slate-900 text-slate-400 hover:bg-slate-800/80 hover:text-slate-200'}`}>
                {activeTabId === t.id ? (
                  <input type="text" value={t.title} onChange={e => updateTabsAndSave(prev => prev.map(pt => pt.id === t.id ? { ...pt, title: e.target.value } : pt))} className="bg-transparent border-none focus:outline-none w-24 text-sm font-bold text-white placeholder-slate-500" />
                ) : ( <span className="text-sm">{t.title}</span> )}
                {tabs.length > 1 && (
                  <button onClick={(e) => deleteNoteTab(e, t.id)} className="opacity-0 group-hover:opacity-100 text-slate-500 hover:text-red-400 transition-colors"><X className="w-3.5 h-3.5" /></button>
                )}
              </div>
            ))}
            <button onClick={addTab} className="px-3 py-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors flex items-center justify-center ml-2 mb-0.5"><Plus className="w-4 h-4" /></button>
            <div className="mr-auto flex items-center mb-0.5">
              <button onClick={onToggleFullscreen} className="p-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors" title={t('fullscreen')}><Maximize className="w-4 h-4" /></button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 p-2 border-b border-slate-800 bg-slate-900 sticky top-0 z-10 text-slate-300">
            <button onClick={() => exec('bold')} className="p-1.5 hover:bg-slate-800 hover:text-white rounded transition-colors font-bold w-8 h-8 flex items-center justify-center">B</button>
            <button onClick={() => exec('italic')} className="p-1.5 hover:bg-slate-800 hover:text-white rounded transition-colors italic font-serif w-8 h-8 flex items-center justify-center">I</button>
            <button onClick={() => exec('underline')} className="p-1.5 hover:bg-slate-800 hover:text-white rounded transition-colors underline w-8 h-8 flex items-center justify-center">U</button>
            <button onClick={() => exec('strikeThrough')} className="p-1.5 hover:bg-slate-800 hover:text-white rounded transition-colors line-through w-8 h-8 flex items-center justify-center">S</button>
            
            <div className="w-px h-5 bg-slate-700 mx-1"></div>
            
            <button onClick={() => exec('formatBlock', 'H1')} className="p-1.5 hover:bg-slate-800 hover:text-white rounded transition-colors text-xs font-bold px-2">H1</button>
            <button onClick={() => exec('formatBlock', 'H2')} className="p-1.5 hover:bg-slate-800 hover:text-white rounded transition-colors text-xs font-bold px-2">H2</button>
            <button onClick={() => exec('formatBlock', 'H3')} className="p-1.5 hover:bg-slate-800 hover:text-white rounded transition-colors text-xs font-bold px-2">H3</button>
            <button onClick={() => exec('formatBlock', 'P')} className="p-1.5 hover:bg-slate-800 hover:text-white rounded transition-colors text-xs font-bold px-2">P</button>
            
            <div className="w-px h-5 bg-slate-700 mx-1"></div>
            
            <button onClick={() => exec('insertUnorderedList')} className="p-1.5 hover:bg-slate-800 hover:text-white rounded transition-colors"><List className="w-4 h-4" /></button>
            
            <div className="w-px h-5 bg-slate-700 mx-1"></div>
            
            <button onClick={() => exec('justifyRight')} className="p-1.5 hover:bg-slate-800 hover:text-white rounded transition-colors text-xs px-2">{t('right')}</button>
            <button onClick={() => exec('justifyCenter')} className="p-1.5 hover:bg-slate-800 hover:text-white rounded transition-colors text-xs px-2">{t('center')}</button>
            <button onClick={() => exec('justifyLeft')} className="p-1.5 hover:bg-slate-800 hover:text-white rounded transition-colors text-xs px-2">{t('left')}</button>
            
            <div className="w-px h-5 bg-slate-700 mx-1"></div>
            
            <button onClick={() => { const url = prompt(t('theLink')); if(url) exec('createLink', url); }} className="p-1.5 hover:bg-slate-800 hover:text-white rounded transition-colors flex items-center gap-1 text-xs px-2"><ExternalLink className="w-3.5 h-3.5" /> {t('textLink')}</button>
            <button onClick={() => { const url = prompt(t('theImageLink')); if(url) exec('insertImage', url); }} className="p-1.5 hover:bg-slate-800 hover:text-white rounded transition-colors flex items-center gap-1 text-xs px-2"><ImageIcon className="w-3.5 h-3.5" /> {t('imageLink')}</button>
            <button onClick={() => exec('insertHorizontalRule')} className="p-1.5 hover:bg-slate-800 hover:text-white rounded transition-colors text-xs px-2">ـــ</button>

            <div className="w-px h-5 bg-slate-700 mx-1"></div>
            
            <button onClick={handleTranslateSelection} className="p-1.5 hover:bg-slate-800 hover:text-white rounded transition-colors flex items-center gap-1 text-xs px-2 text-purple-400" title={t('translate')}><Languages className="w-3.5 h-3.5" /> {t('translate')}</button>

            <div className="w-px h-5 bg-slate-700 mx-1"></div>
            
            <div className="flex items-center gap-1">
              <span className="text-[10px] text-slate-500">{t('text')}</span>
              <input type="color" value={textColor} onChange={e => { setTextColor(e.target.value); exec('foreColor', e.target.value); }} className="w-5 h-5 rounded cursor-pointer border-0 p-0 bg-transparent" />
            </div>
            
            <div className="flex items-center gap-1 ml-2">
              <span className="text-[10px] text-slate-500">{t('background')}</span>
              <input type="color" value={bgColor} onChange={e => setBgColor(e.target.value)} className="w-5 h-5 rounded cursor-pointer border-0 p-0 bg-transparent" />
            </div>

            <div className="w-px h-5 bg-slate-700 mx-1"></div>

            <select onChange={e => exec('fontSize', e.target.value)} className="bg-slate-800 border border-slate-700 text-slate-300 text-xs rounded px-2 py-1 focus:outline-none focus:border-emerald-500">
              <option value="1">{t('verySmall')}</option>
              <option value="2">{t('small')}</option>
              <option value="3" defaultValue="3">{t('normal')}</option>
              <option value="4">{t('medium')}</option>
              <option value="5">{t('large')}</option>
              <option value="6">{t('veryLarge')}</option>
              <option value="7">{t('huge')}</option>
            </select>
          </div>
        </>
      )}

      <div className="flex-1 overflow-y-auto custom-scrollbar" style={{ backgroundColor: bgColor }}>
        <div 
          ref={editorRef}
          contentEditable
          onInput={handleInput}
          onBlur={handleInput}
          onPaste={handlePaste}
          className={`min-h-full p-8 md:p-12 focus:outline-none prose prose-invert max-w-none leading-relaxed ${isFullscreen ? 'pt-16' : ''}`}
          style={{ color: textColor, fontFamily: 'Cairo, sans-serif' }}
          dir="auto"
        />
      </div>
    </div>
  );
}

// --- Link Viewer (Chrome-like Tabs) ---
interface LinkTab { id: string; title: string; url: string; }

export function LinkViewer({ content, onSave, isFullscreen, onToggleFullscreen }: { content: string, onSave: (c: string) => void, isUnlocked: boolean, isFullscreen: boolean, onToggleFullscreen: () => void }) {
  const { t } = useLanguage();
  const [tabs, setTabs] = useState<LinkTab[]>(() => {
    try { const parsed = JSON.parse(content); return Array.isArray(parsed) && parsed.length > 0 ? parsed : [{ id: '1', title: t('tab1'), url: content || '' }]; } 
    catch { return [{ id: '1', title: t('tab1'), url: content || '' }]; }
  });
  const [activeTabId, setActiveTabId] = useState(tabs[0]?.id);
  const activeTab = tabs.find(t => t.id === activeTabId);
  const [inputUrl, setInputUrl] = useState(() => tabs[0]?.url || '');

  const updateTabsAndSave = useCallback((updater: (prev: LinkTab[]) => LinkTab[]) => {
    setTabs(prev => {
      const next = updater(prev);
      onSave(JSON.stringify(next));
      return next;
    });
  }, [onSave]);

  const selectTab = (t: LinkTab) => {
    setActiveTabId(t.id);
    setInputUrl(t.url || '');
  };

  const handleLoad = (e: React.FormEvent) => {
    e.preventDefault();
    let finalUrl = inputUrl;
    if (finalUrl && !finalUrl.startsWith('http://') && !finalUrl.startsWith('https://')) {
      finalUrl = 'https://' + finalUrl;
    }
    updateTabsAndSave(prev => prev.map(t => t.id === activeTabId ? { ...t, url: finalUrl, title: finalUrl.replace(/^https?:\/\//, '').split('/')[0] || 'New Site' } : t));
  };

  const addTab = () => {
    const newTab = { id: Date.now().toString(), title: t('newTab'), url: '' };
    updateTabsAndSave(prev => [...prev, newTab]);
    setActiveTabId(newTab.id);
    setInputUrl('');
  };

  const deleteTab = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    if (tabs.length === 1) return;
    updateTabsAndSave(prev => {
      const newTabs = prev.filter(t => t.id !== id);
      if (activeTabId === id && newTabs.length > 0) {
        setActiveTabId(newTabs[0].id);
        setInputUrl(newTabs[0].url || '');
      }
      return newTabs;
    });
  };

  useEffect(() => {
    const handleMessage = (e: MessageEvent) => {
      if (e.data?.type === 'open_new_link_tab' && e.data.url) {
        const newTab = { 
          id: Date.now().toString(), 
          title: e.data.url.replace(/^https?:\/\//, '').split('/')[0] || 'New Site', 
          url: e.data.url 
        };
        updateTabsAndSave(prev => [...prev, newTab]);
        setActiveTabId(newTab.id);
        setInputUrl(newTab.url);
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [updateTabsAndSave]);

  const proxyUrl = activeTab?.url ? `/api/proxy?url=${encodeURIComponent(activeTab.url)}` : '';

  return (
    <div className="flex flex-col h-full bg-slate-100 relative">
      {isFullscreen && (
        <button onClick={onToggleFullscreen} className="absolute top-4 right-4 z-50 p-2 bg-slate-800/50 text-white rounded-full hover:bg-slate-800 backdrop-blur transition-colors shadow-lg" title={t('exitFullscreen')}>
          <Minimize className="w-4 h-4" />
        </button>
      )}

      {!isFullscreen && (
        <div className="flex bg-slate-200 p-1.5 gap-1 overflow-x-auto custom-scrollbar">
          {tabs.map(t => (
            <div key={t.id} onClick={() => selectTab(t)} className={`group flex items-center gap-2 px-3 py-1.5 rounded-md cursor-pointer transition-colors min-w-[120px] max-w-[200px] border border-transparent ${activeTabId === t.id ? 'bg-white shadow-sm border-slate-300 text-primary' : 'hover:bg-slate-300 text-slate-600'}`}>
              <div className="w-3 h-3 rounded-full bg-slate-200 shrink-0 flex items-center justify-center"><ExternalLink className="w-2 h-2 text-slate-400" /></div>
              <span className="text-xs truncate flex-1" dir="ltr">{t.title}</span>
              {tabs.length > 1 && (
                <button onClick={(e) => deleteTab(e, t.id)} className="opacity-0 group-hover:opacity-100 p-0.5 rounded-full hover:bg-slate-200 text-slate-400 hover:text-red-500 shrink-0"><X className="w-3 h-3" /></button>
              )}
            </div>
          ))}
          <button onClick={addTab} className="p-1.5 text-slate-500 hover:bg-slate-300 rounded-md transition-colors shrink-0"><Plus className="w-4 h-4" /></button>
          <div className="mr-auto flex items-center">
            <button onClick={onToggleFullscreen} className="p-1.5 text-slate-500 hover:text-primary rounded hover:bg-slate-300 transition-colors" title={t('fullscreen')}><Maximize className="w-4 h-4" /></button>
          </div>
        </div>
      )}

      {!isFullscreen && (
        <form onSubmit={handleLoad} className="flex items-center gap-2 p-2 bg-white border-b border-slate-200 shadow-sm z-10">
          <input
            type="text"
            value={inputUrl}
            onChange={e => setInputUrl(e.target.value)}
            placeholder={t('linkPlaceholder')}
            className="flex-1 bg-slate-100 border border-slate-200 rounded-full px-4 py-1.5 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-secondary/50 focus:border-secondary transition-all text-left"
            dir="ltr"
          />
          <button type="submit" className="p-1.5 bg-slate-100 text-slate-600 rounded-full hover:bg-slate-200 transition-colors" title={t('refresh')}><RefreshCw className="w-4 h-4" /></button>
          {activeTab?.url && (
            <a href={activeTab.url} target="_blank" rel="noopener noreferrer" className="p-1.5 bg-slate-100 text-slate-600 rounded-full hover:bg-slate-200 transition-colors" title={t('openNewWindow')}><ExternalLink className="w-4 h-4" /></a>
          )}
        </form>
      )}

      <div className="flex-1 relative bg-white">
        {proxyUrl ? (
          <iframe src={proxyUrl} className="w-full h-full border-none absolute inset-0 bg-white" title="link-viewer" sandbox="allow-scripts allow-same-origin allow-forms allow-popups" />
        ) : (
          <div className="flex h-full items-center justify-center text-slate-400 text-sm">{t('enterLink')}</div>
        )}
      </div>
    </div>
  );
}

// --- Translation Viewer ---
export function TranslationViewer({ content, onSave, isFullscreen, onToggleFullscreen }: { content: string, onSave: (c: string) => void, isFullscreen: boolean, onToggleFullscreen: () => void }) {
  const { t } = useLanguage();
  const [source, setSource] = useState(content || '');
  const [translated, setTranslated] = useState('');
  const [loading, setLoading] = useState(false);
  const [fromLang, setFromLang] = useState('ar');
  const [toLang, setToLang] = useState('en');

  const handleTranslate = async () => {
    if (!source.trim()) return;
    setLoading(true);
    try {
      const res = await fetch('/api/translate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: source, from: fromLang, to: toLang }) });
      const data = await res.json();
      if (data.translatedText) { setTranslated(data.translatedText); onSave(source); }
    } catch { alert(t('translationError')); } finally { setLoading(false); }
  };

  return (
    <div className="flex flex-col h-full bg-slate-50 relative">
      {isFullscreen && (
        <button onClick={onToggleFullscreen} className="absolute top-4 right-4 z-50 p-2 bg-slate-200 text-slate-600 rounded-full hover:bg-slate-300 transition-colors shadow-sm" title={t('exitFullscreen')}>
          <Minimize className="w-4 h-4" />
        </button>
      )}

      {!isFullscreen && (
        <div className="flex items-center gap-4 p-3 bg-white border-b border-slate-200 shadow-sm">
          <div className="flex items-center gap-2">
            <select value={fromLang} onChange={e => setFromLang(e.target.value)} className="p-1.5 border border-slate-200 rounded text-sm bg-slate-50">
              <option value="ar">{t('arabic')}</option><option value="en">{t('english')}</option><option value="fr">{t('french')}</option>
            </select>
            <span className="text-slate-400">{t('to')}</span>
            <select value={toLang} onChange={e => setToLang(e.target.value)} className="p-1.5 border border-slate-200 rounded text-sm bg-slate-50">
              <option value="en">{t('english')}</option><option value="ar">{t('arabic')}</option><option value="fr">{t('french')}</option>
            </select>
          </div>
          <button onClick={handleTranslate} disabled={loading} className="bg-primary text-secondary font-bold px-4 py-1.5 rounded-md hover:bg-primary-light transition-colors disabled:opacity-50 text-sm">
            {loading ? t('translating') : t('translateBtn')}
          </button>
          <div className="mr-auto">
            <button onClick={onToggleFullscreen} className="p-2 text-slate-500 hover:text-primary rounded hover:bg-slate-200 transition-colors" title={t('fullscreen')}><Maximize className="w-4 h-4" /></button>
          </div>
        </div>
      )}
      
      <div className={`flex-1 flex flex-col md:flex-row gap-4 p-4 md:p-6 overflow-hidden ${isFullscreen ? 'pt-16' : ''}`}>
        <div className="flex-1 flex flex-col bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
          <div className="bg-slate-100 p-2 border-b border-slate-200 font-bold text-primary text-sm">{t('originalText')}</div>
          <textarea value={source} onChange={e => setSource(e.target.value)} placeholder={t('writeHere')} className="flex-1 p-4 resize-none focus:outline-none focus:ring-2 focus:ring-secondary/20" dir="auto" />
        </div>
        <div className="flex-1 flex flex-col bg-primary-dark rounded-xl shadow-sm border border-primary overflow-hidden">
          <div className="bg-primary p-2 border-b border-primary-light font-bold text-secondary text-sm">{t('translationResult')}</div>
          <textarea value={translated} readOnly placeholder={t('translationWillAppear')} className="flex-1 p-4 resize-none bg-transparent text-white focus:outline-none" dir="auto" />
        </div>
      </div>
    </div>
  );
}

// --- HTML App Viewer ---
export function HtmlAppViewer({ content, onSave, isFullscreen, onToggleFullscreen }: { content: string, onSave?: (c: string) => void, isFullscreen: boolean, onToggleFullscreen: () => void }) {
  const { t } = useLanguage();
  const [srcDoc, setSrcDoc] = useState('');
  const [editableDoc, setEditableDoc] = useState('');
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadContent = async () => {
      try {
        if (!content) {
          setSrcDoc('');
          setEditableDoc('');
          setLoading(false);
          return;
        }

        const parsed = JSON.parse(content);
        if (parsed.type === 'html') {
          setSrcDoc(parsed.data);
          setEditableDoc(parsed.data);
          setLoading(false);
        } else if (parsed.type === 'zip') {
          const zip = await JSZip.loadAsync(parsed.data, { base64: true });
          let indexHtml = '';
          const files: Record<string, string> = {};
          
          interface ZipEntry {
            dir: boolean;
            async(type: 'blob'): Promise<Blob>;
            async(type: 'text'): Promise<string>;
          }

          for (const [path, file] of Object.entries(zip.files)) {
            const entry = file as ZipEntry;
            if (entry.dir) continue;
            const blob = await entry.async('blob');
            const url = URL.createObjectURL(blob);
            files[path] = url;
            if ((path === 'index.html' || path.endsWith('/index.html')) && !indexHtml) {
              indexHtml = await entry.async('text');
            }
          }
          
          if (indexHtml) {
            for (const [path, url] of Object.entries(files)) {
              if (path.endsWith('index.html')) continue;
              const safePath = path.replace(/[-[\]{}()*+?.,\\^$|#\s]/g, '\\$&');
              const regex = new RegExp(`(["'])\\/?${safePath}["']`, 'g');
              indexHtml = indexHtml.replace(regex, `$1${url}$1`);
            }
            setSrcDoc(indexHtml);
            setEditableDoc(indexHtml);
          } else {
            setSrcDoc('<h1>لم يتم العثور على index.html في الملف المضغوط</h1>');
            setEditableDoc('');
          }
          setLoading(false);
        }
      } catch (e) {
        console.error(e);
        setSrcDoc('<h1>حدث خطأ في عرض الملف</h1>');
        setEditableDoc('');
        setLoading(false);
      }
    };
    loadContent();
  }, [content]);

  const handleSaveApp = () => {
    setSrcDoc(editableDoc);
    if (onSave) {
      onSave(JSON.stringify({ type: 'html', data: editableDoc }));
    }
    setIsEditOpen(false);
  };

  return (
    <div className="flex flex-col h-full relative group bg-white">
      <div className="absolute top-4 right-4 z-50 flex items-center gap-1 p-1 bg-slate-900/60 backdrop-blur-md text-white rounded-lg shadow-lg border border-white/10 opacity-40 hover:opacity-100 transition-opacity">
        <button onClick={() => setIsEditOpen(true)} className="p-2 hover:bg-white/20 rounded-md transition-colors" title={t('sourceCode')}>
          <Code2 className="w-4 h-4" />
        </button>
        <button onClick={onToggleFullscreen} className="p-2 hover:bg-white/20 rounded-md transition-colors" title={t('fullscreen')}>
          {isFullscreen ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}
        </button>
      </div>

      {loading ? (
        <div className="flex-1 flex items-center justify-center bg-slate-50">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      ) : (
        <div className="flex-1 bg-white relative">
          <iframe
            srcDoc={injectGeminiApiIntoHtml(srcDoc)}
            className="w-full h-full border-none absolute inset-0 bg-white"
            title="app-preview"
            sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-downloads allow-modals"
          />
        </div>
      )}

      {isEditOpen && (
        <div className="fixed inset-0 bg-primary-dark/80 z-[100] flex items-center justify-center p-4 backdrop-blur-sm" onClick={() => setIsEditOpen(false)}>
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-4xl flex flex-col overflow-hidden border border-slate-200 h-[80vh]" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between p-3 border-b border-slate-200 bg-slate-50">
              <div className="flex items-center gap-4">
                <h3 className="text-primary font-bold flex items-center gap-2"><Code2 className="w-5 h-5"/> تعديل كود / تضمين iFrame</h3>
              </div>
              <button onClick={() => setIsEditOpen(false)} className="text-slate-400 hover:text-primary"><X className="w-5 h-5"/></button>
            </div>
            <div className="flex-1 relative bg-slate-900 flex flex-col">
              <textarea 
                value={editableDoc} 
                onChange={e => setEditableDoc(e.target.value)}
                className="flex-1 w-full bg-transparent text-emerald-400 p-4 font-mono text-sm focus:outline-none resize-none" 
                dir="ltr" 
                spellCheck={false}
              />
              <div className="p-4 border-t border-slate-800 flex justify-end gap-2 bg-slate-900/50">
                <button onClick={() => { navigator.clipboard.writeText(editableDoc); alert(t('copied')); }} className="bg-slate-800 text-white px-4 py-2 rounded shadow-lg text-sm font-bold hover:bg-slate-700 transition-colors">{t('copyCode')}</button>
                <button onClick={handleSaveApp} className="bg-emerald-600 text-white px-5 py-2 rounded shadow-lg text-sm font-bold hover:bg-emerald-500 transition-colors">حفظ التعديلات</button>
                <button onClick={() => setIsEditOpen(false)} className="bg-secondary text-primary px-6 py-2 rounded shadow-lg text-sm font-bold hover:bg-secondary-light transition-colors">{t('close')}</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}