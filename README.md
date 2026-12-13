# Strumi 🎸

Le carnet de tous tes morceaux à la guitare : répertoire (titre, artiste, genre, tags), tablatures (écrites, image ou lien), audio/vidéo, suggestions à la saisie. Application web installable (PWA), sans serveur : tes données restent dans ton navigateur.

## Contenu

- `index.html` : page d'accueil avec le bouton « Installer »
- `app/index.html` : l'application
- `manifest.webmanifest`, `sw.js`, `icons/` : installation et mode hors-ligne

## Mettre en ligne (GitHub Pages, gratuit)

1. Sur github.com, crée un dépôt **public** nommé `strumi` (sans README).
2. Envoie les fichiers, au choix :
   - **Interface web** : « uploading an existing file », glisse tout le contenu du dossier (pas le dossier lui-même), puis « Commit changes ».
   - **Terminal**, depuis ce dossier :
     ```
     git init && git add . && git commit -m "Strumi"
     git branch -M main
     git remote add origin https://github.com/TON_PSEUDO/strumi.git
     git push -u origin main
     ```
3. Dans le dépôt : Settings → Pages → Source : « Deploy from a branch », branche `main`, dossier `/ (root)`.
4. Après une minute, le site est sur `https://TON_PSEUDO.github.io/strumi/`.

## Notes

- Suggestions : API publique iTunes Search (sans clé). Les genres sont traduits par la table `GENRES` dans `app/index.html`.
- Pour publier une mise à jour, modifie les fichiers et change `strumi-v1` dans `sw.js` (ex. `strumi-v2`).
- Prochaine étape prévue : comptes (email / Google) et synchronisation entre appareils.
