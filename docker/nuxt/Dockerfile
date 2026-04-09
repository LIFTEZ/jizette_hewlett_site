# ==================== Builder Stage ====================
FROM node:22-alpine AS builder

# Add build tools (for potential Sharp compilation)
RUN apk add --no-cache --virtual .build-deps python3 make g++ gcc

#required for PNPM
RUN corepack enable && corepack prepare pnpm@latest --activate

ENV PNPM_HOME="/usr/local/share/pnpm" \
    PATH="$PNPM_HOME:$PATH" \
    CI=true

WORKDIR /usr/src/app
COPY ./frontend/package.json ./frontend/pnpm-lock.yaml ./
COPY ./frontend/ ./


# Install dependencies
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install --frozen-lockfile

RUN pnpm install \
    && pnpm run build \
    && cd .output/server/ \
    && pnpm install sharp --force --prod --cpu=x64 --os=linux --libc=musl \
    && cd ../.. \
    && rm -rf node_modules

    # Clean up build tools
RUN apk del .build-deps

# ==================== Runtime Stage ====================
FROM node:22-alpine AS runtime

ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=3000 \
    PNPM_HOME="/usr/local/share/pnpm" \
    PATH="$PNPM_HOME:$PATH" 

# DONT NEED THIS IF USING NODE COMMAND INSTEAD OF PNPM
# # Re-enable corepack so pnpm is available
# RUN corepack enable && corepack prepare pnpm@latest --activate
WORKDIR /usr/src/app

# Create non-root user (Alpine best practice)
RUN addgroup --system --gid 1001 nodejs && \
adduser --system --uid 1001 nuxtuser


# Copy only the built output from builder stage
COPY --from=builder --chown=nuxtuser:nodejs  /usr/src/app/.output ./.output
COPY --from=builder --chown=nuxtuser:nodejs /usr/src/app/package.json ./package.json

# USER nuxtuser

EXPOSE 3000

# BEST PRACTICE USE DIRECT NODE CALL
CMD ["node", ".output/server/index.mjs"]
# make sure start script needed for pnpm start command to run nuxt exists in package.json
# 'start':'node .output/server/index.mjs'
# CMD ["pnpm", "start"]
