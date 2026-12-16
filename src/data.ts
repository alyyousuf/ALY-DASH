import { supabase } from './supabase';
import type { Category, Item } from './App';

function getClient() {
  if (!supabase) throw new Error('Supabase is not configured');
  return supabase;
}

export async function listCategories() {
  const { data, error } = await getClient()
    .from('aly_categories')
    .select('*')
    .order('order_index', { ascending: true });
  if (error) throw error;
  return data as Category[];
}

export async function listItems() {
  const { data, error } = await getClient()
    .from('aly_items')
    .select('*')
    .order('order_index', { ascending: true });
  if (error) throw error;
  return data as Item[];
}

export async function createCategory(category: Category) {
  const { error } = await getClient().from('aly_categories').insert(category);
  if (error) throw error;
}

export async function updateCategory(id: string, updates: Partial<Category>) {
  const { error } = await getClient().from('aly_categories').update(updates).eq('id', id);
  if (error) throw error;
}

export async function deleteCategory(id: string) {
  const { error } = await getClient().from('aly_categories').delete().eq('id', id);
  if (error) throw error;
}

export async function createItem(item: Item) {
  const { error } = await getClient().from('aly_items').insert(item);
  if (error) throw error;
}

export async function updateItem(id: string, updates: Partial<Item>) {
  const { error } = await getClient().from('aly_items').update(updates).eq('id', id);
  if (error) throw error;
}

export async function deleteItem(id: string) {
  const { error } = await getClient().from('aly_items').delete().eq('id', id);
  if (error) throw error;
}
