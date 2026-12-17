import { useCallback } from 'react';
import type { Item } from '../App';
import { CodeEditor, NotesEditor, LinkViewer, TranslationViewer, HtmlAppViewer } from './Editors';
import { BackgroundRemoverViewer } from './ImageEditor';
import { CalligraphyStudio } from './CalligraphyStudio';
import { useLanguage } from '../LanguageContext';
import { parseNameColor } from '../utils';

interface WorkspaceProps {
  activeItem: Item | null;
  onUpdateItem: (id: string, updates: Partial<Item>) => void;
  isUnlocked: boolean;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  isCloudSynced?: boolean;
}

export function Workspace({ activeItem, onUpdateItem, isUnlocked, isFullscreen, onToggleFullscreen, isCloudSynced = true }: WorkspaceProps) {
  const { t } = useLanguage();

  const activeItemId = activeItem?.id;
  const handleSave = useCallback((content: string) => {
    if (activeItemId) {
      onUpdateItem(activeItemId, { content });
    }
  }, [activeItemId, onUpdateItem]);

  if (!activeItem) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center text-slate-400 bg-slate-50/50">
        <div className="w-20 h-20 bg-white rounded-2xl shadow-sm flex items-center justify-center mb-6 border border-slate-200">
          <span className="text-4xl font-bold text-primary">A</span>
        </div>
        <h2 className="text-2xl font-bold text-primary mb-2">{t('welcome')}</h2>
        <p className="text-sm text-slate-500">{t('welcomeDesc')}</p>
        <div className="mt-8 flex gap-4 text-xs">
          <div className="flex items-center gap-2 bg-white px-4 py-2 rounded-full border border-slate-200 shadow-sm">
            <kbd className="font-sans font-bold text-secondary bg-slate-50 px-2 py-1 rounded">Ctrl + K</kbd>
            <span className="text-slate-600">{t('quickSearch')}</span>
          </div>
        </div>
      </div>
    );
  }

  const { name } = parseNameColor(activeItem.name);
  const showHeader = !isFullscreen && activeItem.type !== 'code' && activeItem.type !== 'image' && activeItem.type !== 'html_app' && activeItem.type !== 'calligraphy';

  return (
    <div className="flex-1 flex flex-col h-full bg-white relative">
      {showHeader && (
        <header className="h-12 border-b border-slate-200 flex items-center px-4 shrink-0 bg-white shadow-sm z-10">
          <span className="text-base font-bold text-primary px-2 py-1">{name}</span>
          <div className="mr-auto flex items-center gap-3">
            <span className="text-[10px] text-emerald-700 bg-emerald-50 border border-emerald-200/80 px-2 py-0.5 rounded-full font-bold flex items-center gap-1.5 shadow-xs">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
              {isCloudSynced ? 'متزامن أونلاين' : t('saved')}
            </span>
          </div>
        </header>
      )}

      <div className="flex-1 overflow-hidden relative bg-slate-50/30">
        {activeItem.type === 'code' && (
          <CodeEditor 
            key={activeItem.id}
            content={activeItem.content} 
            onSave={handleSave} 
            isFullscreen={isFullscreen} 
            onToggleFullscreen={onToggleFullscreen} 
          />
        )}
        {activeItem.type === 'note' && (
          <NotesEditor 
            key={activeItem.id}
            content={activeItem.content} 
            onSave={handleSave} 
            isFullscreen={isFullscreen} 
            onToggleFullscreen={onToggleFullscreen} 
          />
        )}
        {activeItem.type === 'link' && (
          <LinkViewer 
            key={activeItem.id}
            content={activeItem.content} 
            onSave={handleSave} 
            isUnlocked={isUnlocked} 
            isFullscreen={isFullscreen} 
            onToggleFullscreen={onToggleFullscreen} 
          />
        )}
        {activeItem.type === 'translation' && (
          <TranslationViewer 
            key={activeItem.id}
            content={activeItem.content} 
            onSave={handleSave} 
            isFullscreen={isFullscreen} 
            onToggleFullscreen={onToggleFullscreen} 
          />
        )}
        {activeItem.type === 'image' && (
          <BackgroundRemoverViewer 
            key={activeItem.id}
            content={activeItem.content} 
            onSave={handleSave} 
            isFullscreen={isFullscreen} 
            onToggleFullscreen={onToggleFullscreen} 
          />
        )}
        {activeItem.type === 'calligraphy' && (
          <CalligraphyStudio 
            key={activeItem.id}
            isFullscreen={isFullscreen} 
            onToggleFullscreen={onToggleFullscreen} 
          />
        )}
        {activeItem.type === 'html_app' && (
          <HtmlAppViewer 
            key={activeItem.id}
            content={activeItem.content} 
            onSave={handleSave}
            isFullscreen={isFullscreen} 
            onToggleFullscreen={onToggleFullscreen} 
          />
        )}
      </div>
    </div>
  );
}