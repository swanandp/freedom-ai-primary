# Freedom AI Word Add-in

## Setup Instructions

### Prerequisite

- Node v22.19.0 (refer `.node-version` file)
- Supertokens Credentials
- Openrouter Credentials
- Google OAuth Client Credentials

### Run Docker

1. Clone this repository
2. Install docker for desktop
3. Dev environment env is pointed to .env.example (in repo)
4. Run from the project root folder

   ```bash
      docker compose up
   ```

5. Change local files and verify front-end (/taskpane.html) and backend hot reloading is happening
6. More on Docker notes at the end of this doc.

### Steps

1. Clone this repository
2. Install the packages using:

   ```bash
   npm install
   ```

3. Use the `freedomai-word-addin.xml` file to sideload the add-in in Microsoft Word. Refer to [this guide](https://github.com/OfficeDev/office-js-docs-pr/blob/main/docs/testing/sideload-an-office-add-in-on-mac.md).
4. Run the command to create a `.env` file

   ```bash
   cp ./.env.example ./.env
   ```

5. Add the environment variables to the `.env` file
6. Install SSL certificates for localhost development

   ```bash
   npm run certs:install
   ```

   > [!NOTE]
   > This creates and installs SSL certificates required for Office add-in development. The certificates are valid for 30 days by default.

7. Run the application

   ```bash
   npm run dev
   ```

8. For the debug console, run the following command and restart MS Word.

   > [!NOTE]
   > This won't work with the MS Word installed from the App Store.

   ```bash
   defaults write com.microsoft.Word OfficeWebAddinDeveloperExtras -bool true
   Sequence
   ```

9. Open a word document and find the add-in.

10. Backend - install and configure redis
    Need to install redis for the backend to run

```bash
brew install redis
```

```bash
brew services start redis
```

port and host are already added to .env.example (Will pick up default)

## Certificate Management

You can manage SSL certificates using the following commands:

- `npm run certs:install` - Install SSL certificates for localhost development
- `npm run certs:verify` - Verify that certificates are properly installed
- `npm run certs:uninstall` - Remove SSL certificates

> [!IMPORTANT]
> SSL certificates are required for Office add-in development. Make sure to install them before running the dev server.

# Docker Management for Dev Environment

## Docker Development Setup

This project is configured to run in Docker for development.

## Prerequisites

- Docker
- Docker Compose

Install by downloading docker or

```bash
brew install docker
```

## Quick Start

1. **Build and start all services:**

   ```bash
   docker-compose up --build
   ```

2. **Access the application:**
   - Main app: <http://localhost:5173>
   - MongoDB: localhost:27017
   - Redis: localhost:6379

## Development Workflow

### Starting the development environment

```bash
# Start all services
docker-compose up

# Rebuild and start
docker-compose up --build
```

### For the first time after docker-compose up --build RUN

This is to set the mongo replica

```bash
docker compose exec mongo mongosh --eval "rs.initiate({_id:'rs0',members:[{_id:0,host:'mongo:27017'}]})"
```

### Stopping the environment:

```bash
# Stop all services
docker-compose down

# Stop and remove volumes (Delete existing db)
docker-compose down -v
```

### Viewing logs

```bash
# All services
docker-compose logs

# Specific service
docker-compose logs app
docker-compose logs mongo
docker-compose logs redis

# Follow logs
docker-compose logs -f app
```

### Running commands in the container

```bash
# Access the app container
docker-compose exec app sh

# Run npm commands
docker-compose exec app npm run build
docker-compose exec app npm run type-check
```
