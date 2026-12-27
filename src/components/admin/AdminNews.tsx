import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { Loader2, Plus, Trash2, Eye, EyeOff, Newspaper } from 'lucide-react';

type NewsRow = {
  id: string;
  emoji: string | null;
  title: string;
  body: string;
  is_published: boolean;
  published_at: string;
};

// Gestion des actualités : l'assistant IA et la bannière d'accueil les lisent.
export const AdminNews = () => {
  const { toast } = useToast();
  const [rows, setRows] = useState<NewsRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [emoji, setEmoji] = useState('✨');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');

  const load = async () => {
    setLoading(true);
    const { data, error } = await (supabase as any)
      .from('platform_news')
      .select('id, emoji, title, body, is_published, published_at')
      .order('published_at', { ascending: false });
    if (error) {
      toast({ title: 'Erreur', description: error.message, variant: 'destructive' });
    }
    setRows((data || []) as NewsRow[]);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const addNews = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !body.trim()) {
      toast({ title: 'Titre et message obligatoires', variant: 'destructive' });
      return;
    }
    setSaving(true);
    const { error } = await (supabase as any).from('platform_news').insert({
      emoji: emoji.trim().slice(0, 8) || '✨',
      title: title.trim().slice(0, 150),
      body: body.trim().slice(0, 1200),
      is_published: true,
      published_at: new Date().toISOString(),
    });
    setSaving(false);
    if (error) {
      toast({ title: 'Erreur', description: error.message, variant: 'destructive' });
      return;
    }
    toast({ title: 'Actualité publiée', description: 'Cascade et la bannière la montrent tout de suite.' });
    setTitle('');
    setBody('');
    setEmoji('✨');
    load();
  };

  const togglePublished = async (row: NewsRow) => {
    const { error } = await (supabase as any)
      .from('platform_news')
      .update({ is_published: !row.is_published })
      .eq('id', row.id);
    if (error) {
      toast({ title: 'Erreur', description: error.message, variant: 'destructive' });
    } else {
      load();
    }
  };

  const remove = async (row: NewsRow) => {
    if (!confirm(`Supprimer l'actualité « ${row.title} » ?`)) return;
    const { error } = await (supabase as any).from('platform_news').delete().eq('id', row.id);
    if (error) {
      toast({ title: 'Erreur', description: error.message, variant: 'destructive' });
    } else {
      load();
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-lg border bg-card p-4">
        <h2 className="mb-1 flex items-center gap-2 text-lg font-semibold">
          <Newspaper className="h-5 w-5 text-primary" /> Publier une nouveauté
        </h2>
        <p className="mb-4 text-sm text-muted-foreground">
          Elle s'affiche comme petit message à l'ouverture du site. L'assistant IA la connaît
          immédiatement.
        </p>
        <form onSubmit={addNews} className="space-y-3">
          <div className="flex gap-3">
            <div className="w-20 space-y-1">
              <Label htmlFor="news-emoji">Emoji</Label>
              <Input
                id="news-emoji"
                value={emoji}
                onChange={(e) => setEmoji(e.target.value)}
                maxLength={8}
              />
            </div>
            <div className="flex-1 space-y-1">
              <Label htmlFor="news-title">Titre court</Label>
              <Input
                id="news-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={150}
                placeholder="Ex : Nouveau paiement Airtel Money"
              />
            </div>
          </div>
          <div className="space-y-1">
            <Label htmlFor="news-body">Message</Label>
            <textarea
              id="news-body"
              value={body}
              onChange={(e) => setBody(e.target.value)}
              maxLength={1200}
              rows={3}
              placeholder="Expliquez la nouveauté en 1 ou 2 phrases simples."
              className="w-full rounded-md border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
            />
          </div>
          <Button type="submit" disabled={saving} className="gap-2">
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
            Publier
          </Button>
        </form>
      </div>

      <div>
        <h2 className="mb-3 text-lg font-semibold">Actualités publiées ({rows.length})</h2>
        {loading ? (
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        ) : rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">Aucune actualité pour le moment.</p>
        ) : (
          <div className="space-y-3">
            {rows.map((row) => (
              <div
                key={row.id}
                className="flex items-start gap-3 rounded-lg border bg-card p-4"
              >
                <span className="text-2xl leading-none">{row.emoji || '✨'}</span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold">{row.title}</p>
                    <Badge variant={row.is_published ? 'default' : 'secondary'}>
                      {row.is_published ? 'Publiée' : 'Masquée'}
                    </Badge>
                  </div>
                  <p className="mt-1 whitespace-pre-wrap text-sm text-muted-foreground">
                    {row.body}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {new Date(row.published_at).toLocaleString('fr-FR')}
                  </p>
                </div>
                <div className="flex shrink-0 gap-1">
                  <Button
                    size="sm"
                    variant="ghost"
                    title={row.is_published ? 'Masquer' : 'Publier'}
                    onClick={() => togglePublished(row)}
                  >
                    {row.is_published ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    title="Supprimer"
                    onClick={() => remove(row)}
                  >
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default AdminNews;
