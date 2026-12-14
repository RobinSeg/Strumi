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
Les règles RLS limitent chaque utilisateur à ses propres lignes. Le script crée aussi un bucket privé `song-media` et des règles d'accès par utilisateur pour les fichiers.

## État actuel
- L'interface de connexion et création de compte est intégrée.
- La connexion Google et e-mail devient fonctionnelle après configuration Supabase.
- Les suggestions iTunes restent inchangées.
- Les morceaux peuvent être synchronisés avec la table Supabase `songs` après configuration. Chaque compte utilise aussi une base IndexedDB locale distincte.
- Les fichiers images/audio/vidéo sont transférés vers le bucket privé `song-media` avec des règles par utilisateur.
- La bibliothèque locale d'avant connexion n'est jamais fusionnée automatiquement : utilise le bouton d'import dans la fenêtre du compte pour la transférer.
- Les images, fichiers audio et vidéo utilisent le bucket privé Supabase Storage `song-media`.

Ne considère donc pas cette étape comme une sauvegarde cloud de tes morceaux.


## Utilisation et limites à connaître
- Les suggestions de morceaux continuent à utiliser l'API iTunes Search publique ; aucune clé API supplémentaire n'est nécessaire.
- Une fois connecté, Strumi utilise une base locale propre à ce compte et synchronise les fiches et les fichiers média avec Supabase.
- La bibliothèque locale anonyme reste séparée. Son transfert est volontaire et se fait avec le bouton d'import de la fenêtre Compte.
- La synchronisation nécessite une connexion réseau. Les modifications locales sont conservées si le réseau tombe ; la reprise automatique est tentée au retour en ligne.
- Cette version doit encore être testée avec un vrai projet Supabase et plusieurs comptes/appareils avant d'être considérée comme prête pour un usage public.
