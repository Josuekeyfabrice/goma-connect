import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';

const About = () => (
  <div className="min-h-screen flex flex-col bg-background">
    <Header />
    <main className="flex-1 container mx-auto px-4 py-10 max-w-3xl space-y-4">
      <h1 className="text-3xl font-black font-display">À propos de GOMACASCADE</h1>
      <p className="text-muted-foreground">
        GOMACASCADE est la plateforme d'achat et de vente en ligne de Goma et de ses environs.
        Elle permet aux vendeurs de présenter leurs produits et aux clients de les trouver,
        de discuter avec le vendeur et de payer par Mobile Money.
      </p>
      <p className="text-muted-foreground">
        Notre objectif est de rendre le commerce local plus simple, plus sûr et plus rapide
        pour tous les habitants du Nord-Kivu.
      </p>
    </main>
    <Footer />
  </div>
);

export default About;
