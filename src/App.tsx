import { useState, useEffect, useCallback } from 'react';
import { Sidebar } from './components/Sidebar';
import { Workspace } from './components/Workspace';
import { CommandPalette } from './components/CommandPalette';
import { SettingsModal } from './components/SettingsModal';
import { AuthScreen } from './components/AuthScreen';
import { Loader2 } from 'lucide-react';
import { useLanguage } from './LanguageContext';
import { apiFetch, supabase } from './supabase';
import type { Session } from '@supabase/supabase-js';

export type Category = { id: string; name: string; order_index: number };
export type Item = { id: string; category_id: string; name: string; type: 'code' | 'note' | 'link' | 'translation' | 'image' | 'studio' | 'html_app'; content: string; order_index: number };

export default function App() {
  const { lang, t } = useLanguage();
  const [categories, setCategories] = useState<Category[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [activeItem, setActiveItem] = useState<Item | null>(null);
  const [loading, setLoading] = useState(true);
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isCommandOpen, setIsCommandOpen] = useState(false);
  
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isSidebarPinned, setIsSidebarPinned] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  
  const [isFullscreen, setIsFullscreen] = useState(false);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [catRes, itemRes] = await Promise.all([
        apiFetch('/api/categories'),
        apiFetch('/api/items')
      ]);
      if (!catRes.ok || !itemRes.ok) throw new Error('Failed to load dashboard data');
      const cats = await catRes.json();
      const itms = await itemRes.json();
      setCategories(cats || []);
      setItems(itms || []);
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!supabase) return;
    let active = true;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (active) {
        setSession(nextSession);
        setAuthReady(true);
      }
    });
    supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return;
      if (error) console.error('Error restoring authentication:', error);
      setSession(data.session);
      setAuthReady(true);
    });
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (session) void fetchData();
  }, [session, fetchData]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        setIsCommandOpen(true);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleUpdateItem = async (id: string, updates: Partial<Item>) => {
    try {
      setItems(prev => prev.map(item => item.id === id ? { ...item, ...updates } : item));
      if (activeItem?.id === id) {
        setActiveItem(prev => prev ? { ...prev, ...updates } : null);
      }

      const response = await apiFetch('/api/items', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, ...updates })
      });
      if (!response.ok) throw new Error('Failed to update item');
    } catch (error) {
      console.error('Error updating item:', error);
      fetchData();
    }
  };

  const handleUpdateCategory = async (id: string, name: string) => {
    try {
      setCategories(prev => prev.map(c => c.id === id ? { ...c, name } : c));
      const response = await apiFetch('/api/categories', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, name })
      });
      if (!response.ok) throw new Error('Failed to update category');
    } catch (error) {
      console.error('Error updating category:', error);
      fetchData();
    }
  };

  const handleDeleteCategory = async (id: string) => {
    try {
      setCategories(prev => prev.filter(c => c.id !== id));
      // Optimistically remove items belonging to this category
      setItems(prev => prev.filter(i => i.category_id !== id));
      if (activeItem?.category_id === id) setActiveItem(null);

      const response = await apiFetch('/api/categories', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id })
      });
      if (!response.ok) throw new Error('Failed to delete category');
    } catch (error) {
      console.error('Error deleting category:', error);
      fetchData();
    }
  };

  const handleReorderCategories = async (newCats: Category[]) => {
    setCategories(newCats);
    void Promise.all(newCats.map((c, i) => 
      apiFetch('/api/categories', { method: 'PUT', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({ id: c.id, order_index: i }) })
    )).catch(error => console.error('Error reordering categories:', error));
  };

  const handleReorderItems = async (newItems: Item[]) => {
    setItems(newItems);
    void Promise.all(newItems.map((item, i) => 
      apiFetch('/api/items', { method: 'PUT', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({ id: item.id, order_index: i }) })
    )).catch(error => console.error('Error reordering items:', error));
  };

  const handleSignOut = async () => {
    if (!supabase) return;
    const { error } = await supabase.auth.signOut();
    if (error) console.error('Error signing out:', error);
  };

  if (!supabase) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6 text-center" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
        {t('configureSupabase')}
      </div>
    );
  }

  if (!authReady) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-slate-50">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!session) return <AuthScreen />;

  if (loading) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-slate-50">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  const showSidebar = isSidebarPinned || isSidebarOpen;

  return (
    <div className="flex h-screen w-screen bg-slate-50 text-slate-900 overflow-hidden" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
      
      {!isFullscreen && (
        <div 
          className={`fixed inset-y-0 ${lang === 'ar' ? 'right-0' : 'left-0'} z-50 transition-transform duration-300 ease-in-out flex shadow-2xl ${showSidebar ? 'translate-x-0' : (lang === 'ar' ? 'translate-x-[calc(100%-12px)]' : '-translate-x-[calc(100%-12px)]')} ${isSidebarPinned ? 'relative translate-x-0 shadow-none' : ''}`}
          onMouseEnter={() => !isSidebarPinned && setIsSidebarOpen(true)}
          onMouseLeave={() => !isSidebarPinned && setIsSidebarOpen(false)}
        >
          <Sidebar 
            categories={categories} 
            items={items} 
            activeItem={activeItem}
            onSelectItem={setActiveItem}
            onRefresh={fetchData}
            isUnlocked
            onLockToggle={() => { void handleSignOut(); }}
            isPinned={isSidebarPinned}
            setIsPinned={setIsSidebarPinned}
            onUpdateCategory={handleUpdateCategory}
            onDeleteCategory={handleDeleteCategory}
            onOpenSettings={() => setIsSettingsOpen(true)}
            onReorderCategories={handleReorderCategories}
            onReorderItems={handleReorderItems}
          />
          {!isSidebarPinned && (
            <div className={`w-3 h-full bg-secondary cursor-pointer ${lang === 'ar' ? 'border-l' : 'border-r'} border-primary-light flex items-center justify-center hover:bg-secondary-light transition-colors`} title="إظهار لوحة التحكم">
              <div className="w-1 h-12 bg-primary/40 rounded-full"></div>
            </div>
          )}
        </div>
      )}

      <main className={`flex-1 flex flex-col min-w-0 bg-white z-10 transition-all duration-300 h-full ${!isFullscreen && !isSidebarPinned ? (lang === 'ar' ? 'mr-3' : 'ml-3') : ''}`}>
        <Workspace 
          activeItem={activeItem} 
          onUpdateItem={handleUpdateItem}
          isUnlocked
          isFullscreen={isFullscreen}
          onToggleFullscreen={() => setIsFullscreen(!isFullscreen)}
        />
      </main>

      {isCommandOpen && (
        <CommandPalette 
          items={items} 
          onClose={() => setIsCommandOpen(false)} 
          onSelect={(item) => {
            setActiveItem(item);
            setIsCommandOpen(false);
          }} 
        />
      )}

      {isSettingsOpen && <SettingsModal onClose={() => setIsSettingsOpen(false)} />}
    </div>
  );
}