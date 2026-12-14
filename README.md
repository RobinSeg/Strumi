Still thinking...
---------

 Permet de lister toutes les musiques que l'ont a apprises à la guitare et de pouvoir directement les trier par Nom/Artiste/Genre/TagPersonnalisé.
 L'application nous permettra alors de cliquer sur la musique que l'on a ajouté dans notre liste (base de données). 
 Elle affichera alors directement toutes les caractéristiques générale liées à cette musique et donnera la possibilité de stocker la tablature (images importées ou écrites in-app), et affichera directement la recherche vers la musique sur youtube.
 On pourra d'ailleurs aussi importer les fichiers mp3/mp4 de nos interprétations de la musique selectionnées.
 Le gros + de cette application est qu'elle pourra servir de forum entre guitaristes experts et débutants, pour pouvoir partager nos créations, tablatures, reprises, et plus encore !
 
---------

# Strumi 🎸

Le carnet de tous tes morceaux à la guitare : répertoire (titre, artiste, genre, tags), tablatures (écrites, image ou lien), audio/vidéo et suggestions à la saisie. Application web installable (PWA), avec stockage local et synchronisation de compte optionnelle via Supabase.

## Contenu

- `index.html` : page d'accueil avec le bouton « Installer »
- `app/index.html` : l'application
- `manifest.webmanifest`, `sw.js`, `icons/` : installation et mode hors-ligne
- `supabase-config.js`, `supabase/` : configuration et schéma de compte/synchronisation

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


## Comptes et synchronisation (en préparation)

La branche `feat/accounts-auth-foundation` ajoute une interface de connexion par e-mail/mot de passe et Google avec Supabase. Voir [SUPABASE_SETUP.md](SUPABASE_SETUP.md) pour la configuration.

**Important :** cette première étape prépare l'authentification, mais ne synchronise pas encore les morceaux. Ils restent dans le stockage local du navigateur. La synchronisation, la migration des morceaux existants et le stockage cloud des fichiers seront développés séparément avant de présenter Strumi comme multi-appareil.


## Feuille de route

Voir [ROADMAP.md](ROADMAP.md) pour le suivi des comptes, de la synchronisation, de la publication et de l'idée d'espace communautaire.
