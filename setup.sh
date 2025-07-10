#!/bin/bash

echo "🚀 GRE Words Application Setup"
echo "=============================="

# Check if Node.js is installed
if ! command -v node &> /dev/null; then
    echo "❌ Node.js is not installed. Please install Node.js first."
    exit 1
fi

# Check if MySQL is running
if ! mysqladmin ping -h localhost --silent; then
    echo "⚠️  MySQL is not running. Please start MySQL first."
    echo "   On macOS: brew services start mysql"
    echo "   On Ubuntu: sudo systemctl start mysql"
    echo "   On Windows: Start MySQL service"
fi

echo "📦 Installing frontend dependencies..."
cd "$(dirname "$0")"
npm install

echo "📦 Installing backend dependencies..."
cd backend
npm install

echo "🔧 Creating uploads directory..."
mkdir -p uploads

echo "📝 Setting up environment configuration..."
if [ ! -f config.env ]; then
    cat > config.env << EOF
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=
DB_NAME=gre_words
PORT=5000
EOF
    echo "✅ Created config.env file. Please edit it with your MySQL credentials."
else
    echo "✅ config.env already exists."
fi

echo ""
echo "🎯 Setup Complete!"
echo "=================="
echo ""
echo "Next steps:"
echo "1. Edit backend/config.env with your MySQL credentials"
echo "2. Start the backend: cd backend && npm run dev"
echo "3. Start the frontend: npm start"
echo "4. Open http://localhost:3000 in your browser"
echo ""
echo "📚 For detailed instructions, see README.md" 