# GRE Words Application - Docker Deployment Guide

## 🐳 Docker Setup

This application is fully containerized with Docker, making deployment simple and consistent across any environment.

### Architecture

- **Frontend**: React app served by Nginx
- **Backend**: Node.js/Express API
- **Database**: MySQL 8.0

## 🚀 Quick Start

### Prerequisites

- Docker (20.10+)
- Docker Compose (2.0+)

### Local Development with Docker

1. **Clone the repository**
   ```bash
   git clone <your-repo-url>
   cd GRE-words-app
   ```

2. **Create environment file**
   ```bash
   cp .env.example .env
   # Edit .env with your values
   ```

3. **Start all services**
   ```bash
   docker-compose up -d
   ```

4. **Check status**
   ```bash
   docker-compose ps
   docker-compose logs -f
   ```

5. **Access the application**
   - Frontend: http://localhost
   - Backend API: http://localhost:5000/api
   - MySQL: localhost:3306

### Stop Services

```bash
docker-compose down
```

### Stop and Remove All Data

```bash
docker-compose down -v
```

## 📦 Production Deployment

### Option 1: Docker Compose (VPS/Server)

1. **Prepare your server**
   ```bash
   # Install Docker and Docker Compose
   curl -fsSL https://get.docker.com -o get-docker.sh
   sh get-docker.sh
   ```

2. **Clone and configure**
   ```bash
   git clone <your-repo-url>
   cd GRE-words-app
   cp .env.example .env
   nano .env  # Update with production values
   ```

3. **Update API URL**
   In `.env`:
   ```bash
   REACT_APP_API_URL=https://yourdomain.com/api
   ```

4. **Deploy**
   ```bash
   docker-compose up -d --build
   ```

5. **Setup Nginx reverse proxy** (on host)
   ```nginx
   server {
       listen 80;
       server_name yourdomain.com;

       location / {
           proxy_pass http://localhost:80;
           proxy_set_header Host $host;
           proxy_set_header X-Real-IP $remote_addr;
       }

       location /api {
           proxy_pass http://localhost:5000;
           proxy_set_header Host $host;
           proxy_set_header X-Real-IP $remote_addr;
       }
   }
   ```

### Option 2: Cloud Platforms

#### AWS ECS/ECR
1. Push images to ECR
2. Create ECS cluster
3. Deploy services
4. Use RDS for MySQL

#### Google Cloud Run
1. Build and push to GCR
2. Deploy services
3. Use Cloud SQL for MySQL

#### DigitalOcean App Platform
1. Connect repository
2. Configure services
3. Use Managed Database

#### Heroku
1. Install Heroku CLI
2. Create app
3. Add MySQL addon
4. Deploy with containers

## 🔧 Environment Variables

### Required Variables

```bash
# MySQL
MYSQL_ROOT_PASSWORD=your_secure_root_password
MYSQL_DATABASE=gre_words
MYSQL_USER=greuser
MYSQL_PASSWORD=your_secure_password

# Backend
PORT=5000
NODE_ENV=production

# Frontend (build time)
REACT_APP_API_URL=http://localhost:5000/api
```

### Optional Variables

```bash
# OpenAI API Key (for AI chat feature)
REACT_APP_OPENAI_API_KEY=sk-your-key-here
```

## 📊 Database Management

### Backup Database

```bash
docker exec gre-words-mysql mysqldump -u root -p${MYSQL_ROOT_PASSWORD} gre_words > backup.sql
```

### Restore Database

```bash
docker exec -i gre-words-mysql mysql -u root -p${MYSQL_ROOT_PASSWORD} gre_words < backup.sql
```

### Access MySQL

```bash
docker exec -it gre-words-mysql mysql -u root -p
```

## 🔍 Monitoring & Logs

### View Logs

```bash
# All services
docker-compose logs -f

# Specific service
docker-compose logs -f backend
docker-compose logs -f frontend
docker-compose logs -f mysql
```

### Check Health

```bash
# Backend health
curl http://localhost:5000/api/words

# Frontend health
curl http://localhost/health

# MySQL health
docker exec gre-words-mysql mysqladmin ping -u root -p
```

## 🛠️ Development

### Rebuild Services

```bash
# Rebuild all
docker-compose up -d --build

# Rebuild specific service
docker-compose up -d --build backend
```

### Shell Access

```bash
# Backend shell
docker exec -it gre-words-backend sh

# MySQL shell
docker exec -it gre-words-mysql bash
```

### Update Dependencies

```bash
# Backend
docker-compose exec backend npm update

# Frontend (rebuild required)
docker-compose build --no-cache frontend
```

## 🔒 Security Best Practices

1. **Use strong passwords** in `.env`
2. **Never commit** `.env` to version control
3. **Use HTTPS** in production (setup Let's Encrypt)
4. **Keep Docker updated**
5. **Regular backups** of MySQL data
6. **Limit exposed ports** in production
7. **Use secrets management** for sensitive data

## 🚦 CI/CD Integration

### GitHub Actions Example

```yaml
name: Deploy

on:
  push:
    branches: [main]

jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v2
      
      - name: Deploy to server
        run: |
          ssh user@server 'cd /app && git pull && docker-compose up -d --build'
```

## 📝 Troubleshooting

### Container won't start

```bash
docker-compose logs [service-name]
docker-compose restart [service-name]
```

### MySQL connection issues

```bash
# Check if MySQL is healthy
docker-compose ps
# Wait for health check to pass
docker-compose logs mysql
```

### Port already in use

```bash
# Check what's using the port
sudo lsof -i :80
sudo lsof -i :5000
# Kill the process or change ports in docker-compose.yml
```

### Clear everything and restart

```bash
docker-compose down -v
docker system prune -a
docker-compose up -d --build
```

## 📈 Scaling

### Horizontal Scaling

```yaml
# In docker-compose.yml
backend:
  # ...
  deploy:
    replicas: 3
```

### Use Load Balancer

Add nginx or traefik as reverse proxy with load balancing.

## 🎯 Production Checklist

- [ ] Strong passwords in `.env`
- [ ] HTTPS configured
- [ ] Correct API URL in frontend
- [ ] Database backups scheduled
- [ ] Monitoring setup
- [ ] Logs rotation configured
- [ ] Firewall rules applied
- [ ] Domain DNS configured
- [ ] Health checks enabled
- [ ] Resource limits set

## 📞 Support

For issues or questions:
- Check logs: `docker-compose logs`
- Review health: `docker-compose ps`
- GitHub Issues: [Your repo issues]

---

**Note**: This is a production-ready setup. Always test in a staging environment first!
