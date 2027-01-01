
const { createCanvas, loadImage } = require('@napi-rs/canvas');

const WIDTH = 1536;
const HEIGHT = 1024;

function roundedRect(ctx, x, y, w, h, r, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fill();
}

function text(ctx, value, x, y, size, color, weight = 'bold') {
    ctx.font = `${weight} ${size}px sans-serif`;
    ctx.fillStyle = color;
    ctx.fillText(String(value), x, y);
}

async function renderStreakProfile({
    client,
    guildId,
    streak,
    isGroup = false
}) {
    const canvas = createCanvas(WIDTH, HEIGHT);
    const ctx = canvas.getContext('2d');

    // =================================
    // K-ON LIGHT MUSIC CLUB SCRAPBOOK
    // =================================

    // Warm paper background
    ctx.fillStyle = '#f5edda';
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    // Paper texture
    for (let i = 0; i < 1800; i++) {
        const x = Math.random() * WIDTH;
        const y = Math.random() * HEIGHT;

        ctx.fillStyle = 'rgba(120, 90, 55, 0.045)';
        ctx.fillRect(x, y, 2, 2);
    }

    // Notebook lines
    ctx.strokeStyle = 'rgba(130, 160, 180, 0.20)';
    ctx.lineWidth = 1;

    for (let y = 40; y < HEIGHT; y += 38) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(WIDTH, y);
        ctx.stroke();
    }

    // Left margin
    ctx.strokeStyle = 'rgba(205, 110, 110, 0.35)';
    ctx.beginPath();
    ctx.moveTo(65, 0);
    ctx.lineTo(65, HEIGHT);
    ctx.stroke();

    // Main paper frame
    ctx.fillStyle = '#fffaf0';
    ctx.fillRect(95, 55, 1340, 900);

    ctx.strokeStyle = '#c9b99b';
    ctx.lineWidth = 3;
    ctx.strokeRect(95, 55, 1340, 900);

    // Decorative tape
    ctx.save();
    ctx.translate(270, 75);
    ctx.rotate(-0.08);
    ctx.fillStyle = 'rgba(232, 170, 174, 0.75)';
    ctx.fillRect(-90, -15, 180, 38);
    ctx.restore();

    ctx.save();
    ctx.translate(1260, 920);
    ctx.rotate(0.08);
    ctx.fillStyle = 'rgba(225, 190, 130, 0.75)';
    ctx.fillRect(-90, -15, 180, 38);
    ctx.restore();

    // Header decoration
    text(ctx, 'SAKURA HIGH SCHOOL', 145, 125, 23, '#947b65');
    text(ctx, 'LIGHT MUSIC CLUB', 145, 205, 66, '#79504c');

    text(ctx, 'CLUB ACTIVITY RECORD', 150, 245, 21, '#b78a77');

    // Small decorative stars
    text(ctx, '✦', 1170, 130, 45, '#dba96c');
    text(ctx, '♪', 1250, 205, 65, '#d58b9c');
    text(ctx, '♫', 1330, 145, 45, '#9d9a72');

    // Decorative divider
    ctx.strokeStyle = '#d8b9a2';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(140, 275);
    ctx.lineTo(1390, 275);
    ctx.stroke();

    const users = [];

    for (const id of streak.users) {
        try {
            const user = await client.users.fetch(id);
            users.push(user);
        } catch {
            users.push({
                id,
                username: 'Unknown User',
                displayAvatarURL: () => null
            });
        }
    }

    const checked = streak.checkins?.[
        new Intl.DateTimeFormat('en-CA', {
            timeZone: 'Asia/Jakarta'
        }).format(new Date())
    ] || [];

    const total = users.length;
    const completed = users.filter(u =>
        checked.includes(u.id)
    ).length;

    // Club activity statistics
    const stats = [
        ['CURRENT', streak.count || 0],
        ['BEST', streak.best || 0],
        ['TODAY', `${completed}/${total}`]
    ];

    stats.forEach((item, index) => {
        const x = 970 + index * 145;

        // Paper card
        ctx.fillStyle = '#fffdf5';
        ctx.fillRect(x, 310, 130, 105);

        ctx.strokeStyle = '#d9c5a8';
        ctx.lineWidth = 2;
        ctx.strokeRect(x, 310, 130, 105);

        // Small pink tape
        ctx.fillStyle = '#e8b5b2';
        ctx.fillRect(x + 35, 300, 60, 13);

        text(ctx, item[0], x + 12, 345, 16, '#987967');
        text(ctx, item[1], x + 12, 390, 32, '#a66c70');
    });

    // =================================
    // LIGHT MUSIC CLUB - STREAK NOTE
    // =================================

    // Main scrapbook paper
    roundedRect(ctx, 140, 310, 760, 550, 12, '#eee0c5');

    ctx.fillStyle = '#fffaf0';
    ctx.fillRect(150, 320, 740, 530);

    ctx.strokeStyle = '#cdb99a';
    ctx.lineWidth = 2;
    ctx.strokeRect(150, 320, 740, 530);

    // Pink paper tape
    ctx.save();
    ctx.translate(520, 330);
    ctx.rotate(-0.04);
    ctx.fillStyle = '#e8b5b2';
    ctx.fillRect(-100, -12, 200, 28);
    ctx.restore();

    // Card heading
    text(
        ctx,
        isGroup ? 'OUR MUSIC CLUB' : 'TWO OF US',
        205, 405, 36, '#986b66'
    );

    text(ctx, 'Daily Activity Notebook', 205, 445, 22, '#aa927b');

    // Decorative music note
    text(ctx, '♫', 760, 430, 75, '#d99b9b');

    // Big streak number
    text(ctx, 'CURRENT STREAK', 220, 525, 25, '#a18a70');

    text(ctx, String(streak.count || 0), 220, 690, 135, '#9e6268');

    text(ctx, 'DAYS TOGETHER', 430, 665, 28, '#a77b70');

    // Divider
    ctx.strokeStyle = '#d9b9a6';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(205, 725);
    ctx.lineTo(830, 725);
    ctx.stroke();

    // Bottom information
    text(ctx, 'CLUB MEMBERS', 210, 785, 23, '#987967');
    text(ctx, `${total} / ${isGroup ? 10 : 2}`, 410, 785, 25, '#a66c70');

    text(ctx, 'TODAY CHECK-IN', 210, 825, 23, '#987967');
    text(ctx, `${completed} / ${total}`, 410, 825, 25, '#a66c70');
    // Member panel

