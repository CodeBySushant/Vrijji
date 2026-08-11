# Deploying Vrijji to Hostinger

## Which plan you need

**A VPS.** Hostinger's shared and Business plans cannot run a persistent Node
process — they serve PHP and static files. Vrijji is a Node API plus MySQL, so
it needs a VPS (KVM 1 is enough: 1 vCPU, 4 GB) with Ubuntu 22.04 or 24.04.

If you have already bought shared hosting, it will not work. That is worth
checking before anything else.

## What changed to make this deployable

Nothing was serving the built React app in production. In development Vite
serves it and proxies `/api` to Node; in production there is no Vite, so the API
would come up and the site would be a 404.

Node now serves the client build as well as the API — one process, one port, no
CORS between them.

The server also refuses to start in production if `JWT_SECRET` or `ADMIN_KEY` is
missing or still the development default, if `SEED_DEMO_ORDERS` is true, or if
`CLIENT_ORIGIN` is unset. These all fail silently otherwise and are miserable to
diagnose.

## First-time setup

```bash
# 1. Server basics
apt update && apt install -y nginx mysql-server git
curl -fsSL https://deb.nodesource.com/setup_22.x | bash - && apt install -y nodejs
npm i -g pm2
mkdir -p /var/log/vrijji

# 2. Database
mysql -u root -p
```
```sql
CREATE DATABASE vrijji CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'vrijji'@'localhost' IDENTIFIED BY 'a-strong-password';
GRANT ALL PRIVILEGES ON vrijji.* TO 'vrijji'@'localhost';
FLUSH PRIVILEGES; EXIT;
```
```bash
# 3. Code
mkdir -p /var/www && cd /var/www
git clone <your-repo-url> vrijji && cd vrijji

# 4. Environment — GENERATE FRESH SECRETS
cp deploy/.env.production.example server/.env
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"   # JWT_SECRET
node -e "console.log(require('crypto').randomBytes(24).toString('hex'))"   # ADMIN_KEY
nano server/.env

# 5. Build and start
bash deploy/deploy.sh
pm2 startup    # run the command it prints

# 6. Nginx and TLS
cp deploy/nginx-vrijji.conf /etc/nginx/sites-available/vrijji
ln -s /etc/nginx/sites-available/vrijji /etc/nginx/sites-enabled/
nginx -t && systemctl reload nginx
apt install -y certbot python3-certbot-nginx
certbot --nginx -d vrijji.com -d www.vrijji.com
```

## Secrets

**Regenerate `JWT_SECRET` and `ADMIN_KEY`.** Every value used in development has
been through chat logs and shell history. `ADMIN_KEY` alone protects every
customer's name, phone number and delivery address.

Rotate the boodmo password too if it has been shared around.

## TLS is not optional here

Session cookies are marked `secure` in production, so browsers discard them over
plain HTTP — sign-in and the admin panel will appear to do nothing at all, with
no error. Get the certificate before testing login.

## After deploying

```bash
curl -s https://vrijji.com/api/health          # storage: mysql, catalog: boodmo
curl -s -i https://vrijji.com/api/orders       # must be 404
pm2 logs vrijji --lines 50
```

Then open `https://vrijji.com/admin`, sign in with the new `ADMIN_KEY`, and
check Pricing shows your saved rates.

## Subsequent deploys

```bash
cd /var/www/vrijji && bash deploy/deploy.sh
```

## Worth doing before you send the link to anyone

- **Restrict `/admin`** to your own IP in the nginx config — the block is there,
  commented. A single shared passcode in front of real customer data is thin.
- **Back up MySQL.** `mysqldump vrijji` on a cron; there is no backup otherwise.
- **Decide about the demo API.** `demoapi.boodmo.in` is a sandbox with ₹1 prices
  and no seller offers. A public site running on it will show nonsense prices to
  anyone who finds it. If the site is going to be shared, consider password
  protecting the whole thing at nginx level until real credentials arrive.
