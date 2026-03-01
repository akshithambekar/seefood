● Railway CLI — quick deploy

  # 1. Install & login
  npm i -g @railway/cli
  railway login

  # 2. Init project (run from /e/seefood)
  railway init

  # 3. Add Postgres plugin
  railway add        # pick Postgres from the menu
  # DATABASE_URL gets auto-injected into your env

  # 4. Set remaining env vars
  railway variable set VAULT_MASTER_KEY=$(openssl rand -hex 32)
  railway variable set CLERK_SECRET_KEY=sk_...
  railway variable set NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_...

  # 5. Deploy
  railway up

  # Useful after deploy
  railway logs       # tail build/runtime logs
  railway open       # open dashboard in browser
  railway shell      # shell with Railway env vars injected

  Since the repo has a Dockerfile and railway.toml, Railway will automatically use the Dockerfile builder — 
  no extra config needed. DATABASE_URL is wired in automatically once you add Postgres.