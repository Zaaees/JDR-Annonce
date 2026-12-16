# Bot Discord — Annonces & Sondages de Sessions JDR

Bot Discord affichant en permanence un **Méga-Dashboard visuel** (généré en PNG) de toutes les tables de JDR actives, avec gestion des joueurs par `@Rôle` Discord et sondages hebdomadaires automatisés.

## Configuration

1. Créez une application sur le [Portail Développeur Discord](https://discord.com/developers/applications).
2. Dans l'onglet **Bot** :
   - Activez **Server Members Intent** (indispensable pour que le bot récupère automatiquement les joueurs appartenant au `@Rôle` de chaque JDR).
   - Copiez le **Token** du bot.
3. Dupliquez le fichier `.env.example` en `.env` et collez votre token :
   ```env
   DISCORD_TOKEN=votre_token_ici
   GUILD_ID=id_de_votre_serveur_discord
   ```
4. Invitez le bot sur votre serveur avec les scopes `bot` et `applications.commands` (permissions : *Voir les salons*, *Envoyer des messages*, *Joindre des fichiers*, *Gérer les messages*, *Mentionner @everyone, @here et tous les rôles*, *Gérer les événements* pour la création automatique des événements Discord).
5. Lancez le bot :
   ```bash
   npm start
   ```

## Commandes

- `/jdr salon salon:#prochaines-sessions` : Définit le salon où le tableau permanent est affiché.
- `/jdr creer nom:"L'Odyssée des Dragons" role:@Table-Dragons heure:"21h00" theme:Fantasy banniere:(image optionnelle)` : Crée un JDR lié au rôle indiqué, met à jour l'image et ping le rôle pour ouvrir le sondage.
- `/jdr banniere role:@Table-Dragons image:(nouvelle image)` : Change l'image de fond d'une table.

## Fonctionnement

- **Vote réservé au `@Rôle`** : En sélectionnant une table sous l'image, seuls les membres possédant le `@Rôle` de ce JDR peuvent voter parmi les 7 jours de la semaine ou choisir **`Semaine prochaine`**.
- **Plage horaire par jour** : Après avoir coché ses jours (**Suivant →**), le joueur indique pour chaque jour *Disponible dès…* / *Jusqu'à…* (14h00 → 01h00, par pas de 30 min). Un menu en haut choisit le jour réglé (avec sa plage ou *« à définir »*), et **Copier sur tous les jours** applique la même plage partout. La dernière plage de chaque jour de la semaine (lundi, mardi…) est préremplie aux votes suivants.
- **Validation automatique** : Dès que tous les membres du `@Rôle` sont disponibles sur un même jour **et** ont au moins 3h communes ce jour-là, le bot verrouille automatiquement le jour et ping le `@Rôle`. L'heure de début est celle du MJ si elle tient dans le créneau commun, sinon l'heure la plus proche qui laisse 3h de jeu ; l'heure habituelle du MJ revient à la relance du sondage. Un jour commun sans 3h communes est traité comme une absence de jour commun (report, avec le motif *« Pas de créneau de 3h commun »*).
- **Report automatique** : Si un joueur sélectionne **`Semaine prochaine`** (sans attendre les autres) ou si tous ont voté sans aucun jour commun, le sondage passe automatiquement à la semaine suivante et ping le `@Rôle`.
- **Limite de 2 semaines** : Si aucune disponibilité n'est trouvée sur 2 semaines consécutives, la bannière affiche *« Joueurs non disponibles jusqu'au XX. »* et reste en attente jusqu'à ce que le MJ relance le sondage ou définisse une date.
- **Relance après session** : Dès qu'une session confirmée est terminée, le sondage de la semaine suivante se relance automatiquement avec un ping du `@Rôle`.
- **Conflits ciblés par participant** : Deux tables peuvent jouer le même jour tant qu'elles n'ont aucun joueur ni MJ en commun. Dès qu'une personne participe aux deux (joueur ou MJ), le jour est réservé et l'arbitrage automatique (choix préventif, permutation) s'applique.
- **Événements Discord automatiques** : Chaque session confirmée crée un événement Discord natif (rappel natif, visible dans la liste des événements). Il est déplacé si la date ou l'heure change, et supprimé si la date est retirée, la session terminée ou la table supprimée. Nécessite la permission *Gérer les événements*.
- **Relance des retardataires** : Dans l'espace MJ, le bouton **🔔 Relancer les retardataires** mentionne uniquement les joueurs qui n'ont pas encore voté. Une seule relance reste visible à la fois (la précédente est remplacée) avec un délai minimum de 6 h entre deux relances.
- **Compteur d'affluence** : Dans le panneau de vote, chaque jour affiche `(x/N)` : nombre de joueurs disponibles ce jour-là sur le total de la table.
- **Votes simultanés sécurisés** : Les votes et actions MJ d'un même serveur sont traités l'un après l'autre (file d'attente), sans perte de vote ni doublon de message.

## Route publique pour le widget

- `GET /prochain-jdr` (lecture seule) renvoie la prochaine séance confirmée qui n'est pas encore terminée, tous serveurs confondus :
  ```json
  {"titre": "L'ODYSSÉE DES DRAGONS", "debut": "2026-12-20T20:30:00+01:00", "fin": "2026-12-21T00:30:00+01:00", "jeu": null, "lien": "https://discord.com/channels/<serveur>/<salon>/<message>"}
  ```
  ou `{"titre": null}` s'il n'y a aucune séance à venir. La fin est le début + 4 h (comme l'événement Discord), `jeu` vaut toujours `null` (le bot ne connaît pas le système de jeu), et `lien` pointe vers l'annonce de confirmation (à défaut, le tableau). Aucun token, pseudo ni identifiant de joueur n'est renvoyé.
