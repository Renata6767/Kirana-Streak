const {
    SlashCommandBuilder,
    EmbedBuilder
} = require('discord.js');

const {
    loadDatabase,
    saveDatabase
} = require('../database/database');

const fs = require('fs');
const path = require('path');

function getToday() {
    return new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Jakarta',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
    }).format(new Date());
}

function makePairId(guildId, user1, user2) {
    return `${guildId}_${[user1, user2].sort().join('_')}`;
}

function makeGroupId(guildId, userId) {
    return `${guildId}_group_${userId}_${Date.now()}`;
}

function makeEmbed(title, description) {
    return new EmbedBuilder()
        .setColor('#F4A7C5')
        .setTitle(title)
        .setDescription(description)
        .setFooter({
            text: 'Kirana>< • Daily Streak'
        })
        .setTimestamp();
}

function updateStreak(streak, date) {
    if (streak.lastCompleted === date) return;

    const yesterday = new Date(`${date}T12:00:00Z`);
    yesterday.setUTCDate(yesterday.getUTCDate() - 1);

    const previousDate = yesterday.toISOString().slice(0, 10);

    streak.count =
        streak.lastCompleted === previousDate
            ? (streak.count || 0) + 1
            : 1;

    streak.best = Math.max(
        streak.best || 0,
        streak.count
    );

    streak.lastCompleted = date;
}

