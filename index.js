const express = require('express');
const dotenv = require('dotenv');
const cors = require('cors');
const { sequelize } = require('./config/database');
const http = require('http'); 
const { Server } = require('socket.io'); 

// --- IMPORT MODELS ---
const User = require('./models/User');
const Transaction = require('./models/Transaction');
const Group = require('./models/Group');

// --- DEFINE ASSOCIATIONS ---
User.hasMany(Transaction, { as: 'SentTransactions', foreignKey: 'senderId' });
User.hasMany(Transaction, { as: 'ReceivedTransactions', foreignKey: 'receiverId' });
Transaction.belongsTo(User, { as: 'Sender', foreignKey: 'senderId' });
Transaction.belongsTo(User, { as: 'Receiver', foreignKey: 'receiverId' });
User.hasMany(Group, { foreignKey: 'createdById' });
Group.belongsTo(User, { as: 'Creator', foreignKey: 'createdById' });
User.belongsToMany(Group, { through: 'UserGroup' });
Group.belongsToMany(User, { through: 'UserGroup' });

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// Create HTTP server
const server = http.createServer(app);

// Initialize Socket.io
const io = new Server(server, {
  cors: {
    origin: [
      "http://localhost:3000", 
      "https://coupons-2k26-ix5a8.ondigitalocean.app",
      "https://coupons.shaastra.org"
    ],
    methods: ["GET", "POST"],
    credentials: true
  }
});

// --- SOCKET.IO LOGIC (Option 1: Rooms) ---
io.on("connection", (socket) => {
  console.log(`Socket connected: ${socket.id}`);

  // When frontend emits "join_room" with their UserId...
  socket.on("join_room", (userId) => {
    // CRITICAL: Actually join the socket room named after the userId
    socket.join(userId); 
    console.log(`User ${userId} joined room: ${userId}`);
  });

  socket.on("disconnect", () => {
    console.log("Socket disconnected", socket.id);
  });
});

// Make 'io' accessible in routes
app.set('io', io);

const testDbConnection = async () => {
  try {
    await sequelize.authenticate();
    console.log('PostgreSQL database connected successfully!');
    await sequelize.sync({ alter: true });
    console.log("All models were synchronized successfully.");
  } catch (error) {
    console.error('Unable to connect to the database:', error);
  }
};
testDbConnection();

app.set('trust proxy', 1); 

app.use(cors({ 
    origin: [
        'http://localhost:3000',                          
        'https://coupons-2k26-ix5a8.ondigitalocean.app',
        'https://coupons.shaastra.org'     
    ], 
    credentials: true 
}));
app.use(express.json());

// --- ROUTES ---
const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/user');
const groupRoutes = require('./routes/groups');
const walletRoutes = require('./routes/wallet');
const vendorManagementRoutes = require('./routes/vendorManagement');

app.use('/api/auth', authRoutes);
app.use('/api/user', userRoutes);
app.use('/api/groups', groupRoutes);
app.use('/api/wallet', walletRoutes);
app.use('/api/vendor-management', vendorManagementRoutes);

app.get('/', (req, res) => {
  res.send('Shaastra Wallet API is running with PostgreSQL... ');
});

server.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});