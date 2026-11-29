FROM node:24-bookworm-slim AS dependencies
WORKDIR /srv/rewards
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

FROM dependencies AS build
COPY . .
# Placeholder for the legacy contact module evaluated by Next at build time.
RUN NEXT_TELEMETRY_DISABLED=1 RESEND_API_KEY=rewards_vps_disabled REWARDS_ENABLED=false npm run build \
    && npm prune --omit=dev --no-audit --no-fund \
    && rm -rf .next/cache

FROM node:24-bookworm-slim
WORKDIR /srv/rewards
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1
COPY --from=build /srv/rewards/package.json ./
COPY --from=build /srv/rewards/next.config.js ./
COPY --from=build --chown=node:node /srv/rewards/.next ./.next
COPY --from=build /srv/rewards/node_modules ./node_modules
COPY --from=build /srv/rewards/public ./public
COPY --from=build /srv/rewards/content ./content
COPY --from=build /srv/rewards/cache ./cache
COPY --from=build /srv/rewards/db/rewards ./db/rewards
COPY --from=build /srv/rewards/scripts ./scripts
COPY --from=build /srv/rewards/infra/rewards/vps/database.cjs ./infra/rewards/vps/database.cjs
USER node
CMD ["node", "node_modules/next/dist/bin/next", "start", "--hostname", "0.0.0.0"]
