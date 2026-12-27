import { useEffect, useRef, useState } from 'react';
import { Sparkles, X, Send, Loader2, RotateCcw, MessageCircle } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { SUPPORT_WHATSAPP } from '@/components/layout/WhatsAppSupportButton';

type NewsItem = {
  id: string;
  emoji: string | null;
  title: string;
  body: string;
  published_at: string;
};

type ChatMessage = { role: 'user' | 'assistant'; content: string };

const NEWS_SEEN_KEY = 'gomacascade_news_seen_v1';
const SUPPORT_LINK = `https://wa.me/${SUPPORT_WHATSAPP}?text=${encodeURIComponent(
  'Bonjour GOMACASCADE, j’ai besoin d’aide.'
)}`;

const SUGGESTIONS = [
  'Comment acheter un produit ?',
  'Comment vendre ?',
  'Comment payer par Mobile Money ?',
  'Quoi de neuf sur GOMACASCADE ?',
  'Comment retirer mon argent ?',
];

// Petit rendu du texte de l'IA : gras **texte** et listes simples.
const RichText = ({ text }: { text: string }) => {
  const lines = text.split('\n');
  return (
    <div className="space-y-1.5 text-[13.5px] leading-relaxed">
      {lines.map((line, i) => {
        if (!line.trim()) return <div key={i} className="h-1" />;
        const bullet = /^\s*([-*•])\s+/.test(line);
        const heading = /^\s*#{1,6}\s+/.test(line);
        let clean = bullet
          ? line.replace(/^\s*[-*•]\s+/, '')
          : heading
            ? line.replace(/^\s*#{1,6}\s+/, '')
            : line;
        clean = clean.replace(/`/g, '');
        const parts = clean.split(/(\*\*[^*]+\*\*)/g).filter(Boolean);
        const content = parts.map((part, j) =>
          part.startsWith('**') && part.endsWith('**') ? (
            <strong key={j}>{part.slice(2, -2)}</strong>
          ) : (
            <span key={j}>{part}</span>
          )
        );
        if (heading) {
          return (
            <p key={i} className="font-semibold text-foreground">
              {content}
            </p>
          );
        }
        if (bullet) {
          return (
            <div key={i} className="flex gap-2">
              <span className="mt-[2px] shrink-0">•</span>
              <span>{content}</span>
            </div>
          );
        }
        return <p key={i}>{content}</p>;
      })}
    </div>
  );
};

export const AiAssistant = () => {
  const [open, setOpen] = useState(false);
  const [news, setNews] = useState<NewsItem[]>([]);
  const [showBanner, setShowBanner] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorText, setErrorText] = useState('');
  const greeted = useRef(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  // Charge les actualités publiées.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { data } = await (supabase as any)
          .from('platform_news')
          .select('id, emoji, title, body, published_at')
          .eq('is_published', true)
          .lte('published_at', new Date().toISOString())
          .order('published_at', { ascending: false })
          .limit(5);
        if (cancelled) return;
        const list = (data || []) as NewsItem[];
        setNews(list);
        if (list.length > 0) {
          let seen = '';
          try {
            seen = localStorage.getItem(NEWS_SEEN_KEY) || '';
          } catch {
            /* stockage indisponible */
          }
          if (seen !== list[0].id) setShowBanner(true);
        }
      } catch {
        /* pas bloquant */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Message d'accueil avec les nouveautés.
  useEffect(() => {
    if (open && !greeted.current) {
      greeted.current = true;
      const first = news[0];
      const welcome = first
        ? `👋 Bonjour ! Je suis Cascade, l'assistant IA de GOMACASCADE. Je réponds à vos questions et je vous explique chaque service, pas à pas.\n\n✨ Nouveauté : ${first.emoji || '✨'} **${first.title}**\n${first.body}\n\nQue voulez-vous savoir ?`
        : "👋 Bonjour ! Je suis Cascade, l'assistant IA de GOMACASCADE. Je réponds à vos questions et je vous explique chaque service, pas à pas.\n\nQue voulez-vous savoir ?";
      setMessages([{ role: 'assistant', content: welcome }]);
    }
  }, [open, news]);

  // Marque les actualités comme vues quand le chat est ouvert.
  useEffect(() => {
    if (open && news.length > 0) {
      try {
        localStorage.setItem(NEWS_SEEN_KEY, news[0].id);
      } catch {
        /* stockage indisponible */
      }
      setShowBanner(false);
    }
  }, [open, news]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading, open]);

  const send = async (raw?: string) => {
    const content = (raw ?? input).trim();
    if (!content || loading) return;
    setInput('');
    setErrorText('');
    const history: ChatMessage[] = [...messages, { role: 'user', content }];
    setMessages(history);
    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('ai-assistant', {
        body: {
          messages: history
            .filter((m) => m.content.trim())
            .slice(-12)
            .map((m) => ({ role: m.role, content: m.content })),
        },
      });

      if (error) {
        let info: any = null;
        try {
          const ctx = (error as any).context;
          if (ctx && typeof ctx.json === 'function') info = await ctx.json();
        } catch {
          /* corps d'erreur illisible */
        }
        const fallback =
          info?.message ||
          "L'assistant n'a pas pu répondre. Réessayez ou écrivez au support WhatsApp +243 893 645 600.";
        setErrorText(fallback);
        return;
      }

      const reply = (data as any)?.reply;
      if (!reply) {
        setErrorText(
          "L'assistant n'a pas pu répondre. Réessayez ou écrivez au support WhatsApp +243 893 645 600."
        );
        return;
      }
      setMessages((prev) => [...prev, { role: 'assistant', content: reply }]);
    } catch {
      setErrorText(
        "Connexion impossible. Vérifiez votre internet puis réessayez, ou écrivez au support WhatsApp."
      );
    } finally {
      setLoading(false);
    }
  };

  const reset = () => {
    greeted.current = false;
    setMessages([]);
    setErrorText('');
    setOpen(false);
    setTimeout(() => setOpen(true), 0);
  };

  const latest = news[0];

  return (
    <>
      {/* Petit message d'annonce des nouveautés à l'ouverture */}
      {showBanner && !open && latest && (
        <div className="fixed bottom-24 right-3 z-50 w-[calc(100%-1.5rem)] max-w-[290px] rounded-2xl border border-primary/30 bg-background p-3 shadow-2xl animate-fade-in sm:right-4">
          <div className="flex items-start gap-2">
            <span className="text-xl leading-none">{latest.emoji || '✨'}</span>
            <button
              type="button"
              onClick={() => setOpen(true)}
              className="flex-1 text-left"
            >
              <span className="block text-[10px] font-bold uppercase tracking-wide text-primary">
                Nouveauté GOMACASCADE
              </span>
              <span className="mt-0.5 block text-sm font-bold leading-snug text-foreground">
                {latest.title}
              </span>
              <span className="mt-1 block text-xs text-muted-foreground">
                Touchez pour demander à Cascade →
              </span>
            </button>
            <button
              type="button"
              aria-label="Fermer l'annonce"
              onClick={() => setShowBanner(false)}
              className="rounded-full p-1 text-muted-foreground hover:bg-muted"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Bouton flottant (à côté de WhatsApp) */}
      {!open && (
        <button
          type="button"
          aria-label="Ouvrir l'assistant IA GOMACASCADE"
          onClick={() => setOpen(true)}
          className="fixed bottom-5 right-[4.75rem] z-50 flex h-14 w-14 items-center justify-center rounded-full gradient-primary text-primary-foreground shadow-xl transition-transform hover:scale-105"
        >
          <Sparkles className="h-7 w-7" />
        </button>
      )}

      {/* Fenêtre de chat */}
      {open && (
        <div className="fixed inset-x-3 bottom-3 z-[70] flex h-[78vh] max-h-[640px] flex-col overflow-hidden rounded-2xl border bg-background shadow-2xl sm:inset-x-auto sm:bottom-4 sm:right-4 sm:w-[400px]">
          {/* En-tête */}
          <div className="flex items-center gap-3 border-b bg-gradient-to-r from-primary to-accent px-4 py-3 text-primary-foreground">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-white/20">
              <Sparkles className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold leading-tight">Cascade — Assistant IA</p>
              <p className="text-[11px] opacity-90">GOMACASCADE · répond à toute heure</p>
            </div>
            <button
              type="button"
              aria-label="Effacer la conversation"
              onClick={reset}
              className="rounded-full p-2 hover:bg-white/20"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label="Fermer l'assistant"
              onClick={() => setOpen(false)}
              className="rounded-full p-2 hover:bg-white/20"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Messages */}
          <div className="flex-1 space-y-3 overflow-y-auto px-3 py-4">
            {messages.map((m, i) => (
              <div
                key={i}
                className={
                  m.role === 'user'
                    ? 'ml-auto max-w-[85%] rounded-2xl rounded-br-sm bg-primary px-3 py-2 text-primary-foreground'
                    : 'mr-auto max-w-[92%] rounded-2xl rounded-bl-sm bg-muted px-3 py-2 text-foreground'
                }
              >
                {m.role === 'assistant' ? (
                  <RichText text={m.content} />
                ) : (
                  <p className="whitespace-pre-wrap text-[13.5px] leading-relaxed">{m.content}</p>
                )}
              </div>
            ))}

            {loading && (
              <div className="mr-auto flex max-w-[85%] items-center gap-2 rounded-2xl rounded-bl-sm bg-muted px-3 py-2 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" />
                Cascade écrit…
              </div>
            )}

            {errorText && (
              <div className="mr-auto max-w-[92%] space-y-2 rounded-2xl border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-foreground">
                <p>{errorText}</p>
                <a
                  href={SUPPORT_LINK}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-primary"
                >
                  <MessageCircle className="h-4 w-4" /> Écrire au support WhatsApp
                </a>
              </div>
            )}

            {messages.length <= 1 && !loading && !errorText && (
              <div className="flex flex-wrap gap-2 pt-1">
                {SUGGESTIONS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => send(s)}
                    className="rounded-full border bg-background px-3 py-1.5 text-xs font-medium text-foreground hover:border-primary hover:text-primary"
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}

            <div ref={bottomRef} />
          </div>

          {/* Saisie */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              send();
            }}
            className="flex items-end gap-2 border-t bg-background p-3"
          >
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  send();
                }
              }}
              rows={1}
              maxLength={1500}
              placeholder="Écrivez votre question…"
              className="max-h-24 min-h-[44px] flex-1 resize-none rounded-xl border bg-background px-3 py-2.5 text-sm outline-none focus:border-primary"
            />
            <Button
              type="submit"
              size="icon"
              disabled={loading || !input.trim()}
              aria-label="Envoyer"
              className="h-11 w-11 shrink-0 gradient-primary text-primary-foreground"
            >
              {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Send className="h-5 w-5" />}
            </Button>
          </form>
        </div>
      )}
    </>
  );
};

export default AiAssistant;
