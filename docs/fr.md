# Smarter iKettle

Pilotez vos bouilloires Smarter iKettle depuis Gladys, directement sur votre réseau local : sans cloud, sans compte.

## Installation

1. Dans Gladys, ouvrez **Intégrations**, puis le store des intégrations externes.
2. Cherchez **Smarter iKettle** et cliquez sur **Installer**.
3. Attendez le démarrage du conteneur.

## Configuration

Donnez à chaque bouilloire une **adresse IP fixe** (réservation DHCP sur votre box) : l'adresse identifie l'appareil dans Gladys, une nouvelle adresse crée un nouvel appareil.

Dans l'onglet **Configuration** :

- **Adresses des bouilloires** : les adresses IP séparées par des virgules (`ip:port` si le port n'est pas 2081).
- **Température cible** : atteinte quand vous allumez la bouilloire depuis Gladys (20 à 100 °C).
- **Maintien au chaud** : minutes de maintien après la chauffe (0 à 30, 0 = désactivé).

Le bouton **Tester la connexion** vérifie que chaque bouilloire répond. Ouvrez ensuite l'onglet **Découverte** et ajoutez les bouilloires.

## Utilisation

Chaque bouilloire a un interrupteur **Chauffe** (allumer lance un cycle jusqu'à la température cible, éteindre l'arrête) et un capteur **Température de l'eau**. La bouilloire est lue une fois par minute.

Le protocole de la bouilloire est celui documenté par la communauté, pas par Smarter : si votre bouilloire ne répond pas, consultez les logs et ouvrez un ticket.

## Scènes et tableaux de bord

- Déclencheurs : **Eau prête** (un cycle de chauffe est terminé, avec la température de l'eau) et **Bouilloire injoignable**.
- Actions : **Chauffer l'eau** (température et durée de maintien) et **Arrêter la bouilloire**.
- Widget **Bouilloires** : température de l'eau, état, boutons Faire bouillir / Arrêter.

## Aide

Une question ou un problème ? Demandez sur le [forum de la communauté Gladys](https://community.gladysassistant.com) ou ouvrez un ticket sur le [dépôt GitHub](https://github.com/gboulvin/gladys-smarter-ikettle/issues).
