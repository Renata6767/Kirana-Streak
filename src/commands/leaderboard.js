
const {
    SlashCommandBuilder,
    EmbedBuilder
} = require('discord.js');

const {
    getStreaks
} = require('../database/database');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('leaderboard')
        .setDescription('Lihat peringkat Daily Streak Kirana'),

    async execute(interaction) {
        try {
            // Ambil data streak dari database
            const streakData = getStreaks();

            // Ubah object menjadi array
            const streaks = Object.values(streakData);

            // Periksa apakah ada data
            if (streaks.length === 0) {
                return interaction.reply({
                    content: 'Belum ada pasangan streak. Jadilah yang pertama! 🔥',
                    ephemeral: true
                });
            }

            // Urutkan berdasarkan streak tertinggi
            const sorted = streaks
                .sort((a, b) => b.count - a.count)
                .slice(0, 10);

            // Medal ranking
            const medals = [
                '🥇',
                '🥈',
                '🥉'
            ];

            // Buat daftar ranking
            const ranking = sorted.map((streak, index) => {
                const members = streak.users
                    .map(id => `<@${id}>`)
                    .join(' & ');

                const medal = medals[index] || `**#${index + 1}**`;

                return [
                    `${medal} ${members}`,
                    `🔥 Current Streak: **${streak.count} hari**`,
                    `🏆 Best Streak: **${streak.best} hari**`
                ].join('\n');
            });

            // Buat embed leaderboard
            const embed = new EmbedBuilder()
                .setColor('#9333EA')
                .setTitle('🏆 Kirana>< Leaderboard')
                .setDescription(
                    'Daftar pasangan dengan streak tertinggi!\n\n' +
                    ranking.join('\n\n')
                )
                .setFooter({
                    text: 'Kirana>< • Daily Streak System'
                })
                .setTimestamp();

            // Kirim leaderboard
            await interaction.reply({
                embeds: [embed]
            });

        } catch (error) {
            console.error('Leaderboard Error:', error);

            const response = {
                content: 'Terjadi kesalahan saat mengambil leaderboard.',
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

