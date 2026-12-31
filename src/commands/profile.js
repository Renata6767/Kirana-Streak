
const {
    SlashCommandBuilder,
    EmbedBuilder
} = require('discord.js');

const {
    getStreaks
} = require('../database/database');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('profile')
        .setDescription('Lihat profil Daily Streak pengguna')
        .addUserOption(option =>
            option
                .setName('user')
                .setDescription('Pilih pengguna')
                .setRequired(false)
        ),

    async execute(interaction) {
        try {
            // Pilih target pengguna
            const target =
                interaction.options.getUser('user') ||
                interaction.user;

            // Ambil semua data streak
            const streakData = getStreaks();

            const allStreaks = Object.values(streakData);

            // Cari streak milik pengguna
            const userStreaks = allStreaks.filter(streak =>
                Array.isArray(streak.users) &&
                streak.users.includes(target.id)
            );

            // Hitung statistik
            const totalStreaks = userStreaks.length;

            const currentStreak = userStreaks.reduce(
                (total, streak) => total + (streak.count || 0),
                0
            );

            const bestStreak = userStreaks.reduce(
                (best, streak) =>
                    Math.max(best, streak.best || 0),
                0
            );

            // Cari pasangan aktif
            const activePartners = userStreaks.map(streak => {
                const partnerId = streak.users.find(
                    id => id !== target.id
                );

                return partnerId
                    ? `<@${partnerId}>`
                    : 'Tidak diketahui';
            });

            // Buat embed
            const embed = new EmbedBuilder()
                .setColor('#9333EA')
                .setAuthor({
                    name: 'Kirana>< • User Profile'
                })
                .setTitle(`💜 ${target.username}`)
                .setThumbnail(
                    target.displayAvatarURL({
                        size: 512
                    })
                )
                .setDescription(
                    `Statistik Daily Streak milik <@${target.id}>`
                )
                .addFields(
                    {
                        name: '🔥 Total Streak',
                        value: `**${totalStreaks}**`,
                        inline: true
                    },
                    {
                        name: '⚡ Current Streak',
                        value: `**${currentStreak} hari**`,
                        inline: true
                    },
                    {
                        name: '🏆 Best Streak',
                        value: `**${bestStreak} hari**`,
                        inline: true
                    },
                    {
                        name: '💜 Active Partners',
                        value: activePartners.length > 0
                            ? activePartners.join('\n')
                            : 'Belum memiliki pasangan streak.',
                        inline: false
                    }
                )
                        .setImage(
    'https://media1.tenor.com/m/cOTgvVe6PVoAAAAd/animes-anime.gif'
)
.setFooter({
    text: 'Kirana>< • Daily Streak System'
})
.setTimestamp();

            await interaction.reply({
                embeds: [embed]
            });

        } catch (error) {
            console.error('Profile Error:', error);

            const response = {
                content: 'Terjadi kesalahan saat mengambil profil.',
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