// =================================
// LIGHT MUSIC CLUB - MEMBER ALBUM
// =================================

roundedRect(ctx, 970, 440, 515, 420, 14, '#e8d8bd');

ctx.fillStyle = '#fffaf0';
ctx.fillRect(980, 450, 495, 400);

ctx.strokeStyle = '#cdb99a';
ctx.lineWidth = 2;
ctx.strokeRect(980, 450, 495, 400);

// Panel heading
text(ctx, 'CLUB MEMBERS', 1010, 495, 30, '#986b66');
text(ctx, '♪ Daily attendance ♪', 1010, 525, 18, '#aa927b');

const maxRows = Math.min(users.length, 10);

for (let i = 0; i < maxRows; i++) {
    const user = users[i];
    const col = i % 2;
    const row = Math.floor(i / 2);

    const x = 1005 + col * 230;
    const y = 555 + row * 56;

    const status = checked.includes(user.id);

    // Polaroid-style member card
    ctx.fillStyle = '#f4e9d7';
    ctx.fillRect(x, y, 215, 48);

    ctx.strokeStyle = '#d7c2a5';
    ctx.lineWidth = 1;
    ctx.strokeRect(x, y, 215, 48);

    // Avatar
    try {
        const avatarURL = user.displayAvatarURL({
            extension: 'png',
            size: 128
        });

        const avatar = await loadImage(avatarURL);

        ctx.save();
        ctx.beginPath();
        ctx.arc(x + 25, y + 24, 17, 0, Math.PI * 2);
        ctx.clip();
        ctx.drawImage(avatar, x + 8, y + 7, 34, 34);
        ctx.restore();
    } catch {
        ctx.fillStyle = '#e8b5b2';
        ctx.beginPath();
        ctx.arc(x + 25, y + 24, 17, 0, Math.PI * 2);
        ctx.fill();

        text(
            ctx,
            user.username.charAt(0).toUpperCase(),
            x + 19, y + 30, 17, '#ffffff'
        );
    }

    // Username
    const name = user.username.length > 12
        ? user.username.slice(0, 10) + '...'
        : user.username;

    text(ctx, name, x + 50, y + 21, 16, '#806b5b');

    // Check-in status
    text(
        ctx,
        status ? '✓ DONE' : 'WAITING',
        x + 50,
        y + 39,
        12,
        status ? '#71966d' : '#c47b7b'
    );
}

// Footer
text(ctx, 'LET’S KEEP PLAYING MUSIC!', 450, 940, 38, '#986b66');
text(ctx, 'SAKURA HIGH SCHOOL • LIGHT MUSIC CLUB', 930, 980, 18, '#aa927b');
    return canvas.toBuffer('image/png');
}

module.exports = { renderStreakProfile };

