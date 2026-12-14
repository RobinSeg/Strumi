# Configuration Supabase de Strumi

Cette branche ajoute l'interface de connexion par e-mail/mot de passe et Google. Elle conserve les suggestions iTunes existantes.

## 1. Créer le projet Supabase
1. Crée un projet sur https://supabase.com/.
2. Dans Project Settings > API, copie l'URL du projet et la clé publishable (ou anon legacy).
3. Renseigne ces valeurs dans `supabase-config.js`.

La clé publishable/anon est destinée au navigateur. N'utilise jamais la clé `service_role` dans le dépôt.

## 2. Activer la connexion e-mail
Dans Authentication > Providers, active Email. Configure la confirmation d'adresse selon ton choix.

## 3. Activer Google
Dans Authentication > Providers > Google, active le fournisseur et renseigne les identifiants OAuth créés dans Google Cloud Console.
Ajoute l'URL de ton application dans Authentication > URL Configuration > Redirect URLs.
Pour tester en local, ajoute aussi l'URL locale utilisée.

## 4. Préparer la base de données
Dans Supabase > SQL Editor, exécute le contenu de `supabase/schema.sql`.
Les règles RLS limitent chaque utilisateur à ses propres lignes.

## État actuel
- L'interface de connexion et création de compte est intégrée.
- La connexion Google et e-mail devient fonctionnelle après configuration Supabase.
- Les suggestions iTunes restent inchangées.
- Les morceaux sont encore stockés dans IndexedDB sur l'appareil : la synchronisation cloud et la migration des données existantes ne sont pas encore implémentées.
- Les images, fichiers audio et vidéo nécessiteront une étape dédiée avec Supabase Storage et des règles d'accès.

Ne considère donc pas cette étape comme une sauvegarde cloud de tes morceaux.
