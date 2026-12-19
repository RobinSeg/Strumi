# Feuille de route Strumi

Cette feuille distingue les fonctions présentes, les validations réellement effectuées et les points encore nécessaires avant une bêta privée.

## Carnet de guitare — fonctions existantes
- [x] Ajouter, modifier et supprimer un morceau.
- [x] Titre, artiste, genre et tags personnalisés.
- [x] Recherche, filtres et tri.
- [x] Tablature écrite, image ou lien externe.
- [x] Recherche de morceaux sur YouTube et YouTube Music.
- [x] Lecture des médias déjà associés aux morceaux.
- [ ] Réintroduire éventuellement l'ajout de fichiers personnels après amélioration du stockage et de l'expérience mobile.
- [x] Suggestions de morceaux via iTunes Search API.
- [x] Application installable (PWA) et base du mode hors ligne.
- [x] Sauvegarde/restauration JSON des données de bibliothèque.

## Comptes et données
- [x] Interface e-mail/mot de passe et Google OAuth.
- [x] Schéma Supabase avec règles RLS par utilisateur.
- [x] Bibliothèque locale séparée par compte.
- [x] Synchronisation des fiches et stockage privé des médias.
- [x] Import volontaire de la bibliothèque locale anonyme.
- [x] Tests manuels avec un projet Supabase réel.
- [x] Tests manuels de deux comptes distincts et de plusieurs appareils.
- [x] Tests manuels des images, audios et vidéos après déconnexion/reconnexion.
- [x] Tests manuels de modification et suppression de morceaux.
- [x] Edge Function de migration entre deux sessions confirmées, avec aperçu, confirmation, journal de reprise et conservation de la source.
- [x] Edge Function de suppression du compte et de ses données déployée.
- [x] Sauvegarde conditionnelle atomique pour détecter les modifications concurrentes.
- [x] Pagination de la récupération cloud au-delà de la limite standard de lignes.
- [x] Nettoyage local de suppression de compte avec détection des bases IndexedDB bloquées et reprise au prochain chargement.
- [x] Appliquer la migration SQL `20261216000100_atomic_song_sync.sql` au projet Supabase réel.
- [ ] Valider les conflits de modifications simultanées sur deux appareils réels.
- [ ] Valider la reprise après perte réseau sur appareils réels.
- [ ] Tester RLS et Storage en tentant explicitement d'accéder aux données d'un autre compte.
- [ ] Tester la suppression de compte avec un compte jetable.
- [ ] Valider liaison/déliaison Google et ajout/modification du mot de passe dans tous les cas de connexion.
- [ ] Tester les limites et quotas de stockage.
- [x] Ajouter une interface de résolution explicite des conflits : garder la version locale ou récupérer la version cloud.

## Qualité et automatisation
- [x] Validation statique dans GitHub Actions.
- [x] Playwright Chromium desktop et mobile.
- [ ] Vérifier que la dernière suite Playwright passe après les ajouts de tests de pagination et de conflits.
- [ ] Ajouter des tests automatisés d'intégration contre un projet Supabase de test (RLS, Storage et Edge Functions).
- [ ] Ajouter des scénarios de reprise réseau et de synchronisation concurrente multi-appareils.

## Site de présentation et bêta
- [x] Page d'accueil de présentation.
- [x] Instructions d'installation PWA.
- [ ] Mettre à jour la présentation et la procédure bêta.
- [ ] Vérifier l'accessibilité, l'affichage mobile et les liens avant publication.
- [ ] Préparer une politique de confidentialité et une procédure de signalement des bugs.
- [ ] Organiser un test privé avec un petit groupe avant toute ouverture plus large.

## Communauté de guitaristes — idée future
L'espace communautaire n'est pas nécessaire pour la première bêta du carnet personnel.
- [ ] Définir profils, publications, commentaires et partages.
- [ ] Prévoir signalement, blocage, modération et règles de communauté.
- [ ] Définir les droits d'auteur des tablatures et enregistrements.
- [ ] Tester la sécurité et la vie privée avant toute ouverture publique.

## Publication
La branche de développement reste séparée de `main`. Aucun déploiement public ni aucune fusion ne doit être effectué avant validation des points de sécurité, fiabilité et bêta privée.
