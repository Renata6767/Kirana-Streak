const path = require('path');
const { startReminder } = require('./events/reminder');
require('dotenv').config();

const {
    Client,
    GatewayIntentBits,
    Collection,
    Events
} = require('discord.js');

const streakCommand = require('./commands/streak');

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent
    ]
});

client.commands = new Collection();

// Daftarkan command
client.commands.set(
    streakCommand.data.name,
    streakCommand
);

// Bot online
client.once(Events.ClientReady, readyClient => {
    console.log('==============================');
    console.log('Kirana>< ONLINE 🔥');
    console.log(`Bot: ${readyClient.user.tag}`);
    console.log(`Servers: ${readyClient.guilds.cache.size}`);
    console.log('==============================');
    startReminder(readyClient);
});
// Interaction handler
client.on(Events.InteractionCreate, async interaction => {
    if (!interaction.isChatInputCommand()) return;

    const command = client.commands.get(
        interaction.commandName
    );

    if (!command) return;

    try {
        // Beri tahu Discord bahwa bot sedang memproses
        await interaction.deferReply();

        // Jalankan command
        await command.execute(interaction, client);

    } catch (error) {
        console.error('Command Error:', error);

        try {
            if (interaction.deferred) {
                await interaction.editReply({
                    content: 'Terjadi kesalahan saat menjalankan command.'
                });
            } else if (interaction.replied) {
                await interaction.followUp({
                    content: 'Terjadi kesalahan saat menjalankan command.'
                });
            } else {
              return interaction.editReply({
    embeds: [embed],
    files: [gif]
});
            }
        } catch (replyError) {
            console.error('Reply Error:', replyError);
        }
    }
});

if (!process.env.DISCORD_TOKEN) {
    throw new Error('DISCORD_TOKEN belum diisi di .env');
}

const {
    loadDatabase,
    saveDatabase
} = require('./database/database');

function getToday() {
    return new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Jakarta',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
    }).format(new Date());
}

function getDayDifferenceForCheckin(date1, date2) {
    const first = new Date(`${date1}T00:00:00Z`);
    const second = new Date(`${date2}T00:00:00Z`);

    return Math.round((second - first) / 86400000);
}

client.on(Events.MessageCreate, async message => {
    if (message.author.bot) return;
    if (message.reference) return;

    try {
        const targetUser = message.mentions.users.first();

        if (!targetUser) return;
        if (targetUser.bot) return;
        if (targetUser.id === message.author.id) return;

        const db = loadDatabase();

        db.streaks ||= {};
        db.streakGroups ||= {};

        const today = getToday();
        const authorId = message.author.id;
        const targetId = targetUser.id;

        // Cari grup yang berisi pengirim dan target tag
        let streak = Object.values(db.streakGroups).find(group =>
            group.guildId === message.guildId &&
            group.users?.includes(authorId) &&
            group.users?.includes(targetId)
        );

        let isGroup = Boolean(streak);

        // Jika tidak ada grup, cari streak berdua
        if (!streak) {
            streak = Object.values(db.streaks).find(pair =>
                pair.guildId === message.guildId &&
                pair.users?.includes(authorId) &&
                pair.users?.includes(targetId)
            );
        }

        if (!streak) return;

        streak.checkins ||= {};
        streak.checkins[today] ||= [];

        // Cegah check-in dua kali
        if (streak.checkins[today].includes(authorId)) {
            return;
        }

        // Check-in hanya untuk pengirim pesan
        streak.checkins[today].push(authorId);

        const allChecked = streak.users.every(id =>
            streak.checkins[today].includes(id)
        );

        if (allChecked && streak.lastCompleted !== today) {
            streak.count = streak.lastCompleted &&
                getDayDifferenceForCheckin(
                    streak.lastCompleted,
                    today
                ) === 1
                ? (streak.count || 0) + 1
                : 1;

            streak.best = Math.max(
                streak.best || 0,
                streak.count
            );

            streak.lastCompleted = today;
        }

        saveDatabase(db);

        const type = isGroup ? 'Grup Streak' : 'Streak Berdua';

        await message.reply({
            content: allChecked
                ? `🔥 **${type} selesai check-in hari ini!**\nAnggota: **${streak.users.length}**\nStreak: **${streak.count} hari**`
                : `💜 <@${authorId}> berhasil check-in!\nMenunggu anggota lainnya.`
        });

    } catch (error) {
        console.error('Auto Check-in Error:', error);
    }
});

function getDayDifferenceForCheckin(date1, date2) {
    const first = new Date(`${date1}T00:00:00Z`);
    const second = new Date(`${date2}T00:00:00Z`);

    return Math.round(
        (second - first) / 86400000
    );
}

client.login(process.env.DISCORD_TOKEN);

