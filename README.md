# Application Vite & Gourmand

Application de présentation de menus et de prise de commande pour le traiteur Vite & Gourmand.

## Prérequis
- Docker et Docker Compose installés sur la machine hôte.

## Installation et Lancement
1. Clonez ce dépôt.
2. Ouvrez un terminal à la racine du projet `/project`.
3. Lancez la commande suivante pour construire et démarrer les conteneurs :
   ```bash
   docker-compose up --build
   ```
4. Accédez à l'application via votre navigateur à l'adresse : `http://localhost:3000`.

## Architecture
- **Base de données** : MySQL 8.0 (Contient les menus et commandes)
- **Back-end** : Node.js API (Port 3000)
- **Front-end** : HTML/JS servi par le serveur Node.js