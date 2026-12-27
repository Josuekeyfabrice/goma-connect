import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { Button } from '@/components/ui/button';
import { MessageCircle, Phone, Mail, MapPin } from 'lucide-react';
import { SUPPORT_WHATSAPP } from '@/components/layout/WhatsAppSupportButton';

const Contact = () => (
  <div className="min-h-screen flex flex-col bg-background">
    <Header />
    <main className="flex-1 container mx-auto px-4 py-10 max-w-3xl space-y-6">
      <div>
        <h1 className="text-3xl font-black font-display">Contact et support</h1>
        <p className="text-muted-foreground mt-2">
          Une question, un problème de paiement ou une commande à suivre ? Écrivez-nous sur WhatsApp,
          nous vous répondons rapidement.
        </p>
      </div>

      <Button asChild size="lg" className="w-full gradient-primary text-primary-foreground gap-2">
        <a
          href={`https://wa.me/${SUPPORT_WHATSAPP}?text=${encodeURIComponent('Bonjour GOMACASCADE, j’ai besoin d’aide.')}`}
          target="_blank"
          rel="noopener noreferrer"
        >
          <MessageCircle className="h-5 w-5" /> Contacter le support sur WhatsApp
        </a>
      </Button>

      <div className="space-y-3 rounded-2xl border p-6">
        <p className="flex items-center gap-3">
          <Phone className="h-5 w-5 text-primary" /> +243 893 645 600 (WhatsApp)
        </p>
        <p className="flex items-center gap-3">
          <Phone className="h-5 w-5 text-primary" /> +243 991 291 980
        </p>
        <p className="flex items-center gap-3">
          <Mail className="h-5 w-5 text-primary" />
          <a href="mailto:josuekey565@gmail.com" className="hover:text-primary transition-colors">
            josuekey565@gmail.com
          </a>
        </p>
        <p className="flex items-center gap-3">
          <MapPin className="h-5 w-5 text-primary" /> Goma, Nord-Kivu, RDC
        </p>
      </div>
    </main>
    <Footer />
  </div>
);

export default Contact;
