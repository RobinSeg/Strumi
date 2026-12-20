# Strumi 🎸

Strumi est un carnet de répertoire pour guitaristes : morceaux, artistes, genres, tags, tablatures, enregistrements et suggestions iTunes.

## Fonctionnalités

- Ajouter, modifier, supprimer et rechercher des morceaux.
- Filtrer par genre et tags, trier par titre, artiste ou date.
- Conserver une tablature écrite, une image ou un lien.
- Retrouver les morceaux sur YouTube et YouTube Music.
- Consulter les médias déjà associés aux morceaux (l'ajout de nouveaux fichiers personnels est actuellement désactivé).
- Sauvegarder et restaurer les données des morceaux via JSON.
- Installer Strumi comme application web (PWA) sur ordinateur, Android et iPhone/iPad.
- Utiliser une bibliothèque locale hors connexion.
- En option, connecter un compte Supabase pour synchroniser la bibliothèque entre appareils et stocker les médias dans un espace privé.

## Structure

- `index.html` : page de présentation.
- `app/index.html` : application.
- `manifest.webmanifest`, `sw.js`, `icons/` : installation PWA et cache hors ligne.
- `supabase-config.js`, `supabase/` : configuration publique et schéma de synchronisation.
- `SUPABASE_SETUP.md` : configuration du projet Supabase.
- `ROADMAP.md` : état d'avancement et étapes restantes.

## Développement

Aucune compilation n'est nécessaire : Strumi est une application web HTML/CSS/JavaScript.

Pour lancer un serveur local à la racine du dépôt :

```bash
python -m http.server 8000
```

Puis ouvre `http://localhost:8000/`. Les fonctions PWA nécessitent un contexte sécurisé (HTTPS ou localhost).

Pour lancer les vérifications statiques :

```bash
node scripts/validate.mjs
```

## Configuration Supabase (facultative)

1. Crée un projet Supabase.
2. Active les fournisseurs d'authentification souhaités.
3. Pour une nouvelle base, exécute `supabase/schema.sql`. Pour un projet existant, applique la migration `supabase/migrations/20261216000100_atomic_song_sync.sql` dans le SQL Editor.
4. Remplace les valeurs fictives dans `supabase-config.js` par l'URL du projet et la clé publishable/anon.
5. N'ajoute jamais de clé `service_role` au dépôt ou au navigateur.

Les essais manuels de connexion, comptes multiples, appareils et médias ont déjà été validés. La migration SQL de synchronisation atomique a été appliquée au projet Supabase réel. La bêta reste conditionnée aux essais de conflits réels, à la reprise réseau, à la vérification des permissions RLS/Storage et à un test de suppression avec un compte jetable. Consulte `SUPABASE_SETUP.md` et `ROADMAP.md` pour la checklist à jour.

## Publication

L'hébergement public sera choisi après validation fonctionnelle et sécurité. Le déploiement n'est pas encore considéré comme prêt.
