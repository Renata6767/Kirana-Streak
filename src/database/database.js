
const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '../../data');
const DATA_FILE = path.join(DATA_DIR, 'streaks.json');

if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
}

if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, JSON.stringify({
        users: {},
        streaks: {}
    }, null, 2));
}

function loadDatabase() {
    try {
        return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
    } catch (error) {
        console.error('Database error:', error);
        return { users: {}, streaks: {} };
    }
}

function saveDatabase(data) {
    fs.writeFileSync(
        DATA_FILE,
        JSON.stringify(data, null, 2)
    );
}

function getUser(userId) {
    const db = loadDatabase();

    if (!db.users[userId]) {
        db.users[userId] = {
            totalStreak: 0,
            bestStreak: 0,
            activeStreaks: [],
            createdAt: new Date().toISOString()
        };

        saveDatabase(db);
    }

    return db.users[userId];
}

function getStreaks() {
    return loadDatabase().streaks;
}

function saveStreak(streakId, streakData) {
    const db = loadDatabase();
    db.streaks[streakId] = streakData;
    saveDatabase(db);
}

function getStreak(streakId) {
    const db = loadDatabase();
    return db.streaks[streakId] || null;
}

module.exports = {
    loadDatabase,
    saveDatabase,
    getUser,
    getStreaks,
    saveStreak,
    getStreak
};

