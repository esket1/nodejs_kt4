const express = require('express');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

const app = express();
let mongoServer;

async function startDB() {
  mongoServer = await MongoMemoryServer.create();
  const mongoUri = mongoServer.getUri();
  
  await mongoose.connect(mongoUri);
  console.log('MongoDB запущена в памяти');
}

const urlSchema = new mongoose.Schema({
  originalUrl: String,
  shortCode: { type: String, unique: true }
});

const Url = mongoose.model('Url', urlSchema);

function generateShortCode() {
  return Math.random().toString(36).substring(2, 8);
}

app.get('/create', async (req, res) => {
  try {
    const originalUrl = req.query.url;
    
    if (!originalUrl) {
      return res.status(400).send('Параметр url обязателен');
    }
    
    let url = await Url.findOne({ originalUrl });
    
    if (!url) {
      let shortCode;
      let isUnique = false;
      
      while (!isUnique) {
        shortCode = generateShortCode();
        const existing = await Url.findOne({ shortCode });
        if (!existing) isUnique = true;
      }
      
      url = new Url({ originalUrl, shortCode });
      await url.save();
    }
    
    const shortUrl = `http://localhost:3000/${url.shortCode}`;
    res.send(shortUrl);
    
  } catch (error) {
    console.error(error);
    res.status(500).send('Ошибка сервера');
  }
});

app.get('/:shortCode', async (req, res) => {
  try {
    const { shortCode } = req.params;
    
    const url = await Url.findOne({ shortCode });
    
    if (!url) {
      return res.status(404).send('URL не найден');
    }
    
    res.redirect(url.originalUrl);
    
  } catch (error) {
    console.error(error);
    res.status(500).send('Ошибка сервера');
  }
});

async function start() {
  await startDB();
  
  app.listen(3000, () => {
    console.log('Готов к работе...');
  });
}

process.on('SIGINT', async () => {
  if (mongoServer) {
    await mongoose.disconnect();
    await mongoServer.stop();
    console.log('MongoDB остановлена');
  }
  process.exit(0);
});

start().catch(console.error);