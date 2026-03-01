# Stage 1: Build the application
FROM node:20-alpine AS builder

WORKDIR /usr/src/app

# Install dependencies (incorporating package-lock.json if available)
COPY package*.json ./
RUN npm ci --legacy-peer-deps

# Copy the rest of the source code and build
COPY . .
RUN npm run build

# Stage 2: Create the production image
FROM node:20-alpine

# Set application mode to production
ENV NODE_ENV=production

WORKDIR /usr/src/app

# Only install production dependencies
COPY package*.json ./
RUN npm ci --omit=dev --legacy-peer-deps && npm cache clean --force

# Copy the built application from the builder stage
COPY --from=builder /usr/src/app/dist ./dist



# Default port for the application (can be overridden by environment variable)
EXPOSE 3000

# Start up command
CMD ["node", "dist/main"]
