# Deploying to a VPS

Target: one Ubuntu 24.04 server running everything with Docker Compose, with Caddy providing automatic HTTPS.

## 1. One-time server setup

1. Create the server (2 vCPU / 4 GB is plenty) with your SSH key, and point your domain's **A record** at its IP.
2. Log in: `ssh root@SERVER_IP`
3. Create a normal user and give it Docker access:
   ```bash
   adduser deploy && usermod -aG sudo deploy
   rsync --archive --chown=deploy:deploy ~/.ssh /home/deploy
   ```
4. Install Docker (official convenience script) and enable it:
   ```bash
   curl -fsSL https://get.docker.com | sh
   usermod -aG docker deploy
   ```
5. Firewall: allow only SSH and web traffic.
   ```bash
   ufw allow OpenSSH && ufw allow 80 && ufw allow 443 && ufw enable
   ```
6. Turn off password login: set `PasswordAuthentication no` and `PermitRootLogin no` in `/etc/ssh/sshd_config`, then `systemctl restart ssh`. Test a second terminal as `deploy` **before** closing the first.
7. Log in as `deploy` from now on.

## 2. First start

```bash
git clone https://github.com/DanielShaqfeh/toleena-rose-reservations.git
cd toleena-rose-reservations
cp .env.example .env
nano .env
```

Fill in `.env` with **new** secrets (never reuse local ones):

- `POSTGRES_PASSWORD`: `node -e "console.log(require('crypto').randomBytes(24).toString('hex'))"`
- `JWT_ACCESS_SECRET`: `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"` (or `openssl rand -base64 48`)
- `DOMAIN=yourdomain.com` and `APP_URL=https://yourdomain.com`
- SMTP values and `MAIL_FROM`

Start it and create the admin:

```bash
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build
docker compose run --rm -e ADMIN_EMAIL=you@example.com -e ADMIN_NAME="Your Name" -e ADMIN_PASSWORD='ChooseAStrongOne1' api node dist/scripts/createAdmin.js
```

Open `https://yourdomain.com`. Caddy fetches the certificate on first visit (the DNS record must already point at the server). Then test login, a reservation, and forgot-password (email).

## 3. Updating

```bash
cd ~/toleena-rose-reservations
git pull
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build
```

Take a backup first when the update includes a database migration. Never run `docker compose down -v` (it deletes the database).

## 4. Backups

`deploy/backup.sh` writes a compressed dump to `~/backups` and deletes dumps older than 14 days.

```bash
chmod +x deploy/backup.sh
crontab -e
```

Add this line (daily at 03:00):

```
0 3 * * * /home/deploy/toleena-rose-reservations/deploy/backup.sh >> /home/deploy/backup.log 2>&1
```

Also copy the dumps off the server regularly (your PC, or a storage box); a backup that lives only on the same server does not survive losing it.

**Restore** (practice this once before you need it):

```bash
gunzip -c ~/backups/toleena-YYYY-MM-DD_HHMM.sql.gz | docker compose exec -T db psql -U toleena -d toleena_rose
```

To restore into a clean database, stop the API first (`docker compose stop api`), drop and recreate the database, restore, then start the API again.

## 5. Routine maintenance

| What | Command | How often |
| --- | --- | --- |
| Status | `docker compose ps` | any time |
| Logs | `docker compose logs --tail 100 api` | when something looks wrong |
| Restart | `docker compose restart api` | when needed |
| OS updates | `sudo apt update && sudo apt upgrade` then `sudo reboot` if asked | every 2 to 4 weeks |
| Disk space | `df -h` and `docker system prune` (without `--volumes`) | monthly |
| Backup check | `ls -lh ~/backups` | weekly |

Set up a free uptime monitor (for example UptimeRobot) on `https://yourdomain.com/api/health/live` so you get an email when the site is down.
