const {
    SlashCommandBuilder,
    EmbedBuilder
} = require('discord.js');

const {
    loadDatabase,
    saveDatabase
} = require('../database/database');

function getJakartaDate() {
    return new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Jakarta',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
    }).format(new Date());
}

function getDayDifference(date1, date2) {
    const first = new Date(`${date1}T00:00:00Z`);
    const second = new Date(`${date2}T00:00:00Z`);

    return Math.round(
        (second - first) / (1000 * 60 * 60 * 24)
    );
}

module.exports = {
    data: new SlashCommandBuilder()
        .setName('restore')
        .setDescription('Pulihkan streak yang terputus'),

    async execute(interaction) {
        try {
            const db = loadDatabase();
            db.streaks ||= {};

            const streak = Object.values(db.streaks).find(
                item =>
                    item.users &&
                    item.users.includes(interaction.user.id)
            );

            if (!streak) {
                return interaction.reply({
                    content: 'Kamu belum memiliki pasangan streak.',
                    ephemeral: true
                });
            }

            const today = getJakartaDate();

            if (!streak.lastCompleted) {
                return interaction.reply({
                    content: 'Belum ada streak yang bisa dipulihkan.',
                    ephemeral: true
                });
            }

            const missedDays = getDayDifference(
                streak.lastCompleted,
                today
            );

            if (missedDays <= 0) {
                return interaction.reply({
                    content: 'Streak kalian masih aktif hari ini! 🔥',
                    ephemeral: true
                });
            }

            if (missedDays > 2) {
                return interaction.reply({
                    content:
                        '❌ Streak sudah terputus lebih dari 2 hari.\n' +
                        'Kesempatan Restore sudah tidak berlaku.',
                    ephemeral: true
                });
            }

            if (streak.restoreUsed) {
                return interaction.reply({
                    content:
                        'Kesempatan Restore untuk streak ini sudah digunakan.',
                    ephemeral: true
                });
            }

            streak.restoreUsed = true;

            streak.checkins ||= {};
            streak.checkins[today] = [...streak.users];

            streak.lastCompleted = today;

            saveDatabase(db);

            const partnerId = streak.users.find(
                id => id !== interaction.user.id
            );

            const embed = new EmbedBuilder()
                .setColor('#9333EA')
                .setTitle('💜 Streak Berhasil Dipulihkan!')
                .setDescription(
                    `Streak bersama <@${partnerId}> berhasil dipulihkan!\n\n` +
                    `🔥 Current Streak: **${streak.count} hari**\n` +
                    `⏳ Hari terlewat: **${missedDays} hari**\n` +
                    `✨ Kesempatan Restore telah digunakan.`
                )
                .setFooter({
                    text: 'Kirana>< • Daily Streak'
                })
                .setTimestamp();

            await interaction.reply({
                embeds: [embed]
            });

        } catch (error) {
            console.error('Restore Error:', error);

            await interaction.reply({
                content: 'Terjadi kesalahan saat memulihkan streak.',
                ephemeral: true
            });
        }
    }
};
