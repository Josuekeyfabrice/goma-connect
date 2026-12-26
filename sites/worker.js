// Sert les fichiers statiques de l'application GOMACASCADE (dossier dist).
export default {
  async fetch(request, env) {
    return env.ASSETS.fetch(request);
  },
};
