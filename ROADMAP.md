# Feuille de route Strumi

Ce document distingue les fonctions déjà présentes, celles en cours d'intégration et les idées qui nécessitent encore une conception.

## Carnet de guitare — fonctions existantes
- [x] Ajouter, modifier et supprimer un morceau.
- [x] Titre, artiste, genre et tags personnalisés.
- [x] Recherche, filtres et tri.
- [x] Tablature écrite, image ou lien externe.
- [x] Fichiers audio/vidéo locaux et liens YouTube.
- [x] Suggestions de morceaux via iTunes Search API.
- [x] Application installable (PWA) et base du mode hors ligne.
- [x] Sauvegarde/restauration JSON incluant les médias importés (branche de développement).

## Comptes et données — en cours
- [x] Interface e-mail/mot de passe et Google OAuth.
- [x] Schéma Supabase avec règles RLS par utilisateur.
- [x] Bibliothèque locale séparée par compte.
- [x] Synchronisation des fiches et stockage privé des médias.
- [x] Import volontaire de la bibliothèque locale anonyme.
- [ ] Tester réellement avec un projet Supabase configuré.
- [ ] Valider la gestion des identités : liaison/déliaison Google et ajout/modification du mot de passe.
- [x] Ajouter une première Edge Function sécurisée pour copier les morceaux et médias entre deux sessions confirmées, avec journal de reprise et conservation de la source.
- [ ] Relier la migration à une interface à deux authentifications, prévisualisation et confirmation explicite.
- [ ] Finaliser le transfert de méthode de connexion et le traitement de l'ancien compte après validation complète.
- [ ] Tester deux comptes distincts et plusieurs appareils.
- [ ] Tester les conflits de modifications simultanées.
- [ ] Vérifier les suppressions, les reprises après perte réseau et les limites de stockage.
- [ ] Ajouter une vraie interface de récupération/mise à jour du mot de passe.
- [ ] Prévoir une gestion de quota et des messages clairs en cas d'échec de transfert.

## Site de présentation
- [x] Page d'accueil de présentation.
- [x] Instructions d'installation PWA.
- [ ] Mettre à jour la présentation lorsque les comptes et la synchronisation seront validés.
- [ ] Vérifier l'accessibilité, l'affichage mobile et les liens avant publication.

## Communauté de guitaristes — idée à concevoir
L'idée initiale évoque un espace où les guitaristes débutants et expérimentés pourraient partager leurs créations, tablatures et reprises.
- [ ] Définir les profils et les informations visibles publiquement.
- [ ] Définir les publications, commentaires et partages de tablatures/enregistrements.
- [ ] Prévoir signalement, blocage, modération et règles de communauté avant toute ouverture publique.
- [ ] Prévoir les droits d'auteur : ne pas permettre de publier librement des tablatures ou enregistrements sans autorisation.
- [ ] Protéger la vie privée et éviter l'exposition d'informations personnelles.
- [ ] Tester la sécurité et les permissions avant d'ouvrir la communauté.

## Publication
L'hébergement sera choisi après les tests fonctionnels. Aucun déploiement public ne doit être considéré comme prêt tant que l'authentification, les données, les fichiers et les scénarios hors ligne n'ont pas été vérifiés.
