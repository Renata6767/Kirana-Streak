const {
    loadDatabase,
    saveDatabase
} = require('../database/database');

function getJakartaTime() {
    const now = new Date();

    const date = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Jakarta',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
    }).format(now);

    const time = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Asia/Jakarta',
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23'
    }).format(now);

    return { date, time };
}

async function sendReminders(client) {
    const { date, time } = getJakartaTime();

    // Pengingat dikirim pukul 20.00 WIB
    if (time !== '20:00') return;

    const db = loadDatabase();
    db.streaks ||= {};

    for (const streak of Object.values(db.streaks)) {
        if (!streak.users || streak.users.length !== 2) {
            continue;
        }

        streak.checkins ||= {};
        streak.remindersSent ||= {};

        const checkedUsers = streak.checkins[date] || [];

        for (const userId of streak.users) {

            // Sudah check-in, tidak perlu diingatkan
            if (checkedUsers.includes(userId)) {
                continue;
            }

            // Sudah pernah menerima reminder hari ini
            if (streak.remindersSent[userId] === date) {
                continue;
            }

            try {
                const user = await client.users.fetch(userId);

                await user.send({
                    embeds: [{
                        color: 0x9333EA,
                        title: '🔥 Daily Streak Reminder!',
                        description:
                            'Jangan lupa check-in streak kamu hari ini!\n\n' +
                            'Gunakan tag pasangan atau reply pesan pasangan di server Discord untuk check-in.\n\n' +
                            'Jaga streak kalian tetap menyala! 💜',
                        footer: {
                            text: 'Kirana>< • Daily Reminder'
                        }
                    }]
                });

                streak.remindersSent[userId] = date;

            } catch (error) {
                console.error(
                    `Reminder gagal untuk ${userId}:`,
                    error.message
                );
            }
        }

        saveDatabase(db);
    }
}

function startReminder(client) {
    console.log('🔥 Daily Reminder aktif!');

    sendReminders(client).catch(console.error);

    setInterval(() => {
        sendReminders(client).catch(console.error);
    }, 60000);
}

module.exports = {
    startReminder,
    sendReminders
};
