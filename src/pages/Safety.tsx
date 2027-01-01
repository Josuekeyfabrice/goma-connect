import { Link } from 'react-router-dom';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { BadgeCheck, ShieldCheck, AlertTriangle, MessageCircle, Search, Wallet } from 'lucide-react';
import { SUPPORT_WHATSAPP } from '@/components/layout/WhatsAppSupportButton';

const Safety = () => (
  <div className="min-h-screen flex flex-col bg-background">
    <Header />
    <main className="flex-1 container mx-auto px-4 py-10 max-w-3xl space-y-8">
      <div className="space-y-2">
        <h1 className="text-3xl font-black font-display">Comment acheter en sécurité</h1>
        <p className="text-muted-foreground">
          Sur GOMACASCADE, vous pouvez acheter en confiance. Voici trois règles simples à suivre.
        </p>
      </div>

      {/* 1. Badge Vérifié */}
      <section className="rounded-xl border bg-card p-6 shadow-sm space-y-3">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-primary/10">
            <BadgeCheck className="h-6 w-6 text-primary" />
          </div>
          <h2 className="text-xl font-bold">1. Regardez le badge « Vérifié »</h2>
        </div>
        <p className="text-muted-foreground">
          Certains vendeurs sont contrôlés par l'équipe GOMACASCADE. Leur profil et leurs annonces
          portent la mention <span className="font-semibold text-primary">Vérifié</span>.
        </p>
        <p className="text-muted-foreground">
          Un vendeur vérifié a donné une vraie identité et un vrai numéro de téléphone. Les annonces
          d'un vendeur vérifié sont plus sûres. Préférez-les quand vous le pouvez.
        </p>
        <p className="text-sm text-muted-foreground">
          Attention : le badge ne remplace pas votre jugement. Lisez la description, regardez les
          photos et posez vos questions avant de payer.
        </p>
      </section>

      {/* 2. Paiement dans l'application */}
      <section className="rounded-xl border bg-card p-6 shadow-sm space-y-3">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-primary/10">
            <ShieldCheck className="h-6 w-6 text-primary" />
          </div>
          <h2 className="text-xl font-bold">2. Payez toujours dans l'application</h2>
        </div>
        <p className="text-muted-foreground">
          Sur la fiche du produit, appuyez sur « Acheter de manière sécurisée » puis sur « Payer par
          Mobile Money ». Vous envoyez l'argent à un numéro GOMACASCADE affiché à l'écran. Ensuite,
          vous envoyez la capture du paiement. L'équipe GOMACASCADE vérifie le paiement sur son
          téléphone.
        </p>
        <ul className="list-disc pl-5 space-y-2 text-muted-foreground">
          <li>N'envoyez l'argent qu'aux numéros affichés dans l'application.</li>
          <li>Votre argent est bloqué en sécurité. Le vendeur ne le reçoit pas tout de suite.</li>
          <li>Confirmez la réception seulement quand vous avez reçu et vérifié le produit.</li>
          <li>L'argent est libéré au vendeur seulement après votre confirmation.</li>
          <li>En cas de problème, vous pouvez ouvrir un litige avant de confirmer.</li>
        </ul>
        <div className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-100">
          <strong>N'envoyez jamais d'argent directement au vendeur</strong> (ni par Mobile Money, ni
          par un autre canal). Un paiement fait hors application n'est pas protégé.
        </div>
        <div className="rounded-lg border border-red-300 bg-red-50 p-4 text-sm text-red-900 dark:border-red-700 dark:bg-red-950/40 dark:text-red-100">
          <strong>Gardez votre capture et le numéro de transaction Mobile Money.</strong>{' '}
          Si le paiement est rejeté, le motif s'affiche dans « Mes Transactions » et vous pouvez
          envoyer une nouvelle preuve. Si le vendeur vous demande un paiement direct, refusez et
          signalez-le au support.
        </div>
      </section>

      {/* 3. Litige */}
      <section className="rounded-xl border bg-card p-6 shadow-sm space-y-3">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-primary/10">
            <AlertTriangle className="h-6 w-6 text-primary" />
          </div>
          <h2 className="text-xl font-bold">3. Ouvrez un litige en cas de problème</h2>
        </div>
        <p className="text-muted-foreground">
          Le produit ne correspond pas à l'annonce ? Il n'arrive pas ? Ouvrez un litige avant de
          confirmer la réception. Voici les étapes :
        </p>
        <ol className="list-decimal pl-5 space-y-2 text-muted-foreground">
          <li>Allez dans « Mes Transactions ».</li>
          <li>Trouvez la commande concernée.</li>
          <li>Appuyez sur « Signaler un litige ».</li>
          <li>Décrivez le problème clairement.</li>
        </ol>
        <p className="text-muted-foreground">
          Pendant un litige, l'argent reste bloqué. L'équipe GOMACASCADE examine la situation avec
          l'acheteur et le vendeur. Elle peut rembourser l'acheteur ou libérer l'argent au vendeur.
        </p>
        <p className="text-muted-foreground">
          Vous pouvez aussi nous écrire sur WhatsApp au +243 893 645 600. Nous vous aidons à trouver
          une solution.
        </p>
      </section>

      {/* Conseils */}
      <section className="rounded-xl border bg-card p-6 shadow-sm space-y-3">
        <h2 className="text-xl font-bold">Conseils utiles</h2>
        <ul className="list-disc pl-5 space-y-2 text-muted-foreground">
          <li>Rencontrez le vendeur dans un lieu public et sûr, si possible.</li>
          <li>Vérifiez le produit avant de confirmer la réception.</li>
          <li>Gardez les messages dans l'application : ils servent de preuve en cas de litige.</li>
          <li>Signalez une annonce suspecte au support.</li>
        </ul>
      </section>

      {/* Actions */}
      <div className="flex flex-wrap gap-3">
        <Link
          to="/search"
          className="inline-flex items-center gap-2 rounded-lg gradient-primary px-5 py-3 text-sm font-semibold text-primary-foreground"
        >
          <Search className="h-4 w-4" /> Voir les produits
        </Link>
        <Link
          to="/transactions"
          className="inline-flex items-center gap-2 rounded-lg border bg-card px-5 py-3 text-sm font-semibold hover:bg-muted"
        >
          <Wallet className="h-4 w-4" /> Mes Transactions
        </Link>
        <a
          href={`https://wa.me/${SUPPORT_WHATSAPP}?text=${encodeURIComponent("Bonjour GOMACASCADE, j'ai une question sur un achat.")}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 rounded-lg border bg-card px-5 py-3 text-sm font-semibold hover:bg-muted"
        >
          <MessageCircle className="h-4 w-4 text-[#25D366]" /> Support WhatsApp
        </a>
      </div>
    </main>
    <Footer />
  </div>
);

export default Safety;
