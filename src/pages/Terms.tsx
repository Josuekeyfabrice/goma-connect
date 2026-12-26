import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';

const Terms = () => (
  <div className="min-h-screen flex flex-col bg-background">
    <Header />
    <main className="flex-1 container mx-auto px-4 py-10 max-w-3xl space-y-4">
      <h1 className="text-3xl font-black font-display">Conditions d'utilisation</h1>
      <p className="text-sm text-muted-foreground">Dernière mise à jour : 26 décembre 2026</p>

      <h2 className="text-xl font-bold pt-2">1. Compte</h2>
      <p className="text-muted-foreground">
        Pour publier une annonce, il faut créer un compte avec des informations vraies.
        Vous êtes responsable de la confidentialité de votre mot de passe.
      </p>

      <h2 className="text-xl font-bold pt-2">2. Annonces</h2>
      <p className="text-muted-foreground">
        Les produits interdits par la loi, les produits dangereux et les annonces trompeuses sont
        interdits. GOMACASCADE peut retirer une annonce qui ne respecte pas ces règles.
      </p>

      <h2 className="text-xl font-bold pt-2">3. Paiement</h2>
      <p className="text-muted-foreground">
        Les paiements se font par Mobile Money. Les fonds sont conservés en séquestre jusqu'à ce
        que l'acheteur confirme la réception du produit.
      </p>

      <h2 className="text-xl font-bold pt-2">4. Échanges</h2>
      <p className="text-muted-foreground">
        La messagerie et les appels servent à discuter d'un produit. Restez courtois. Toute
        personne qui menace ou insulte les autres peut être bloquée ou suspendue.
      </p>

      <h2 className="text-xl font-bold pt-2">5. Responsabilité</h2>
      <p className="text-muted-foreground">
        GOMACASCADE met en relation acheteurs et vendeurs. En cas de litige, contactez le support
        sur WhatsApp au +243 893 645 600. Nous aidons à trouver une solution.
      </p>
    </main>
    <Footer />
  </div>
);

export default Terms;
