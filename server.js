require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');

// --- NEW: FIREBASE FOR BACKEND ---
const { initializeApp } = require('firebase/app');
const { getFirestore, collection, addDoc } = require('firebase/firestore');

const firebaseConfig = {
    apiKey: "AIzaSyC8SsMUZYY465oloInKP-vCtOuSpLqSsDM",
    authDomain: "amanzone-trading.firebaseapp.com",
    projectId: "amanzone-trading"
};
const firebaseApp = initializeApp(firebaseConfig);
const db = getFirestore(firebaseApp);

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(__dirname));

const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const MY_CHAT_ID = process.env.TELEGRAM_CHAT_ID;

// --- 1. THE CUSTOMER CHECKOUT ROUTE (Existing) ---
app.post('/api/checkout', async (req, res) => {
    try {
        const { name, phone, address, items, total } = req.body;
        const msg = `🚨 *NEW ORDER*\n👤: ${name}\n📞: ${phone}\n📍: ${address}\n🛒 *ITEMS:*\n${items}\n💰 *Total:* ${total} ETB`;

        await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ chat_id: MY_CHAT_ID, text: msg, parse_mode: 'Markdown' })
        });
        res.status(200).json({ success: true });
    } catch (error) {
        res.status(500).json({ success: false });
    }
});

// --- 2. THE NEW ADMIN BOT ROUTE (Webhook) ---
app.post('/api/bot', async (req, res) => {
    // 1. Acknowledge receipt to Telegram immediately
    res.sendStatus(200); 

    const msg = req.body.message;
    if (!msg || !msg.text) return; // Ignore edits or images for now

    const chatId = msg.chat.id.toString();
    const text = msg.text.trim();

    // SECURITY: If it's not Ted's exact Chat ID, ignore the message!
    if (chatId !== MY_CHAT_ID) return;

    // Check if the message is an "add" command
    // Format expected: /add Name, Category, Price, ImageURL
    if (text.startsWith('/add')) {
        try {
            // Remove '/add ' and split by commas
            const rawData = text.replace('/add ', '').split(',');
            
            if (rawData.length < 3) {
                return sendBotReply("⚠️ Format error. Use:\n/add Name, Category, Price, ImageLink");
            }

            const newProduct = {
                name: rawData[0].trim(),
                category: rawData[1].trim(),
                price: rawData[2].trim(),
                image: rawData[3] ? rawData[3].trim() : "No Image"
            };

            // Save to Firebase
            await addDoc(collection(db, "products"), newProduct);
            sendBotReply(`✅ Success! Added to database:\n📦 ${newProduct.name}\n💰 ${newProduct.price} ETB`);
            
        } catch (error) {
            sendBotReply("❌ Error saving to database.");
            console.error(error);
        }
    }
});

// Helper function to make bot reply
async function sendBotReply(text) {
    await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: MY_CHAT_ID, text: text })
    });
}

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`✅ Server is live on port ${PORT}`);
});