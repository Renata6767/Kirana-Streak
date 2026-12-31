
require('dotenv').config();

const {
    REST,
    Routes
} = require('discord.js');

const streakCommand = require('./commands/streak');

const commands = [
    streakCommand.data.toJSON()
];

const rest = new REST({ version: '10' })
    .setToken(process.env.DISCORD_TOKEN);

async function deployCommands() {
    try {
        console.log('Mendaftarkan slash commands...');

        await rest.put(
            Routes.applicationCommands(process.env.CLIENT_ID),
            { body: commands }
        );

        console.log('================================');
        console.log('Kirana>< Commands berhasil didaftarkan!');
        console.log('================================');

    } catch (error) {
        console.error('Deploy error:', error);
    }
}

deployCommands();

