import React, { useState } from 'react';
import type { Category, Item } from '../App';
import { Folder, FileCode, FileText, Link as LinkIcon, Plus, Trash2, Search, Settings, Languages, Pin, PinOff, ChevronDown, ChevronLeft, Edit2, Image as ImageIcon, Cpu, Upload, ArrowUp, ArrowDown, LayoutTemplate } from 'lucide-react';
import { useLanguage } from '../LanguageContext';
import { parseNameColor, buildNameColor } from '../utils';
import { apiFetch } from '../supabase';

interface SidebarProps {
  categories: Category[];
  items: Item[];
  activeItem: Item | null;
  onSelectItem: (item: Item) => void;
  onRefresh: () => void;
  isUnlocked: boolean;
  onLockToggle: () => void;
  isPinned: boolean;
  setIsPinned: (val: boolean) => void;
  onUpdateCategory: (id: string, name: string) => void;
  onDeleteCategory: (id: string) => void;
  onOpenSettings: () => void;
  onReorderCategories: (cats: Category[]) => void;
  onReorderItems: (items: Item[]) => void;
}

export function Sidebar({ categories, items, activeItem, onSelectItem, onRefresh, isUnlocked, onLockToggle, isPinned, setIsPinned, onUpdateCategory, onDeleteCategory, onOpenSettings, onReorderCategories, onReorderItems }: SidebarProps) {
  const { t } = useLanguage();
  const [isAddingCat, setIsAddingCat] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [newCatColor, setNewCatColor] = useState('');
  
  const [addingItemTo, setAddingItemTo] = useState<string | null>(null);
  const [newItemName, setNewItemName] = useState('');
  const [newItemColor, setNewItemColor] = useState('');
  const [newItemType, setNewItemType] = useState<'code' | 'note' | 'link' | 'translation' | 'image' | 'studio'>('note');
  
  const [collapsedCats, setCollapsedCats] = useState<Set<string>>(new Set());
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [editingCatName, setEditingCatName] = useState('');
  const [editingCatColor, setEditingCatColor] = useState('');

  const toggleCat = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const newSet = new Set(collapsedCats);
    if (newSet.has(id)) newSet.delete(id);
    else newSet.add(id);
    setCollapsedCats(newSet);
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim()) return;
    
    const finalName = buildNameColor(newCatName.trim(), newCatColor);
    await apiFetch('/api/categories', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: crypto.randomUUID(),
        name: finalName,
        order_index: categories.length
      })
    });
    setNewCatName('');
    setNewCatColor('');
    setIsAddingCat(false);
    onRefresh();
  };

  const handleAddItem = async (e: React.FormEvent, categoryId: string) => {
    e.preventDefault();
    if (!newItemName.trim()) return;

    const catItems = items.filter(i => i.category_id === categoryId);
    let defaultContent = '';
    if (newItemType === 'code') defaultContent = '<h1>مرحباً بالعالم</h1>';
    if (newItemType === 'note') defaultContent = JSON.stringify([{id: Date.now().toString(), title: t('general'), html: ''}]);
    if (newItemType === 'link') defaultContent = JSON.stringify([{id: Date.now().toString(), title: t('tab1'), url: ''}]);
    if (newItemType === 'image') defaultContent = '';
    if (newItemType === 'studio') defaultContent = '';
    
    const finalName = buildNameColor(newItemName.trim(), newItemColor);

    await apiFetch('/api/items', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: crypto.randomUUID(),
        category_id: categoryId,
        name: finalName,
        type: newItemType,
        content: defaultContent,
        order_index: catItems.length
      })
    });
    setNewItemName('');
    setNewItemColor('');
    setAddingItemTo(null);
    onRefresh();
  };

  const handleDeleteItem = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    if (!confirm(t('deleteCatConfirm') || 'هل أنت متأكد من حذف هذا العنصر؟')) return;
    await apiFetch('/api/items', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id })
    });
    onRefresh();
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>, categoryId: string) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const fileName = file.name.replace(/\.[^/.]+$/, "");
    const ext = file.name.split('.').pop()?.toLowerCase();
    
    const catItems = items.filter(i => i.category_id === categoryId);

    if (ext === 'html') {
      const reader = new FileReader();
      reader.onload = async (ev) => {
        const content = JSON.stringify({ type: 'html', data: ev.target?.result });
        await apiFetch('/api/items', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: crypto.randomUUID(),
            category_id: categoryId,
            name: fileName,
            type: 'html_app',
            content,
            order_index: catItems.length
          })
        });
        onRefresh();
      };
      reader.readAsText(file);
    } else if (ext === 'zip') {
      const reader = new FileReader();
      reader.onload = async (ev) => {
        const base64 = (ev.target?.result as string).split(',')[1];
        const content = JSON.stringify({ type: 'zip', data: base64 });
        await apiFetch('/api/items', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: crypto.randomUUID(),
            category_id: categoryId,
            name: fileName,
            type: 'html_app',
            content,
            order_index: catItems.length
          })
        });
        onRefresh();
      };
      reader.readAsDataURL(file);
    }
  };

  const startEditingCat = (cat: Category) => {
    const { name, color } = parseNameColor(cat.name);
    setEditingCatId(cat.id);
    setEditingCatName(name);
    setEditingCatColor(color);
  };

  const submitCatRename = (id: string) => {
    if (editingCatName.trim()) {
      const finalName = buildNameColor(editingCatName.trim(), editingCatColor);
      onUpdateCategory(id, finalName);
    }
    setEditingCatId(null);
  };

  const moveCategory = (index: number, direction: number) => {
    const newCats = [...categories];
    if (index + direction < 0 || index + direction >= newCats.length) return;
    const temp = newCats[index].order_index;
    newCats[index].order_index = newCats[index + direction].order_index;
    newCats[index + direction].order_index = temp;
    newCats.sort((a,b) => a.order_index - b.order_index);
    onReorderCategories(newCats);
  };

  const handleDeleteCategoryWithConfirm = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    if (confirm(t('deleteCatConfirm') || 'هل أنت متأكد من حذف هذا القسم وجميع العناصر بداخله؟')) {
      onDeleteCategory(id);
    }
  };

  const moveItem = (itemIndex: number, direction: number, categoryId: string) => {
    const catItems = items.filter(i => i.category_id === categoryId).sort((a,b) => a.order_index - b.order_index);
    if (itemIndex + direction < 0 || itemIndex + direction >= catItems.length) return;
    
    const temp = catItems[itemIndex].order_index;
    catItems[itemIndex].order_index = catItems[itemIndex + direction].order_index;
    catItems[itemIndex + direction].order_index = temp;
    
    const newItems = items.map(i => {
      const changed = catItems.find(ci => ci.id === i.id);
      return changed ? changed : i;
    });
    onReorderItems(newItems);
  };

  const getItemIcon = (type: string) => {
    switch (type) {
      case 'code': return <FileCode className="w-4 h-4 text-blue-300" />;
      case 'note': return <FileText className="w-4 h-4 text-secondary" />;
      case 'link': return <LinkIcon className="w-4 h-4 text-emerald-400" />;
      case 'translation': return <Languages className="w-4 h-4 text-purple-400" />;
      case 'image': return <ImageIcon className="w-4 h-4 text-cyan-400" />;
      case 'studio': return <Cpu className="w-4 h-4 text-indigo-400" />;
      case 'html_app': return <LayoutTemplate className="w-4 h-4 text-orange-400" />;
      default: return <FileText className="w-4 h-4" />;
    }
  };

  return (
    <div className="w-64 bg-primary text-slate-300 flex flex-col h-full shrink-0 border-l border-primary-light">
      <div className="p-3 border-b border-primary-light flex items-center justify-between bg-primary-dark">
        <h1 className="text-white font-bold flex items-center gap-2">
          <button 
            onClick={onLockToggle}
            className="w-7 h-7 bg-secondary rounded flex items-center justify-center text-primary font-bold hover:bg-secondary-light transition-colors shadow-sm text-sm"
            title={isUnlocked ? t('lockSettings') : t('unlockSettings')}
          >
            A
          </button>
          <span className="bg-gradient-to-r from-secondary to-white bg-clip-text text-transparent tracking-wide">Aly Dash</span>
        </h1>
        <div className="flex items-center gap-1">
          <button 
            onClick={() => setIsPinned(!isPinned)}
            className={`p-1.5 rounded transition-colors ${isPinned ? 'text-secondary bg-primary' : 'text-slate-400 hover:text-white hover:bg-primary'}`}
            title={isPinned ? t('unpinMenu') : t('pinMenu')}
          >
            {isPinned ? <Pin className="w-4 h-4" /> : <PinOff className="w-4 h-4" />}
          </button>
          {isUnlocked && (
            <button onClick={onOpenSettings} className="p-1.5 text-secondary hover:text-white hover:bg-primary rounded transition-colors" title={t('settings')}>
              <Settings className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      <div className="p-2">
        <div className="relative">
          <Search className="w-3.5 h-3.5 absolute right-2.5 top-2 text-slate-400" />
          <input 
            type="text" 
            placeholder={t('search')} 
            className="w-full bg-primary-light border border-primary-dark rounded py-1 pr-8 pl-2 text-xs text-white focus:outline-none focus:border-secondary transition-colors placeholder:text-slate-400"
            readOnly
            onClick={() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true }))}
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-2 space-y-3 custom-scrollbar">
        {categories.map((category, index) => {
          const isCollapsed = collapsedCats.has(category.id);
          const { name, color } = parseNameColor(category.name);
          
          return (
            <div key={category.id} className="rounded-lg overflow-hidden border border-primary-light/30 bg-primary-dark/50">
              <div 
                onClick={(e) => toggleCat(category.id, e)}
                className="flex items-center justify-between group px-2 py-1.5 cursor-pointer hover:bg-white/5 transition-colors"
                style={{ backgroundColor: color ? `${color}33` : undefined, borderLeft: color ? `4px solid ${color}` : '4px solid transparent' }}
              >
                {editingCatId === category.id ? (
                  <div className="flex items-center gap-1 w-full" onClick={e => e.stopPropagation()}>
                    <input type="color" value={editingCatColor} onChange={e => setEditingCatColor(e.target.value)} className="w-5 h-5 rounded cursor-pointer border-0 p-0 bg-transparent" />
                    <input
                      autoFocus
                      type="text"
                      value={editingCatName}
                      onChange={e => setEditingCatName(e.target.value)}
                      onBlur={() => submitCatRename(category.id)}
                      onKeyDown={e => e.key === 'Enter' && submitCatRename(category.id)}
                      className="bg-primary-dark border border-primary-light rounded px-2 py-1 text-xs text-white focus:outline-none w-full"
                    />
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-100">
                    {isCollapsed ? <ChevronLeft className="w-3.5 h-3.5 text-secondary" /> : <ChevronDown className="w-3.5 h-3.5 text-secondary" />}
                    <Folder className="w-3.5 h-3.5" style={{ color: color || '#c5984f' }} />
                    {name}
                  </div>
                )}
                
                {isUnlocked && editingCatId !== category.id && (
                  <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-all">
                    <button onClick={(e) => { e.stopPropagation(); moveCategory(index, -1); }} className="p-1 hover:bg-black/20 rounded text-slate-400 hover:text-white"><ArrowUp className="w-3 h-3" /></button>
                    <button onClick={(e) => { e.stopPropagation(); moveCategory(index, 1); }} className="p-1 hover:bg-black/20 rounded text-slate-400 hover:text-white"><ArrowDown className="w-3 h-3" /></button>
                    
                    <label className="p-1 hover:bg-black/20 rounded text-emerald-400 hover:text-white transition-all cursor-pointer" title="رفع تطبيق HTML/ZIP" onClick={e => e.stopPropagation()}>
                      <Upload className="w-3 h-3" />
                      <input type="file" accept=".html,.zip" className="hidden" onChange={(e) => handleFileUpload(e, category.id)} />
                    </label>

                    <button 
                      onClick={(e) => handleDeleteCategoryWithConfirm(e, category.id)}
                      className="p-1 hover:bg-red-500/20 rounded text-slate-500 hover:text-red-400 transition-all"
                      title={t('delete')}
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                    <button 
                      onClick={(e) => { e.stopPropagation(); startEditingCat(category); }}
                      className="p-1 hover:bg-black/20 rounded text-slate-400 hover:text-white transition-all"
                      title={t('editCat')}
                    >
                      <Edit2 className="w-3 h-3" />
                    </button>
                    <button 
                      onClick={(e) => { e.stopPropagation(); setAddingItemTo(category.id); if(isCollapsed) toggleCat(category.id, e); }}
                      className="p-1 hover:bg-black/20 rounded text-secondary hover:text-white transition-all"
                      title={t('addItem')}
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>

              {!isCollapsed && (
                <div className="px-1.5 pb-1.5 space-y-0.5 mt-1">
                  {items.filter(i => i.category_id === category.id).sort((a,b) => a.order_index - b.order_index).map((item, itemIdx) => {
                    const { name: itemName, color: itemColor } = parseNameColor(item.name);
                    return (
                      <div 
                        key={item.id}
                        onClick={() => onSelectItem(item)}
                        className={`flex items-center justify-between px-2 py-1.5 text-xs rounded cursor-pointer group transition-colors ${
                          activeItem?.id === item.id ? 'bg-secondary/20 text-secondary-light font-bold' : 'hover:bg-white/10 hover:text-white'
                        }`}
                        style={{ borderRight: itemColor ? `3px solid ${itemColor}` : 'none' }}
                      >
                        <div className="flex items-center gap-2 truncate">
                          {getItemIcon(item.type)}
                          <span className="truncate" style={{ color: itemColor || undefined }}>{itemName}</span>
                        </div>
                        {isUnlocked && (
                          <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-all">
                            <button onClick={(e) => { e.stopPropagation(); moveItem(itemIdx, -1, category.id); }} className="p-1 hover:bg-black/20 rounded text-slate-400 hover:text-white"><ArrowUp className="w-3 h-3" /></button>
                            <button onClick={(e) => { e.stopPropagation(); moveItem(itemIdx, 1, category.id); }} className="p-1 hover:bg-black/20 rounded text-slate-400 hover:text-white"><ArrowDown className="w-3 h-3" /></button>
                            <button 
                              onClick={(e) => handleDeleteItem(e, item.id)}
                              className="p-1 hover:bg-red-500/30 rounded text-slate-400 hover:text-red-300 transition-all"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}

                  {isUnlocked && addingItemTo === category.id && (
                    <form onSubmit={(e) => handleAddItem(e, category.id)} className="mt-1">
                      <div className="flex flex-col gap-1.5 bg-black/20 p-2 rounded">
                        <div className="flex gap-1 items-center">
                          <input type="color" value={newItemColor} onChange={e => setNewItemColor(e.target.value)} className="w-5 h-5 rounded cursor-pointer border-0 p-0 bg-transparent shrink-0" title="لون التبويب" />
                          <input
                            autoFocus
                            type="text"
                            placeholder={t('itemName')}
                            value={newItemName}
                            onChange={e => setNewItemName(e.target.value)}
                            className="w-full bg-primary border border-primary-light rounded px-2 py-1 text-[11px] text-white focus:outline-none focus:border-secondary"
                          />
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {(['note', 'code', 'link', 'translation', 'image', 'studio'] as const).map(type => (
                            <button
                              key={type}
                              type="button"
                              onClick={() => setNewItemType(type)}
                              className={`flex-1 min-w-[22%] py-1 text-[9px] rounded border ${newItemType === type ? 'bg-secondary/20 border-secondary text-secondary-light' : 'bg-primary border-primary-light text-slate-400'}`}
                            >
                              {type === 'image' ? 'صور' : type === 'studio' ? 'استوديو' : t(type as any)}
                            </button>
                          ))}
                        </div>
                        <div className="flex gap-1 mt-0.5">
                          <button type="submit" className="flex-1 bg-secondary hover:bg-secondary-dark text-primary font-bold text-[10px] py-1 rounded transition-colors">{t('add')}</button>
                          <button type="button" onClick={() => setAddingItemTo(null)} className="flex-1 bg-primary-light hover:bg-primary text-white text-[10px] py-1 rounded transition-colors">{t('cancel')}</button>
                        </div>
                      </div>
                    </form>
                  )}
                </div>
              )}
            </div>
          );
        })}

        {isUnlocked && (
          isAddingCat ? (
            <form onSubmit={handleAddCategory} className="px-1 mt-2">
              <div className="flex gap-1 items-center bg-primary-dark border border-primary-light rounded px-2 py-1">
                <input type="color" value={newCatColor} onChange={e => setNewCatColor(e.target.value)} className="w-5 h-5 rounded cursor-pointer border-0 p-0 bg-transparent shrink-0" title="لون القسم" />
                <input
                  autoFocus
                  type="text"
                  placeholder={t('catName')}
                  value={newCatName}
                  onChange={e => setNewCatName(e.target.value)}
                  onBlur={() => !newCatName && setIsAddingCat(false)}
                  className="w-full bg-transparent text-xs text-white focus:outline-none"
                />
              </div>
            </form>
          ) : (
            <button 
              onClick={() => setIsAddingCat(true)}
              className="flex items-center gap-1.5 text-xs text-secondary hover:text-white px-2 py-1.5 w-full transition-colors font-semibold mt-2"
            >
              <Plus className="w-3.5 h-3.5" />
              {t('addCategory')}
            </button>
          )
        )}
      </div>
    </div>
  );
}