# Dockerfile

# Step 1: Use a Node.js image to build the app
FROM node:24.14.0 as builder

# Set working directory inside the container
WORKDIR /app

# Copy package.json and package-lock.json
COPY package*.json ./

# Install dependencies
RUN npm ci

# Copy the rest of the app’s source code
COPY . .

# Set environment variables
ARG VITE_STRIPE_PUBLISHABLE_KEY

ENV VITE_STRIPE_PUBLISHABLE_KEY=${VITE_STRIPE_PUBLISHABLE_KEY}

# Build the app
RUN npm run build

# Step 2: Use an Nginx image to serve the static files
FROM nginx:alpine

ARG VITE_SERVER_URL

ENV BACKEND_URL=${VITE_SERVER_URL}

# Site lock: off by default. Turn it on with a Fly secret (see LOCK.md).
ENV SITE_KEY=off

# Copy the build files from the builder stage to the Nginx web directory
COPY --from=builder /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/templates/default.conf.template

# Make sure nginx can read every file, whatever permissions they had on the
# computer the app was built from.
RUN chmod -R a+rX /usr/share/nginx/html

# Expose port 80
EXPOSE 80

# Start Nginx server
CMD ["nginx", "-g", "daemon off;"]