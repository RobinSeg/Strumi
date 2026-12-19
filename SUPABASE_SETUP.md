# Configuration Supabase de Strumi

Ce document décrit la configuration actuellement utilisée par la branche de développement `feat/accounts-auth-foundation`.

## 1. Projet et clé navigateur

Dans Supabase > Project Settings > API, Strumi utilise :
- l'URL du projet ;
- la clé publishable (ou l'ancienne clé anon).

Ces deux valeurs sont présentes dans `supabase-config.js`. Elles sont publiques par conception et protégées par les règles RLS. **Ne place jamais une clé secrète/service_role dans le navigateur ou dans GitHub.**

## 2. Authentification

Dans Authentication > Providers :
- active Email ;
- configure la confirmation d'adresse ;
- active Google et configure le Client ID / Client Secret dans Supabase.

Dans Google Cloud Console, l'URI de callback autorisée est :
`https://ellqofxmvkndxodulrmm.supabase.co/auth/v1/callback`.

Dans Supabase > Authentication > URL Configuration, autorise l'URL de prévisualisation Strumi et les URL locales nécessaires. Ne confonds pas l'URL de l'application avec l'URL de callback Supabase.

## 3. Schéma, RLS et stockage

Le schéma complet est dans `supabase/schema.sql`. Il définit :
- la table `songs`, avec une ligne appartenant à un seul utilisateur ;
- les règles RLS de lecture, insertion, modification et suppression ;
- le bucket privé `song-media` ;
- les règles Storage qui limitent chaque utilisateur au dossier portant son identifiant ;
- le journal privé `account_merge_items` pour la migration de bibliothèques ;
- la fonction SQL `save_song_if_unchanged`, utilisée pour empêcher une modification concurrente d'écraser silencieusement une version plus récente.

### Migration de synchronisation atomique

Cette migration a été appliquée au projet Supabase réel. Pour une nouvelle installation ou un autre projet, exécute dans Supabase > SQL Editor le fichier :

`supabase/migrations/20261216000100_atomic_song_sync.sql`

Cette migration ajoute la fonction atomique de sauvegarde conditionnelle. Elle ne supprime aucune donnée. Le même SQL est également inclus à la fin de `supabase/schema.sql` pour les nouvelles installations.

La fonction utilise SECURITY DEFINER avec un search_path fixe, vérifie explicitement l'identité via `auth.uid()` et n'écrit que pour cet utilisateur. Les droits INSERT/UPDATE directs sont retirés aux rôles clients : les écritures passent par cette RPC contrôlée. Une modification n'est acceptée que si la version cloud correspond à la version précédemment chargée.

## 4. Edge Functions

Les deux fonctions suivantes sont présentes et ont été déployées sur le projet Strumi :
- `merge-account-data` : vérifie séparément les sessions source et destination, exige la même adresse e-mail confirmée, copie les morceaux et les médias et conserve la source ;
- `delete-account-data` : vérifie la session, supprime les fichiers Storage, les morceaux et le journal de migration, puis supprime le compte Auth en dernier.

La configuration du dépôt utilise `verify_jwt = false` pour ces deux fonctions, car chacune vérifie elle-même le jeton transmis auprès de Supabase Auth avant toute opération privilégiée. Les clés serveur restent exclusivement dans les secrets de l'environnement Edge Functions.

Après une modification du code d'une fonction, déploie uniquement la fonction concernée depuis la racine du dépôt :

```powershell
supabase functions deploy merge-account-data
supabase functions deploy delete-account-data
supabase functions list
```

Ne redéploie pas les fonctions si leur code n'a pas changé.

## 5. État fonctionnel validé

Les essais manuels déjà effectués sur le projet réel ont validé :
- connexion e-mail et Google ;
- deux comptes distincts ;
- synchronisation entre plusieurs appareils ;
- ajout et modification des morceaux ;
- persistance des images, audios et vidéos après déconnexion/reconnexion ;
- suppression de morceaux.

Les nouveaux contrôles de concurrence et la pagination doivent encore être vérifiés avec le vrai projet Supabase après application de la migration SQL. Les tests Playwright utilisent un faux client Supabase : ils valident les parcours navigateur, pas les permissions réelles du projet.

## 6. Migration d'une ancienne bibliothèque

Dans Paramètres > Récupérer une ancienne bibliothèque, l'utilisateur peut :
1. vérifier l'ancien compte e-mail/mot de passe ;
2. afficher un aperçu sans modifier les données ;
3. confirmer explicitement la copie vers le compte actuellement connecté.

La migration copie les morceaux et les médias. Elle conserve le compte source et ne fusionne pas automatiquement les identités Auth. Les opérations sont journalisées afin de pouvoir reprendre une copie interrompue.

## 7. Suppression du compte

La suppression définitive exige la phrase exacte « Supprimer mon compte ». L'Edge Function vérifie elle-même le jeton et supprime les données serveur avant l'utilisateur Auth.

Après confirmation côté serveur, Strumi efface aussi la base IndexedDB propre au compte. Si un autre onglet garde cette base ouverte, l'application conserve un marqueur local et réessaie le nettoyage au prochain chargement. L'utilisateur doit alors fermer les autres onglets Strumi et recharger l'application.

**Ne teste jamais la suppression sur le compte principal : utilise un compte jetable dont les données peuvent être perdues.**

## 8. Points restant à valider avant la bêta

- appliquer la migration SQL de synchronisation atomique ;
- vérifier les conflits avec deux appareils réellement utilisés en même temps ;
- vérifier la reprise après une coupure réseau ;
- tester la suppression de compte avec un compte jetable ;
- terminer les tests réels des permissions RLS et Storage avec deux comptes distincts ;
- vérifier les quotas et les limites de stockage du projet.

