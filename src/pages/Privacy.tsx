import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';

const Privacy = () => (
  <div className="min-h-screen flex flex-col bg-background">
    <Header />
    <main className="flex-1 container mx-auto px-4 py-10 max-w-3xl space-y-4">
      <h1 className="text-3xl font-black font-display">Politique de confidentialité</h1>
      <p className="text-sm text-muted-foreground">Dernière mise à jour : 26 décembre 2026</p>

      <h2 className="text-xl font-bold pt-2">1. Données collectées</h2>
      <p className="text-muted-foreground">
        Nous collectons votre nom, votre adresse e-mail, votre numéro de téléphone, vos annonces,
        vos messages et l'historique de vos paiements. Ces données servent uniquement à faire
        fonctionner la plateforme GOMACASCADE.
      </p>

      <h2 className="text-xl font-bold pt-2">2. Utilisation</h2>
      <p className="text-muted-foreground">
        Vos données permettent de créer votre compte, d'afficher vos produits, de vous mettre en
        relation avec les autres utilisateurs et de traiter les paiements Mobile Money.
        Nous ne vendons pas vos données.
      </p>

      <h2 className="text-xl font-bold pt-2">3. Notifications</h2>
      <p className="text-muted-foreground">
        Avec votre accord, votre téléphone reçoit des notifications pour les nouveaux messages et
        les appels entrants. Vous pouvez retirer cet accord dans les réglages de votre navigateur.
      </p>

      <h2 className="text-xl font-bold pt-2">4. Partage</h2>
      <p className="text-muted-foreground">
        Les informations nécessaires au paiement sont transmises à notre partenaire Mobile Money.
        Aucune autre information n'est partagée avec des tiers.
      </p>

      <h2 className="text-xl font-bold pt-2">5. Vos droits</h2>
      <p className="text-muted-foreground">
        Vous pouvez demander l'accès, la correction ou la suppression de vos données en nous
        écrivant sur WhatsApp au +243 893 645 600 ou par e-mail à contact@gomacascade.com.
      </p>
    </main>
    <Footer />
  </div>
);

export default Privacy;
