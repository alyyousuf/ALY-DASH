import React, { useState, useEffect, useRef } from 'react';
import type { Item } from '../App';
import { Search, FileCode, FileText, Link as LinkIcon, Languages, Cpu, Image as ImageIcon, LayoutTemplate } from 'lucide-react';
import { useLanguage } from '../LanguageContext';
import { parseNameColor } from '../utils';

interface CommandPaletteProps {
  items: Item[];
  onClose: () => void;
  onSelect: (item: Item) => void;
}

export function CommandPalette({ items, onClose, onSelect }: CommandPaletteProps) {
  const { t } = useLanguage();
  const [query, setQuery] = useState('');
  const [selection, setSelection] = useState({ query: '', index: 0 });
  const inputRef = useRef<HTMLInputElement>(null);
  const selectedIndex = selection.query === query ? selection.index : 0;
  const setSelectedIndex = (index: number) => setSelection({ query, index });

  const filteredItems = items.filter(item => {
    const { name } = parseNameColor(item.name);
    return name.toLowerCase().includes(query.toLowerCase());
  });

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') onClose();
    if (filteredItems.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((selectedIndex + 1) % filteredItems.length);
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((selectedIndex - 1 + filteredItems.length) % filteredItems.length);
    }
    if (e.key === 'Enter' && filteredItems[selectedIndex]) {
      e.preventDefault();
      onSelect(filteredItems[selectedIndex]);
    }
  };

  const getItemIcon = (type: string) => {
    switch (type) {
      case 'code': return <FileCode className="w-4 h-4 text-blue-500" />;
      case 'note': return <FileText className="w-4 h-4 text-amber-500" />;
      case 'link': return <LinkIcon className="w-4 h-4 text-emerald-500" />;
      case 'translation': return <Languages className="w-4 h-4 text-purple-500" />;
      case 'image': return <ImageIcon className="w-4 h-4 text-cyan-500" />;
      case 'studio': return <Cpu className="w-4 h-4 text-indigo-500" />;
      case 'html_app': return <LayoutTemplate className="w-4 h-4 text-orange-500" />;
      default: return <FileText className="w-4 h-4" />;
    }
  };

  return (
    <div className="fixed inset-0 bg-primary-dark/60 backdrop-blur-sm z-50 flex items-start justify-center pt-[15vh]">
      <div 
        className="bg-white rounded-xl shadow-2xl w-full max-w-xl overflow-hidden border border-slate-200"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center px-4 py-3 border-b border-slate-100 bg-slate-50">
          <Search className="w-5 h-5 text-primary" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={e => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={t('searchCmd')}
            className="flex-1 bg-transparent border-none focus:outline-none px-3 text-slate-800 placeholder:text-slate-400 text-lg"
          />
          <kbd className="hidden sm:inline-block text-xs font-sans bg-white text-slate-500 px-2 py-1 rounded border border-slate-200 shadow-sm">ESC</kbd>
        </div>

        <div className="max-h-[60vh] overflow-y-auto p-2 bg-white">
          {filteredItems.length === 0 ? (
            <div className="py-8 text-center text-slate-500 text-sm">
              {t('noResults')} "{query}"
            </div>
          ) : (
            <div className="space-y-1">
              {filteredItems.map((item, index) => {
                const { name, color } = parseNameColor(item.name);
                return (
                  <div
                    key={item.id}
                    onClick={() => onSelect(item)}
                    onMouseEnter={() => setSelectedIndex(index)}
                    className={`flex items-center gap-3 px-3 py-2.5 rounded-lg cursor-pointer transition-colors ${
                      index === selectedIndex ? 'bg-primary/5 text-primary font-bold' : 'text-slate-700 hover:bg-slate-50'
                    }`}
                    style={{ borderRight: color ? `4px solid ${color}` : 'none' }}
                  >
                    <div className={`p-1.5 rounded-md ${index === selectedIndex ? 'bg-white shadow-sm border border-slate-200' : 'bg-slate-100'}`}>
                      {getItemIcon(item.type)}
                    </div>
                    <span className="font-medium" style={{ color: color || undefined }}>{name}</span>
                    <span className="mr-auto text-[10px] text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full border border-slate-200">
                      {item.type === 'html_app' ? 'تطبيق/موقع' : item.type === 'studio' ? 'استوديو' : item.type === 'image' ? 'صور' : t(item.type)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
      
      <div className="absolute inset-0 -z-10" onClick={onClose} />
    </div>
  );
}