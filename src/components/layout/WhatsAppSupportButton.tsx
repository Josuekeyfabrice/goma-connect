import { MessageCircle } from 'lucide-react';

export const SUPPORT_WHATSAPP = '243893645600';

// Bouton flottant de support WhatsApp, visible sur toutes les pages.
export const WhatsAppSupportButton = () => {
  const url = `https://wa.me/${SUPPORT_WHATSAPP}?text=${encodeURIComponent(
    'Bonjour GOMACASCADE, j’ai besoin d’aide.'
  )}`;

  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Contacter le support sur WhatsApp"
      className="fixed bottom-5 right-4 z-50 flex h-14 w-14 items-center justify-center rounded-full bg-[#25D366] text-white shadow-xl transition-transform hover:scale-105"
    >
      <MessageCircle className="h-7 w-7" />
    </a>
  );
};
