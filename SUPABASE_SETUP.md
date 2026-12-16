# Configuration Supabase de Strumi

Cette branche ajoute l'interface de connexion par e-mail/mot de passe et Google. Elle conserve les suggestions iTunes existantes.

## 1. Créer le projet Supabase
1. Crée un projet sur https://supabase.com/.
2. Dans Project Settings > API, copie l'URL du projet et la clé publishable (ou anon legacy).
3. Renseigne ces valeurs dans `supabase-config.js`.

La clé publishable/anon est destinée au navigateur. N'utilise jamais la clé `service_role` dans le dépôt.

## 2. Activer la connexion e-mail
Dans Authentication > Providers, active Email. Configure la confirmation d'adresse selon ton choix.

## 3. Activer Google (configuration nécessaire)

Le bouton Google appelle déjà `signInWithOAuth({ provider: "google" })`. Si Supabase répond que le fournisseur est désactivé ou si Google refuse la connexion, termine cette configuration :

1. Dans Google Cloud Console, crée ou sélectionne un projet et configure l'écran de consentement OAuth. Pendant les tests, si l'application est en mode « Testing », ajoute le compte Google de test comme utilisateur test.
2. Crée un identifiant OAuth de type « Application Web ».
3. Dans les URI de redirection autorisés du client OAuth Google, ajoute exactement l'URL de callback affichée dans Supabase > Authentication > Providers > Google. Pour ce projet, elle doit être `https://ellqofxmvkndxodulrmm.supabase.co/auth/v1/callback`.
4. Copie le Client ID et le Client Secret Google dans Supabase > Authentication > Providers > Google, puis active le fournisseur. Ne place jamais le Client Secret dans le dépôt GitHub, dans `supabase-config.js` ou dans le navigateur.
5. Dans Supabase > Authentication > URL Configuration > Redirect URLs, autorise l'adresse de l'application de test : `https://strumi-git-feat-accounts-auth-foundation-robinsegs-projects.vercel.app/**`.
6. Enregistre les réglages. Le Site URL doit rester l'adresse stable de l'application, et non l'URL de callback Supabase.

Pour tester en local, ajoute également l'URL locale exacte utilisée dans Redirect URLs. Le retour OAuth doit revenir vers l'adresse de Strumi, tandis que Google redirige d'abord vers le callback Supabase.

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

## 5. Liaison des méthodes de connexion (en préparation)

Strumi ajoute une rubrique « Méthodes de connexion » dans la fenêtre du compte. Elle permet de consulter les identités associées, de lancer la liaison Google depuis une session déjà ouverte et de délier Google uniquement lorsqu'une autre identité reste disponible.

Avant d'utiliser la liaison manuelle, active **Allow manual linking** dans Supabase Dashboard > Authentication > Settings (le libellé et l'emplacement peuvent évoluer). Cette fonction Supabase est actuellement indiquée comme bêta dans la documentation. La liaison OAuth utilise `supabase.auth.linkIdentity({ provider: 'google' })` et nécessite une session active.

Important : si l'identité Google est déjà attachée à un autre utilisateur Supabase, `linkIdentity()` échoue. La liaison manuelle ne fusionne pas les lignes `songs` ni les fichiers Storage de deux utilisateurs existants. La migration de ces données doit faire l'objet d'une opération serveur dédiée, authentifiée des deux côtés, avec vérification des deux sessions et de la propriété de chaque fichier. Ne jamais déplacer les données en se basant uniquement sur une adresse e-mail et ne jamais exposer la clé `service_role` dans le navigateur.

Le bouton « Ajouter / modifier mon mot de passe » utilise la mise à jour du mot de passe de l'utilisateur connecté. Vérifier le flux avec une session Google avant de considérer cette méthode comme validée.


## 6. Migration sécurisée de deux comptes existants (backend en préparation)

Le dépôt contient maintenant une Edge Function `merge-account-data` qui prépare une copie du compte source vers le compte de destination. Elle exige deux sessions Supabase valides (deux JWT distincts), vérifie que les deux utilisateurs ont la même adresse e-mail confirmée, copie les lignes `songs` et les fichiers référencés dans le bucket privé `song-media`, et conserve intégralement les données source. En cas de collision d'identifiant de morceau, un nouvel identifiant est attribué au morceau copié. Un journal privé rend les copies relançables sans dupliquer les morceaux déjà terminés.

Le journal `account_merge_items` est créé par la version mise à jour de `supabase/schema.sql`. L'Edge Function est configurée avec `verify_jwt = true` et utilise uniquement la clé serveur fournie dans l'environnement Supabase. Cette clé ne doit jamais être ajoutée à `supabase-config.js` ou au navigateur.

**Important :** cette première étape copie les données sans supprimer le compte source ni transférer l'identité OAuth. Elle n'est pas encore reliée à l'interface Strumi : ne lance pas de fusion manuelle et ne supprime aucun utilisateur. Le parcours d'authentification des deux comptes, l'écran de prévisualisation/confirmation, la validation après copie et le transfert final de méthode de connexion doivent être développés et testés avant toute utilisation réelle.

Déploiement ultérieur (après finalisation du parcours UI) : lier le projet Supabase avec la CLI, puis déployer `supabase/functions/merge-account-data`. Exécuter d'abord la mise à jour de `supabase/schema.sql` dans SQL Editor. Ne jamais copier la clé service-role/secret dans le dépôt.