module.exports = {
    data: new SlashCommandBuilder()
        .setName('streak')
        .setDescription('Daily Streak Kirana><')

        .addSubcommand(sub =>
            sub.setName('invite')
                .setDescription('Undang teman membuat streak berdua')
                .addUserOption(o =>
                    o.setName('user')
                        .setDescription('Teman')
                        .setRequired(true)
                )
        )

        .addSubcommand(sub =>
            sub.setName('accept')
                .setDescription('Terima undangan streak berdua')
                .addUserOption(o =>
                    o.setName('user')
                        .setDescription('Pengirim undangan')
                        .setRequired(true)
                )
        )

        .addSubcommand(sub =>
            sub.setName('check')
                .setDescription('Check-in streak')
        )

        .addSubcommand(sub =>
            sub.setName('profile')
                .setDescription('Lihat profil streak')
        )

        .addSubcommand(sub =>
            sub.setName('end')
                .setDescription('Akhiri streak berdua')
        )

        // GROUP CREATE
        .addSubcommand(sub =>
            sub.setName('group-create')
                .setDescription('Buat grup streak maksimal 10 orang')
        )

        // GROUP INVITE
        .addSubcommand(sub =>
            sub.setName('group-invite')
                .setDescription('Undang anggota ke grup streak')
                .addUserOption(o =>
                    o.setName('user')
                        .setDescription('Anggota yang diundang')
                        .setRequired(true)
                )
        )

        // GROUP ACCEPT
        .addSubcommand(sub =>
            sub.setName('group-accept')
                .setDescription('Terima undangan grup streak')
                .addUserOption(o =>
                    o.setName('user')
                        .setDescription('Pengundang')
                        .setRequired(true)
                )
        )

        // GROUP PROFILE
        .addSubcommand(sub =>
            sub.setName('group-profile')
                .setDescription('Lihat profil grup streak')
        )

        // GROUP END
        .addSubcommand(sub =>
            sub.setName('group-end')
                .setDescription('Akhiri grup streak')
        ),

    async execute(interaction) {
        try {
            if (!interaction.guildId) {
                return interaction.editReply({
                    content: 'Command hanya bisa digunakan di server Discord.'
                });
            }

            const action = interaction.options.getSubcommand();
            const user = interaction.user;
            const guildId = interaction.guildId;

            const db = loadDatabase();

            db.users ||= {};
            db.streaks ||= {};
            db.pendingInvites ||= {};
            db.streakGroups ||= {};
            db.pendingGroupInvites ||= {};

            const respond = options =>
                interaction.editReply(options);

            // =========================
            // STREAK BERDUA - INVITE
            // =========================

            if (action === 'invite') {
                const target = interaction.options.getUser('user');

                if (target.bot || target.id === user.id) {
                    return respond({
                        content: 'Pengguna tidak valid.'
                    });
                }

                const id = makePairId(guildId, user.id, target.id);

                if (db.streaks[id]) {
                    return respond({
                        content: 'Kalian sudah mempunyai streak.'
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

                return respond({
                    embeds: [
                        makeEmbed(
                            '💌 Undangan Streak!',
                            `${user} mengundang ${target}!\n\n` +
                            `Terima dengan:\n` +
                            `\`/streak accept user:${user.username}\``
                        )
                    ]
                });
            }

            // =========================
            // STREAK BERDUA - ACCEPT
            // =========================

            if (action === 'accept') {
                const inviter = interaction.options.getUser('user');

                const id = makePairId(
                    guildId,
                    user.id,
                    inviter.id
                );

                const invite = db.pendingInvites[id];

                if (
                    inviter.bot ||
                    !invite ||
                    invite.to !== user.id ||
                    Date.now() - invite.createdAt >= 86400000
                ) {
                    return respond({
                        content: 'Undangan tidak ditemukan atau kedaluwarsa.'
                    });
                }

                if (db.streaks[id]) {
                    return respond({
                        content: 'Streak sudah dibuat.'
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

                return respond({
                    embeds: [
                        makeEmbed(
                            '💜 Streak Dimulai!',
                            `${inviter} dan ${user} sekarang menjadi pasangan streak!`
                        )
                    ]
                });
            }

            // =========================
            // GROUP CREATE
            // =========================

            if (action === 'group-create') {
                const existing = Object.values(db.streakGroups).find(
                    g =>
                        g.guildId === guildId &&
                        g.users.includes(user.id)
                );

                if (existing) {
                    return respond({
                        content: 'Kamu sudah tergabung dalam grup streak.'
                    });
                }

                const id = makeGroupId(guildId, user.id);

                db.streakGroups[id] = {
                    id,
                    guildId,
                    owner: user.id,
                    users: [user.id],
                    count: 0,
                    best: 0,
                    checkins: {},
                    lastCompleted: null,
                    createdAt: getToday()
                };

                saveDatabase(db);

                return respond({
                    embeds: [
                        makeEmbed(
                            '🔥 Grup Streak Dibuat!',
                            `Grup berhasil dibuat oleh ${user}!\n\n` +
                            '**Anggota: 1/10**\n' +
                            'Undang teman menggunakan `/streak group-invite`.'
                        )
                    ]
                });
            }

            // =========================
            // GROUP INVITE
            // =========================

            if (action === 'group-invite') {
                const target = interaction.options.getUser('user');

                if (target.bot || target.id === user.id) {
                    return respond({
                        content: 'Pengguna tidak valid.'
                    });
                }

                const group = Object.values(db.streakGroups).find(
                    g =>
                        g.guildId === guildId &&
                        g.owner === user.id
                );

                if (!group) {
                    return respond({
                        content: 'Kamu bukan pemilik grup streak.'
                    });
                }

                if (group.users.length >= 10) {
                    return respond({
                        content: 'Grup sudah penuh (10/10).'
                    });
                }

                if (group.users.includes(target.id)) {
                    return respond({
                        content: 'User tersebut sudah menjadi anggota grup.'
                    });
                }

                const targetGroup = Object.values(db.streakGroups).find(
                    g =>
                        g.guildId === guildId &&
                        g.users.includes(target.id)
                );

                if (targetGroup) {
                    return respond({
                        content: 'User tersebut sudah tergabung dalam grup lain.'
                    });
                }

            const targetPair = Object.values(db.streaks).find(
    s =>
        s.guildId === guildId &&
        s.users.includes(target.id)
);

if (targetPair) {
    return respond({
        content: 'User tersebut sudah memiliki streak berdua.'
    });
}

    const inviteId = `${group.id}_${target.id}`;

                db.pendingGroupInvites[inviteId] = {
                    groupId: group.id,
                    guildId,
                    from: user.id,
                    to: target.id,
                    createdAt: Date.now()
                };

                saveDatabase(db);

                return respond({
                    embeds: [
                        makeEmbed(
                            '💌 Undangan Grup!',
                            `${user} mengundang ${target} ke grup streak!\n\n` +
                            `Terima dengan:\n` +
                            `\`/streak group-accept user:${user.username}\``
                        )
                    ]
                });
            }

            // =========================
            // GROUP ACCEPT
            // =========================

            if (action === 'group-accept') {
                const inviter = interaction.options.getUser('user');

                const inviteId = Object.keys(
                    db.pendingGroupInvites
                ).find(id => {
                    const invite = db.pendingGroupInvites[id];

                    return invite.guildId === guildId &&
                        invite.from === inviter.id &&
                        invite.to === user.id;
                });

                const invite = inviteId
                    ? db.pendingGroupInvites[inviteId]
                    : null;

                if (
                    !invite ||
                    inviter.bot ||
                    Date.now() - invite.createdAt >= 86400000
                ) {
                    return respond({
                        content: 'Undangan tidak ditemukan atau kedaluwarsa.'
                    });
                }

                const group = db.streakGroups[invite.groupId];

                if (!group || group.guildId !== guildId) {
                    delete db.pendingGroupInvites[inviteId];
                    saveDatabase(db);

                    return respond({
                        content: 'Grup sudah tidak tersedia.'
                    });
                }

                if (group.users.length >= 10) {
                    return respond({
                        content: 'Grup sudah penuh (10/10).'
                    });
                }

                const alreadyJoined = Object.values(
                    db.streakGroups
                ).some(g =>
                    g.guildId === guildId &&
                    g.users.includes(user.id)
                );

                const alreadyInPair = Object.values(
                    db.streaks
                ).some(s =>
                    s.guildId === guildId &&
                    s.users.includes(user.id)
                );

                if (alreadyJoined || alreadyInPair) {
                    return respond({
                        content: 'Kamu sudah memiliki streak aktif.'
                    });
                }

                group.users.push(user.id);

                delete db.pendingGroupInvites[inviteId];

                saveDatabase(db);

                return respond({
                    embeds: [
                        makeEmbed(
                            '🔥 Anggota Bergabung!',
                            `${user} berhasil bergabung!\n\n` +
                            `Anggota sekarang: **${group.users.length}/10**`
                        )
                    ]
                });
            }
            // =========================
            // GROUP PROFILE
            // =========================

            if (action === 'group-profile') {
                const group = Object.values(db.streakGroups).find(
                    g =>
                        g.guildId === guildId &&
                        g.users.includes(user.id)
                );

                if (!group) {
                    return respond({
                        content: 'Kamu belum bergabung dengan grup streak.'
                    });
                }

                const today = getToday();

                group.checkins ||= {};
                const checked = group.checkins[today] || [];

                const members = group.users.map((id, index) => {
                    const status = checked.includes(id)
                        ? '✅ Sudah check-in'
                        : '❌ Belum check-in';

                    return `${index + 1}. <@${id}> — ${status}`;
                }).join('\n');

                const total = group.users.length;
                const completed = checked.filter(
                    id => group.users.includes(id)
                ).length;

                const percentage = total > 0
                    ? Math.round((completed / total) * 100)
                    : 0;

                return respond({
                    embeds: [
                        makeEmbed(
                            '🎸 Group Daily Streak',
                            `🔥 **${group.count || 0} hari**\n` +
                            `🏆 Best: **${group.best || 0} hari**\n` +
                            `👥 Anggota: **${total}/10**\n` +
                            `📊 Check-in: **${completed}/${total} (${percentage}%)**\n\n` +
                            '**Check-in hari ini:**\n' +
                            members
                        )
                    ]
                });
            }

            // =========================
            // GROUP END
            // =========================

            if (action === 'group-end') {
                const group = Object.values(db.streakGroups).find(
                    g =>
                        g.guildId === guildId &&
                        g.owner === user.id
                );

                if (!group) {
                    return respond({
                        content: 'Kamu bukan pemilik grup streak.'
                    });
                }

                delete db.streakGroups[group.id];

                for (const [id, invite] of Object.entries(
                    db.pendingGroupInvites
                )) {
                    if (invite.groupId === group.id) {
                        delete db.pendingGroupInvites[id];
                    }
                }

                saveDatabase(db);

                return respond({
                    content: '💔 Grup streak berhasil diakhiri.'
                });
            }

            // =========================
            // CHECK-IN
            // =========================

            if (action === 'check') {
                const group = Object.values(db.streakGroups).find(
                    g =>
                        g.guildId === guildId &&
                        g.users.includes(user.id)
                );

                const pair = Object.values(db.streaks).find(
                    s =>
                        s.guildId === guildId &&
                        s.users.includes(user.id)
                );

                const streak = group || pair;

                if (!streak) {
                    return respond({
                        content: 'Kamu belum mempunyai streak aktif.'
                    });
                }

                const date = getToday();

                streak.checkins[date] ||= [];

                if (streak.checkins[date].includes(user.id)) {
                    return respond({
                        content: 'Kamu sudah check-in hari ini!'
                    });
                }

                streak.checkins[date].push(user.id);

                const completed = streak.users.every(
                    id => streak.checkins[date].includes(id)
                );

                if (completed) {
                    updateStreak(streak, date);
                }

                saveDatabase(db);

                return respond({
                    embeds: [
                        makeEmbed(
                            completed
                                ? '🔥 Daily Streak Complete!'
                                : '💜 Check-in Berhasil!',
                            completed
                                ? `Semua anggota sudah check-in!\n\n` +
                                  `Streak: **${streak.count} hari**`
                                : `Kamu berhasil check-in!\n\n` +
                                  `Check-in: **${streak.checkins[date].length}/${streak.users.length}**`
                        )
                    ]
                });
            }

            // =========================
            // PROFILE BERDUA
            // =========================

            if (action === 'profile') {
                const streak = Object.values(db.streaks).find(
                    s =>
                        s.guildId === guildId &&
                        s.users.includes(user.id)
                );

                if (!streak) {
                    return respond({
                        content: 'Kamu belum memiliki pasangan streak.'
                    });
                }

                const partner = streak.users.find(
                    id => id !== user.id
                );

                const embed = makeEmbed(
                    '🎸 Daily Streak',
                    `<@${user.id}> & <@${partner}>\n\n` +
                    `🔥 **${streak.count} Apii**\n` +
                    `🏆 Best: **${streak.best || 0} Apii**`
                );

                const gifPath = path.join(
                    __dirname,
                    '../../assets/kon.gif'
                );

                const response = { embeds: [embed] };

                if (fs.existsSync(gifPath)) {
                    const { AttachmentBuilder } = require('discord.js');

                    embed.setImage('attachment://kon.gif');

                    response.files = [
                        new AttachmentBuilder(gifPath, {
                            name: 'kon.gif'
                        })
                    ];
                }

                return respond(response);
            }

            // =========================
            // END BERDUA
            // =========================

            if (action === 'end') {
                const streak = Object.values(db.streaks).find(
                    s =>
                        s.guildId === guildId &&
                        s.users.includes(user.id)
                );

                if (!streak) {
                    return respond({
                        content: 'Kamu tidak memiliki streak berdua.',
                        ephemeral: true
                    });
                }

                if (!streak.users.includes(user.id)) {
                    return respond({
                        content: 'Kamu bukan anggota streak ini.',
                        ephemeral: true
                    });
                }

                delete db.streaks[streak.id];
                saveDatabase(db);

                return respond({
                    content: '💔 Streak berdua berhasil diakhiri.'
                });
            }

        } catch (error) {
            console.error('Streak Command Error:', error);

            return respond({
                content: 'Terjadi kesalahan saat menjalankan fitur streak.',
                ephemeral: true
            });
        }
    }
};
