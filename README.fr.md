# Transcendence

## Contexte

_Ce projet a été réalisé dans le cadre du programme 42 par ppontet, halnuma, secros, yabokhar et vdurand._

## 📋 Table des matières

- [Transcendence](#transcendence)
  - [Contexte](#contexte)
  - [📋 Table des matières](#-table-des-matières)
  - [Langues](#langues)
  - [Introduction](#introduction)
  - [Description](#description)
    - [Exigences pour le serveur hôte](#exigences-pour-le-serveur-hôte)
    - [Configuration requise pour l’utilisateur](#configuration-requise-pour-lutilisateur)
    - [Pour le développement](#pour-le-développement)
    - [Comment exécuter le projet](#comment-exécuter-le-projet)
  - [Gestion du projet](#gestion-du-projet)
  - [🔧 Architecture (pile technique)](#-architecture-pile-technique)
  - [Schéma de la base de données](#schéma-de-la-base-de-données)
  - [🚀 Fonctionnalités](#-fonctionnalités)
  - [Modules](#modules)
  - [Ressources](#ressources)

## Langues

[🇬🇧 Anglais](README.md) | [🇫🇷 Français](README.fr.md)

## Introduction

Le projet est divisé en plusieurs dépôts, dont celui-ci est le principal. Il regroupe tous les services du projet.

Ce projet est une plateforme éducative en ligne dédiée à la formation professionnelle qui propose des cours créés par des utilisateurs pour d’autres utilisateurs. La plateforme sert de centre névralgique pour les connaissances de toutes sortes, quelle que soit leur catégorie. Elle permet également aux utilisateurs de tester leurs connaissances grâce à des examens créés par d’autres utilisateurs.

Elle peut également être considérée comme une plateforme de messagerie, car les utilisateurs peuvent y envoyer des messages.

La plateforme s’inspire d’exemples tels que Moodle, FunMooc, Openclassrooms et Udemy.

La plateforme est constituée d’un ensemble de microservices et peut être évolutive pour s’adapter à un nombre croissant d’utilisateurs.

## Description

L’objectif de ce projet est de concevoir une architecture complète pour une application pouvant être développée par plusieurs personnes sans heurts. Chaque membre de l’équipe peut travailler sur sa propre partie sans que ses tâches ne chevauchent celles des autres. Cette séparation facilite la fusion des fonctionnalités et la rend sans effort pour tout le monde. Nous pouvons d’abord travailler sur les fonctionnalités, sans conflits, l’esprit tranquille.

Les fonctionnalités clés sont les suivantes :

- consolider ses connaissances en créant et en consultant des cours accessibles à tous
- mettre ses connaissances en pratique grâce à différents types d’examens
- discuter avec des amis ou des « professeurs »

Prérequis généraux :

- un `navigateur` : pour visualiser le front-end
- un serveur/ordinateur suffisamment `performant` pour exécuter tous les services (les iMac sont trop lents pour offrir une expérience satisfaisante)

### Exigences pour le serveur hôte

Vous aurez besoin au minimum :

- de `git` avec `git submodules` ou de cibler la branche `monorepo` pour utiliser les sous-arborescences
  - pour les sous-modules, nous vous conseillons d’utiliser les commandes :
    - `git clone --recurse-submodules git@github.com:Raiders-io/Transcendence.git`
    - ou `git submodule update --init --recursive` si vous avez déjà cloné ce dépôt
  - pour le `monorepo` avec sous-arborescences, vous pouvez cloner directement et vous devriez avoir accès à l’historique complet de tous les services
- `docker` (avec Docker Compose)
- un accès Internet pour télécharger les images depuis Docker Hub (ou DHI.io)
- `des droits d’administrateur` si vous souhaitez modifier le fichier `/etc/hosts` (et utiliser l’URL `https://raiders.io/` au lieu de `https://127.0.0.1/`)
- 200 à 600 Mo d’espace disque pour chaque service
- au moins 2 Go de RAM libre uniquement pour Docker

### Configuration requise pour l’utilisateur

Vous aurez besoin :

- d’un navigateur à jour ; nous n’exigeons pas pour l’instant d’accélération matérielle, mais cela pourrait être le cas à l’avenir
- d’être sur le même réseau que le serveur hôte (car celui-ci n’est pas directement accessible au public sur Internet)

### Pour le développement

- `docker` avec `compose`
- vous aurez besoin de `node` version `24.16.0` et de `npm` version `12.0.2`. Nous avons utilisé `Node Version Manager` pour que tout le monde dispose de la même configuration.
- pour la configuration du fichier `.env`, nous fournissons un script permettant de le générer pour tous les services.
- veillez à ne pas utiliser d’images Docker trop anciennes, car le nombre de vulnérabilités peut être trop important
- Un outil comme Obsidian ou directement VS Code pour prévisualiser les documents Markdown
- Bruno, client API de [usebruno.com](https://www.usebruno.com/)

### Comment exécuter le projet

Cette commande vous place dans le répertoire `deployment`, où la commande `build-all` lance la commande de compilation de chaque service et les configure automatiquement.

```sh

cd deployment && make build-all

```

Lorsque tout est prêt, le projet devrait être accessible via `https://localhost/` et `https://$(hostname)/`.

## Gestion du projet

Consultez le fichier [MEMBERS.md](MEMBERS.md) pour plus d’explications.

## 🔧 Architecture (pile technique)

- Front-end : `React TS`, `ShadCN` pour les composants, `Lucide` et `Simple Icons` pour les logos et les icônes.
- Back-end : `AdonisJS` : « batterie incluse », une documentation abondante proposant des choix prédéfinis quant aux paquets adaptés à chaque usage
- Base de données : `PostgreSQL`, car elle offre une bonne structure relationnelle globale.
- S3 : `Garage`, open source, léger, distribué par conception et compatible avec l’API `AWS S3`
- Courtier de messages et cache : `Redis`

## Schéma de la base de données

Pour plus d’informations sur les schémas et les relations de la base de données, veuillez vous reporter directement à chaque service.

## 🚀 Fonctionnalités

Pour plus d'informations sur les fonctionnalités, veuillez consulter directement chaque service.

## Modules

| Valeur | Modules                                                                                                                                                                       | Contexte                         |
| ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------- |
| 2      | Utiliser un framework à la fois pour le front-end et le back-end.                                                                                                             | Chaque API                       |
| 2      | Mettre en œuvre des fonctionnalités en temps réel à l'aide de WebSockets ou d'une technologie similaire.                                                                      | messagerie                       |
| 2      | Permettre aux utilisateurs d'interagir entre eux.                                                                                                                             | utilisateur                      |
| 2      | Une API publique permettant d’interagir avec la base de données grâce à une clé API sécurisée, une limitation de débit, une documentation et au moins 5 points de terminaison | Chaque API                       |
| 1      | Utiliser un ORM pour la base de données.                                                                                                                                      | Chaque API                       |
| 1      | Mettre en œuvre une fonctionnalité de recherche avancée avec des filtres, un tri et une pagination.                                                                           | Chaque API                       |
| 1      | Système de téléchargement et de gestion de fichiers.                                                                                                                          | Stockage d’objets                |
| 1      | Prise en charge de navigateurs supplémentaires.                                                                                                                               | Front-end                        |
| 2      | Gestion standard des utilisateurs et authentification.                                                                                                                        | Authentification et utilisateurs |
| 1      | Tableau de bord d’analyse et d’informations sur l’activité des utilisateurs.                                                                                                  | utilisateur                      |
| 2      | Système de surveillance avec Prometheus et Grafana.                                                                                                                           | Déploiement                      |
| 2      | Backend sous forme de microservices.                                                                                                                                          | Toutes les API                   |
| 1      | Fonctionnalités de conformité au RGPD.                                                                                                                                        | Frontend                         |
| 1      | Renforcement et optimisation des images Docker, séparation des réseaux Docker et gestion des vulnérabilités des dépendances npm.                                              | Déploiement                      |
| 2      | Mise en œuvre d’un module personnalisé ne figurant pas dans la liste ci-dessus.                                                                                               | @yosone/broker                   |

La justification du module Minor (sécurité des conteneurs et des dépendances, 1 point) se trouve dans [docs/MINOR_MODULE.md](docs/MINOR_MODULE.md).

Le module Major personnalisé (`@yosone/broker`) est expliqué en détail (en anglais) dans [docs/MAJOR_MODULE.md](docs/MAJOR_MODULE.md).

Le total est de `23` si tous les modules sont validés.

## Ressources

Voir [Resources](RESOURCES.md)
