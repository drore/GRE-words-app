# 🔐 Environment Variables & Security Guide

## ⚠️ CRITICAL: Never Use Same Passwords for Localhost and Production!

---

## 📋 **Quick Answer: How to Fill .env**

### **For Localhost (Development)**

```bash
# Simple passwords OK for local development
MYSQL_ROOT_PASSWORD=local_dev_root_123
MYSQL_DATABASE=gre_words
MYSQL_USER=greuser
MYSQL_PASSWORD=local_dev_password_456
PORT=5000
NODE_ENV=development
REACT_APP_API_URL=http://localhost:5000/api
```

### **For Production (NEVER THE SAME!)**

```bash
# STRONG passwords required!
MYSQL_ROOT_PASSWORD=xK9mP2nQ5rS8tV1wY4zA7bD0eF3gH6jL9mN2pQ5sT8vW1yZ4
MYSQL_DATABASE=gre_words
MYSQL_USER=gre_prod_app_user
MYSQL_PASSWORD=aB3cD6eF9gH2jK5mN8pQ1rS4tV7wX0yZ3aC6dE9fG2hJ5k
PORT=5000
NODE_ENV=production
REACT_APP_API_URL=https://yourdomain.com/api
```

---

## 🎯 **Step-by-Step: Setting Up Environment Variables**

### **Step 1: Create Local .env (Development)**

```bash
# Copy the example file
cp .env.local.example .env

# Edit the file
nano .env  # or use your favorite editor
```

**Fill it like this:**

```bash
MYSQL_ROOT_PASSWORD=dev_root_123
MYSQL_DATABASE=gre_words
MYSQL_USER=devuser
MYSQL_PASSWORD=dev_pass_456
PORT=5000
NODE_ENV=development
REACT_APP_API_URL=http://localhost:5000/api
REACT_APP_OPENAI_API_KEY=  # Optional: add your OpenAI key here
```

### **Step 2: Generate Production Passwords**

**Option A: Using Terminal (Recommended)**

```bash
# On Linux/Mac
openssl rand -base64 32

# On Windows PowerShell
-join ((48..57) + (65..90) + (97..122) | Get-Random -Count 32 | % {[char]$_})
```

**Option B: Using Password Manager**
- LastPass password generator
- 1Password password generator  
- Bitwarden password generator

**Option C: Online Generator (Use Carefully)**
- https://passwordsgenerator.net/
- Set length to 32 characters
- Include: uppercase, lowercase, numbers, symbols

---

## 🔐 **Security Rules (MUST FOLLOW!)**

### ❌ **DON'T DO THIS:**

```bash
# ❌ Using "root" as application user in production
MYSQL_USER=root

# ❌ Using weak passwords in production
MYSQL_PASSWORD=password123

# ❌ Using same passwords as localhost
MYSQL_ROOT_PASSWORD=local_dev_root_123  # Same as localhost!

# ❌ Committing .env to Git
git add .env  # NEVER DO THIS!

# ❌ Using localhost URL in production
REACT_APP_API_URL=http://localhost:5000/api
```

### ✅ **DO THIS:**

```bash
# ✅ Use dedicated application user (not root)
MYSQL_USER=gre_app_user

# ✅ Use strong passwords (32+ characters)
MYSQL_PASSWORD=K8mN2pQ5rS7tU9vX3wY6zA2bC5dE8fG1hJ4

# ✅ Different passwords for each environment
Localhost: simple_dev_pass_123
Production: K8mN2pQ5rS7tU9vX3wY6zA2bC5dE8fG1hJ4

# ✅ Add .env to .gitignore
echo ".env" >> .gitignore

# ✅ Use production URL in production
REACT_APP_API_URL=https://yourdomain.com/api
```

---

## 🎯 **What Each Variable Means**

### **MYSQL_ROOT_PASSWORD**
- **What**: MySQL administrator password
- **Localhost**: Can be simple (e.g., `root123`)
- **Production**: MUST be strong (32+ chars)
- **Why Different**: Root has full database control - protect it!

### **MYSQL_USER**
- **What**: Database user your app uses
- **Localhost**: `greuser` or `devuser`
- **Production**: `gre_prod_user` or `gre_app_user`
- **Why Different**: Best practice - never use "root" for apps

### **MYSQL_PASSWORD**
- **What**: Password for MYSQL_USER
- **Localhost**: Can be simple
- **Production**: MUST be strong (32+ chars), DIFFERENT from root
- **Why Different**: Security! Prevents unauthorized access

---

## 🆓 **Free Hosting Setup Examples**

### **Example 1: Railway (Recommended)**

```bash
# Railway provides MySQL automatically
MYSQL_ROOT_PASSWORD=<railway-auto-generated>
MYSQL_DATABASE=railway
MYSQL_USER=root
MYSQL_PASSWORD=<railway-auto-generated>
REACT_APP_API_URL=https://gre-backend-production.up.railway.app/api
```

### **Example 2: Render + PlanetScale**

```bash
# Get MySQL connection from PlanetScale dashboard
MYSQL_ROOT_PASSWORD=<from-planetscale>
MYSQL_DATABASE=gre_words
MYSQL_USER=<from-planetscale>
MYSQL_PASSWORD=<from-planetscale>
REACT_APP_API_URL=https://gre-backend.onrender.com/api
```

---

## 🎯 **Quick Reference Table**

| Variable | Localhost Example | Production Example | Can Be Same? |
|----------|------------------|-------------------|--------------|
| MYSQL_ROOT_PASSWORD | `root123` | `xK9m...Z4` (32 chars) | ❌ NO |
| MYSQL_DATABASE | `gre_words` | `gre_words` | ✅ YES |
| MYSQL_USER | `devuser` | `gre_prod_user` | ❌ NO |
| MYSQL_PASSWORD | `pass123` | `aB3c...5k` (32 chars) | ❌ NO |
| PORT | `5000` | `5000` | ✅ YES |
| NODE_ENV | `development` | `production` | ❌ NO |
| REACT_APP_API_URL | `http://localhost:5000/api` | `https://yourdomain.com/api` | ❌ NO |

---

## 🔒 **Security Checklist**

- [ ] Used strong passwords (32+ characters)
- [ ] Different passwords for localhost vs production
- [ ] MYSQL_USER is NOT "root" in production
- [ ] MYSQL_ROOT_PASSWORD ≠ MYSQL_PASSWORD
- [ ] Added .env to .gitignore
- [ ] Saved passwords in password manager
- [ ] Updated REACT_APP_API_URL for production
- [ ] NODE_ENV set to "production"
- [ ] Tested the configuration works

---

## 🎯 **Bottom Line**

**Localhost (.env):**
```bash
Simple passwords OK - it's just for development
MYSQL_ROOT_PASSWORD=root123
MYSQL_PASSWORD=pass123
```

**Production (.env):**
```bash
STRONG passwords REQUIRED - this is public!
MYSQL_ROOT_PASSWORD=xK9mP2nQ5rS8tV1wY4zA7bD0eF3gH6jL9mN2pQ5sT8vW1yZ4
MYSQL_PASSWORD=aB3cD6eF9gH2jK5mN8pQ1rS4tV7wX0yZ3aC6dE9fG2hJ5kL8mN1
```

**NEVER reuse localhost passwords in production!** 🔐
