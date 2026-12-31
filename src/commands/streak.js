
const {
    SlashCommandBuilder,
    EmbedBuilder
} = require('discord.js');

const {
    loadDatabase,
    saveDatabase
} = require('../database/database');

// ==============================
// DATE SYSTEM
// ==============================

function getToday() {
    return new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Jakarta',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
    }).format(new Date());
}

// ==============================
// PAIR ID PER SERVER
// ==============================

function makePairId(guildId, user1, user2) {
    return `${guildId}_${[user1, user2].sort().join('_')}`;
}

// ==============================
// EMBED SYSTEM
// ==============================

function makeEmbed(title, description) {
    return new EmbedBuilder()
        .setColor('#9333EA')
        .setTitle(title)
        .setDescription(description)
        .setFooter({
            text: 'Kirana>< • Daily Streak'
        })
        .setTimestamp();
}

// ==============================
// COMMAND
// ==============================

module.exports = {
    data: new SlashCommandBuilder()
        .setName('streak')
        .setDescription('Daily Streak Kirana><')

        .addSubcommand(sub =>
            sub
                .setName('invite')
                .setDescription('Undang teman membuat streak')
                .addUserOption(option =>
                    option
                        .setName('user')
                        .setDescription('Teman yang ingin diundang')
                        .setRequired(true)
                )
        )

        .addSubcommand(sub =>
            sub
                .setName('accept')
                .setDescription('Terima undangan streak')
                .addUserOption(option =>
                    option
                        .setName('user')
                        .setDescription('Pengirim undangan')
                        .setRequired(true)
                )
        )

        .addSubcommand(sub =>
            sub
                .setName('check')
                .setDescription('Check-in streak harian')
        )

        .addSubcommand(sub =>
            sub
                .setName('profile')
                .setDescription('Lihat profil streak server ini')
        )

        .addSubcommand(sub =>
            sub
                .setName('end')
                .setDescription('Akhiri streak')
        ),

    async execute(interaction) {
        try {
            if (!interaction.guildId) {
                return interaction.reply({
                    content: 'Command ini hanya bisa digunakan di server Discord.',
                    ephemeral: true
                });
            }

            const action = interaction.options.getSubcommand();
            const user = interaction.user;
            const guildId = interaction.guildId;

            const db = loadDatabase();

            db.users ||= {};
            db.streaks ||= {};
            db.pendingInvites ||= {};

            // ==============================
            // INVITE
            // ==============================

            if (action === 'invite') {
                const target = interaction.options.getUser('user');

                if (
                    target.bot ||
                    target.id === user.id
                ) {
                    return interaction.reply({
                        content: 'Pengguna tidak valid.',
                        ephemeral: true
                    });
                }

                const id = makePairId(
                    guildId,
                    user.id,
                    target.id
                );

                if (db.streaks[id]) {
                    return interaction.reply({
                        content: 'Kalian sudah mempunyai streak di server ini!',
                        ephemeral: true
                    });
                }

                const existingInvite = db.pendingInvites[id];

                if (existingInvite &&
                    Date.now() - existingInvite.createdAt < 86400000) {
                    return interaction.reply({
                        content: 'Undangan streak sudah dikirim dan masih berlaku.',
                        ephemeral: true
                    });
                }

                db.pendingInvites[id] = {
                    id,
                    guildId,
                    from: user.id,
                    to: target.id,
                    createdAt: Date.now()
                };

                saveDatabase(db);

                return interaction.reply({
                    embeds: [
                        makeEmbed(
                            '💌 Undangan Streak!',
                            `**${user.username}** mengajak ${target} membuat Daily Streak bersama!\n\n` +
                            `💜 Server: **${interaction.guild.name}**\n\n` +
                            `Untuk menerima undangan, gunakan:\n` +
                            `\`/streak accept user:${user.username}\`\n\n` +
                            'Undangan berlaku selama 24 jam.'
                        )
                    ]
                });
            }

            // ==============================
            // ACCEPT
            // ==============================

            if (action === 'accept') {
                const inviter = interaction.options.getUser('user');

                if (
                    inviter.bot ||
                    inviter.id === user.id
                ) {
                    return interaction.reply({
                        content: 'Pengguna tidak valid.',
                        ephemeral: true
                    });
                }

                const id = makePairId(
                    guildId,
                    inviter.id,
                    user.id
                );

                const invite = db.pendingInvites[id];

                if (
                    !invite ||
                    invite.guildId !== guildId ||
                    invite.from !== inviter.id ||
                    invite.to !== user.id
                ) {
                    return interaction.reply({
                        content: 'Undangan tidak ditemukan di server ini.',
                        ephemeral: true
                    });
                }

                if (Date.now() - invite.createdAt > 86400000) {
                    delete db.pendingInvites[id];
                    saveDatabase(db);

                    return interaction.reply({
                        content: 'Undangan sudah kedaluwarsa.',
                        ephemeral: true
                    });
                }

                if (db.streaks[id]) {
                    return interaction.reply({
                        content: 'Streak kalian sudah dibuat.',
                        ephemeral: true
                    });
                }

                db.streaks[id] = {
                    id,
                    guildId,
                    users: [inviter.id, user.id],
                    count: 0,
                    best: 0,
                    checkins: {},
                    lastCompleted: null,
                    restoreUsed: false,
                    createdAt: getToday()
                };

                delete db.pendingInvites[id];

                saveDatabase(db);

                return interaction.reply({
                    embeds: [
                        makeEmbed(
                            '💜 Streak Dimulai!',
                            `${inviter} dan ${user} sekarang menjadi pasangan streak!\n\n` +
                            `🔥 Current Streak: **0 hari**\n` +
                            `🏆 Best Streak: **0 hari**\n\n` +
                            'Gunakan `/streak check` atau tag pasangan untuk check-in!'
                        )
                    ]
                });
            }

            // ==============================
            // CHECK
            // ==============================

            if (action === 'check') {
                const streak = Object.values(db.streaks).find(
                    item =>
                        item.guildId === guildId &&
                        item.users.includes(user.id)
                );

                if (!streak) {
                    return interaction.reply({
                        content: 'Kamu belum mempunyai pasangan streak di server ini.',
                        ephemeral: true
                    });
                }

                const date = getToday();

                streak.checkins ||= {};

                if (!streak.checkins[date]) {
                    streak.checkins[date] = [];
                }

                if (streak.checkins[date].includes(user.id)) {
                    return interaction.reply({
                        ephemeral: true
                    });
                }

                streak.checkins[date].push(user.id);

                const completed = streak.users.every(
                    id => streak.checkins[date].includes(id)
                );

                if (completed && streak.lastCompleted !== date) {
                    const yesterday = new Date(
                        `${date}T12:00:00Z`
                    );

                    yesterday.setUTCDate(
                        yesterday.getUTCDate() - 1
                    );

                    const previousDate = yesterday
                        .toISOString()
                        .slice(0, 10);

                    streak.count =
                        streak.lastCompleted === previousDate
                            ? streak.count + 1
                            : 1;

                    streak.best = Math.max(
                        streak.best || 0,
                        streak.count
                    );

                    streak.lastCompleted = date;
                }


saveDatabase(db);

const response = {
     embeds: [
        makeEmbed(
            completed
                ? '🔥 Daily Streak!'
                : '💜 Check-in Berhasil!',
            completed
                ? `Streak kalian sekarang **${streak.count} hari**!\n\n` +
                  'Kedua pasangan sudah check-in hari ini! 🔥'
                : `**${user.username}** berhasil check-in!\n\n` +
                  'Menunggu pasanganmu check-in juga. 💜'
        )
    ]
};

const sentMessage = await interaction.reply({
    ...response,
    fetchReply: true
});

setTimeout(async () => {
    try {
        await sentMessage.delete();
    } catch (error) {
        console.error('Gagal menghapus pesan streak:', error);
    }
}, 5000);

return;


if (interaction.deferred || interaction.replied) {
    return interaction.editReply(response);
}

return interaction.reply(response);
}


// ==============================
// PROFILE - K-ON SERVER BASED
// ==============================

if (action === 'profile') {
    const streak = Object.values(db.streaks).find(
        item =>
            item.guildId === interaction.guildId &&
            item.users.includes(user.id)
    );

    if (!streak) {
        const response = {
            content: '🎀 Kamu belum memiliki pasangan streak di server ini!',
            ephemeral: true
        };

        if (interaction.deferred || interaction.replied) {
            return interaction.followUp(response);
        }

        return interaction.reply(response);
    }

    const partnerId = streak.users.find(
        id => id !== user.id
    );

    const embed = new EmbedBuilder()
        .setColor('#F4A7C5')
        .setTitle('🎸 Daily Streak')
        .setDescription(
            `<@${user.id}> & <@${partnerId}>\n\n` +
            `**${streak.count} Apii🔥**\n` +
            `Best: **${streak.best || 0} apii**`
        )
        .setImage('attachment://kon.gif')
        .setFooter({
            text: 'Kirana>< • Ho-kago Tea Time'
        });

    const path = require('path');
    const { AttachmentBuilder } = require('discord.js');

    const gif = new AttachmentBuilder(
        path.join(__dirname, '../../assets/kon.gif'),
        { name: 'kon.gif' }
    );

    const response = {
        embeds: [embed],
        files: [gif]
    };

    if (interaction.deferred || interaction.replied) {
        return interaction.editReply(response);
    }

    return interaction.reply(response);
}


            // ==============================
            // END
            // ==============================

            if (action === 'end') {
                const streak = Object.values(db.streaks).find(
                    item =>
                        item.guildId === guildId &&
                        item.users.includes(user.id)
                );

                if (!streak) {
                    const response = {
                        content: 'Tidak ada streak aktif di server ini.',
                        ephemeral: true
                    };

                    if (interaction.deferred || interaction.replied) {
                        return interaction.followUp(response);
                    }

                    return interaction.reply(response);
                }

                const partnerId = streak.users.find(
                    id => id !== user.id
                );

                delete db.streaks[streak.id];

                saveDatabase(db);

                const response = {
                    embeds: [
                        makeEmbed(
                            '💔 Streak Berakhir',
                            `Streak bersama <@${partnerId}> telah diakhiri di server **${interaction.guild.name}**.`
                        )
                    ]
                };

                if (interaction.deferred || interaction.replied) {
                    return interaction.editReply(response);
                }

                return interaction.reply(response);
            }

        } catch (error) {
            console.error('Streak Command Error:', error);

            const response = {
                content: 'Terjadi kesalahan saat menjalankan streak command.',
                ephemeral: true
            };

            if (interaction.replied || interaction.deferred) {
                await interaction.followUp(response);
            } else {
                await interaction.reply(response);
            }
        }
    }
};

