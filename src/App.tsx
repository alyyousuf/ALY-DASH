import { useState, useEffect, useCallback } from 'react';
import { Sidebar } from './components/Sidebar';
import { Workspace } from './components/Workspace';
import { CommandPalette } from './components/CommandPalette';
import { SettingsModal } from './components/SettingsModal';
import { PasswordModal } from './components/PasswordModal';
import { Loader2 } from 'lucide-react';
import { useLanguage } from './LanguageContext';
import { 
  getLocalCategories, 
  saveLocalCategories, 
  getLocalItems, 
  saveLocalItems, 
  safeFetchJson,
  getApiBaseUrl
} from './utils/storage';
import { initGeminiAutoWiring } from './utils/gemini';

export type Category = { id: string; name: string; order_index: number };
export type Item = { id: string; category_id: string; name: string; type: 'code' | 'note' | 'link' | 'translation' | 'image' | 'html_app' | 'calligraphy'; content: string; order_index: number };

export default function App() {
  const { lang } = useLanguage();
  const [categories, setCategories] = useState<Category[]>(() => getLocalCategories());
  const [items, setItems] = useState<Item[]>(() => getLocalItems());
  const [activeItem, setActiveItem] = useState<Item | null>(() => {
    const localItems = getLocalItems();
    const lastActiveId = localStorage.getItem('aly_active_item_id');
    if (lastActiveId) {
      const found = localItems.find(i => i.id === lastActiveId);
      if (found) return found;
    }
    return localItems[0] || null;
  });

  const handleSelectItem = useCallback((item: Item | null) => {
    setActiveItem(item);
    if (item?.id) {
      localStorage.setItem('aly_active_item_id', item.id);
    } else {
      localStorage.removeItem('aly_active_item_id');
    }
  }, []);

  const [loading, setLoading] = useState(false);
  const [isCloudSynced, setIsCloudSynced] = useState(true);
  const [isCommandOpen, setIsCommandOpen] = useState(false);
  const [isUnlocked, setIsUnlocked] = useState(false);
  
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isSidebarPinned, setIsSidebarPinned] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);
  
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    let ignore = false;

    // 1. Initialize Gemini API auto-wiring immediately for all tools & projects
    initGeminiAutoWiring(getApiBaseUrl()).catch(() => {});

    // 2. Online Synchronizer: Queries the cloud database and syncs state across all devices
    const performSync = async () => {
      try {
        const [cats, itms] = await Promise.all([
          safeFetchJson<Category[]>('/api/categories'),
          safeFetchJson<Item[]>('/api/items')
        ]);

        if (ignore) return;

        if (cats && Array.isArray(cats) && cats.length > 0) {
          setCategories(cats);
          saveLocalCategories(cats);
        }
        if (itms && Array.isArray(itms) && itms.length > 0) {
          setItems(itms);
          saveLocalItems(itms);
          setActiveItem(prev => {
            if (!prev) return itms[0] || null;
            const updatedCurrent = itms.find(i => i.id === prev.id);
            return updatedCurrent || prev;
          });
        }
        setIsCloudSynced(true);
      } catch {
        // Offline fallback
      } finally {
        if (!ignore) setLoading(false);
      }
    };

    void performSync();

    // 3. Keep all open tabs and devices continuously synchronized
    const handleFocus = () => {
      void performSync();
    };
    window.addEventListener('focus', handleFocus);

    const syncInterval = setInterval(() => {
      void performSync();
    }, 25000);

    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        setIsCommandOpen(true);
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      ignore = true;
      window.removeEventListener('focus', handleFocus);
      clearInterval(syncInterval);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const handleAddCategory = useCallback((newCat: Category) => {
    setCategories(prev => {
      const updated = [...prev, newCat];
      saveLocalCategories(updated);
      return updated;
    });
    safeFetchJson('/api/categories', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newCat)
    }).catch(() => {});
  }, []);

  const handleUpdateCategory = useCallback((id: string, name: string) => {
    setCategories(prev => {
      const updated = prev.map(c => c.id === id ? { ...c, name } : c);
      saveLocalCategories(updated);
      return updated;
    });
    safeFetchJson('/api/categories', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, name })
    }).catch(() => {});
  }, []);

  const handleDeleteCategory = useCallback((id: string) => {
    setCategories(prev => {
      const updated = prev.filter(c => c.id !== id);
      saveLocalCategories(updated);
      return updated;
    });
    setItems(prev => {
      const updated = prev.filter(i => i.category_id !== id);
      saveLocalItems(updated);
      return updated;
    });
    setActiveItem(prev => (prev?.category_id === id ? null : prev));
    safeFetchJson('/api/categories', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id })
    }).catch(() => {});
  }, []);

  const handleReorderCategories = useCallback((newCats: Category[]) => {
    setCategories(newCats);
    saveLocalCategories(newCats);
    Promise.all(newCats.map((c, i) => 
      safeFetchJson('/api/categories', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: c.id, order_index: i })
      }).catch(() => {})
    ));
  }, []);

  const handleAddItem = useCallback((newItem: Item) => {
    setItems(prev => {
      const updated = [...prev, newItem];
      saveLocalItems(updated);
      return updated;
    });
    handleSelectItem(newItem);
    safeFetchJson('/api/items', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newItem)
    }).catch(() => {});
  }, [handleSelectItem]);

  const handleUpdateItem = useCallback((id: string, updates: Partial<Item>) => {
    setItems(prev => {
      const updated = prev.map(item => item.id === id ? { ...item, ...updates } : item);
      saveLocalItems(updated);
      return updated;
    });
    setActiveItem(prev => (prev?.id === id ? { ...prev, ...updates } : prev));
    safeFetchJson('/api/items', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, ...updates })
    }).catch(() => {});
  }, []);

  const handleDeleteItem = useCallback((id: string) => {
    setItems(prev => {
      const updated = prev.filter(i => i.id !== id);
      saveLocalItems(updated);
      return updated;
    });
    setActiveItem(prev => (prev?.id === id ? null : prev));
    safeFetchJson('/api/items', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id })
    }).catch(() => {});
  }, []);

  const handleReorderItems = useCallback((newItems: Item[]) => {
    setItems(newItems);
    saveLocalItems(newItems);
    Promise.all(newItems.map((item, i) => 
      safeFetchJson('/api/items', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: item.id, order_index: i })
      }).catch(() => {})
    ));
  }, []);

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
            onSelectItem={handleSelectItem}
            isUnlocked={isUnlocked}
            onLockToggle={() => {
              if (isUnlocked) setIsUnlocked(false);
              else setIsPasswordModalOpen(true);
            }}
            isPinned={isSidebarPinned}
            setIsPinned={setIsSidebarPinned}
            onUpdateCategory={handleUpdateCategory}
            onDeleteCategory={handleDeleteCategory}
            onOpenSettings={() => setIsSettingsOpen(true)}
            onReorderCategories={handleReorderCategories}
            onReorderItems={handleReorderItems}
            onAddCategory={handleAddCategory}
            onAddItem={handleAddItem}
            onDeleteItem={handleDeleteItem}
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
          isUnlocked={isUnlocked}
          isFullscreen={isFullscreen}
          onToggleFullscreen={() => setIsFullscreen(!isFullscreen)}
          isCloudSynced={isCloudSynced}
        />
      </main>

      {isCommandOpen && (
        <CommandPalette 
          items={items} 
          onClose={() => setIsCommandOpen(false)} 
          onSelect={(item) => {
            handleSelectItem(item);
            setIsCommandOpen(false);
          }} 
        />
      )}

      {isSettingsOpen && <SettingsModal onClose={() => setIsSettingsOpen(false)} />}
      {isPasswordModalOpen && (
        <PasswordModal 
          onClose={() => setIsPasswordModalOpen(false)} 
          onSuccess={() => {
            setIsUnlocked(true);
            setIsPasswordModalOpen(false);
          }} 
        />
      )}
    </div>
  );
}