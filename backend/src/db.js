require('dotenv').config();
const mysql = require('mysql2/promise');

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'buildcost',
  waitForConnections: true,
  connectionLimit: 10,
  // BIGINT/DECIMAL trả về number thay vì string để frontend dùng trực tiếp
  decimalNumbers: true,
  supportBigNumbers: false,
});

module.exports = pool;
