import supabase from './_supabase.js';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(204).end();

  try {
    if (req.method === 'GET') {
      const { data, error } = await supabase.from('aly_items').select('*').order('order_index', { ascending: true });
      if (error) throw error;
      return res.status(200).json(data);
    }
    if (req.method === 'POST') {
      const { id, category_id, name, type, content, order_index } = req.body;
      const { data, error } = await supabase.from('aly_items').insert({ id, category_id, name, type, content, order_index }).select().single();
      if (error) throw error;
      return res.status(201).json(data);
    }
    if (req.method === 'PUT') {
      const { id, name, content, order_index, category_id, type } = req.body;
      const updateData = {};
      if (name !== undefined) updateData.name = name;
      if (content !== undefined) updateData.content = content;
      if (order_index !== undefined) updateData.order_index = order_index;
      if (category_id !== undefined) updateData.category_id = category_id;
      if (type !== undefined) updateData.type = type;
      const { data, error } = await supabase.from('aly_items').update(updateData).eq('id', id).select().single();
      if (error) throw error;
      return res.status(200).json(data);
    }
    if (req.method === 'DELETE') {
      const { id } = req.body;
      const { error } = await supabase.from('aly_items').delete().eq('id', id);
      if (error) throw error;
      return res.status(200).json({ ok: true });
    }
    res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}