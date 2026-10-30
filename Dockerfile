# Use Node.js 22 Alpine for smaller image size
FROM node:22-alpine

# Set working directory
WORKDIR /app

# Install dependencies for native modules and database clients
# Also install LibreOffice and fonts for libreoffice-convert package
RUN apk add --no-cache \
    python3 \
    make \
    g++ \
    redis \
    mongodb-tools \
    netcat-openbsd \
    libreoffice \
    ttf-dejavu \
    ttf-liberation \
    font-noto \
    font-noto-emoji \
    ttf-opensans \
    curl \
    bzip2

# Install sudo and ca-certificates for Alpine
RUN apk update && apk add sudo ca-certificates


# Configure LibreOffice for headless mode
# Set HOME to a writable directory for LibreOffice user profile
ENV HOME=/tmp

# Note: PhantomJS is not installed as it doesn't support ARM64
# EML/MSG/DOCX conversion uses LibreOffice (see attachment.service.ts)


# Copy package files first for better caching

# Copy source code
COPY . .

RUN rm -rf node_modules package-lock.json

COPY package.json ./

RUN npm cache clean --force && npm install

# Clear npm cache and install dependencies
RUN npm install

# Generate Prisma client
RUN npx prisma generate --schema=src/backend/prisma/schema.prisma

# Make wait script executable
RUN chmod +x wait-for-mongo.sh

# Expose the development port
EXPOSE 5173
EXPOSE 8082
# Set environment variables
ENV NODE_ENV=development
ENV PORT=5173


# Start development server
# CMD ["npm", "run", "dev"]
