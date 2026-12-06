const fs = require('fs');
const path = require('path');
const {
    Client,
    GatewayIntentBits,
    EmbedBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    StringSelectMenuBuilder
} = require('discord.js');

// تحقق إلزامي من وجود متغير البيئة TOKEN داخل الخادم
if (!process.env.TOKEN || !process.env.TOKEN.trim()) {
    console.error('Error: Environment variable TOKEN is required and must be set.');
    process.exit(1);
}

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.GuildMembers
    ]
});

// ================= الإعدادات الأساسية =================
const CONFIG = {
    TOKEN: process.env.TOKEN.trim(),
    PREFIX: '-',
    RECIPIENT_ID: '391638472022163456', // حساب استلام الكريديت
    LOG_CHANNEL_ID: '1543076071195410462', // روم لوق التحويلات (مراقبة بروبوت)
    PURCHASE_LOG_CHANNEL_ID: '1553848524205072474', // روم لوق المشتريات المكتملة
    ADMIN_ROLE_ID: '1545520633939624006', // رتبة الإدارة المسموح لها بأمر -تم
    PROBOT_ID: '282859044593598464', // آيدي بروبوت الرسمي
    THEME: {
        PRIMARY: '#111214',
        SECONDARY: '#1E1F22',
        SUCCESS: '#18191C'
    }
};

// ================= قائمة الرتب والتصاريح =================
const ITEMS = {
    ranks: [
        { label: 'زعيم النظيم', value: 'rank_zaeem', roleId: '1550963030542651433', priceText: '300m', amount: 300000000 },
        { label: 'ملك النظيم', value: 'rank_malik', roleId: '1543165725693186048', priceText: '125m', amount: 125000000 },
        { label: 'بكج النظيم', value: 'rank_pkg', roleId: '1543168307228577844', priceText: '85m', amount: 85000000 },
        { label: 'بلاك كينج', value: 'rank_black', roleId: '1543166127264235580', priceText: '50m', amount: 50000000 },
        { label: 'بلاتنيوم', value: 'rank_plat', roleId: '1545689308692881408', priceText: '25m', amount: 25000000 }
    ],
    permits: [
        { label: 'تصريح تجاليد', value: 'perm_wraps', roleId: '1545694795396161556', priceText: '15m', amount: 15000000 },
        { label: 'تصريح تعديل اكثر', value: 'perm_mod', roleId: '1543174913916149790', priceText: '15m', amount: 15000000 },
        { label: 'تصريح فك لوح', value: 'perm_plates', roleId: '1543174784064553102', priceText: '15m', amount: 15000000 },
        { label: 'تصريح نيكل', value: 'perm_nickel', roleId: '1543170454741581874', priceText: '15m', amount: 15000000 },
        { label: 'تصريح سبورت', value: 'perm_sport', roleId: '1543173651908526111', priceText: '20m', amount: 20000000 },
        { label: 'تصريح رفاهيه', value: 'perm_luxury', roleId: '1543174052137537607', priceText: '20m', amount: 20000000 },
        { label: 'تصريح مركبات ممنوعه', value: 'perm_banned', roleId: '1545694957027852359', priceText: '55m', amount: 55000000 }
    ]
};

// ================= حفظ واسترجاع الطلبات المعلقة =================
const STORAGE_FILE = path.join(__dirname, 'purchases.json');

function loadPurchases() {
    try {
        if (!fs.existsSync(STORAGE_FILE)) {
            fs.writeFileSync(STORAGE_FILE, JSON.stringify({}, null, 2));
            return new Map();
        }
        const raw = fs.readFileSync(STORAGE_FILE, 'utf8');
        const data = JSON.parse(raw || '{}');
        return new Map(Object.entries(data));
    } catch (err) {
        console.error('Error loading purchases.json:', err);
        return new Map();
    }
}

function savePurchases(map) {
    try {
        const obj = Object.fromEntries(map.entries());
        fs.writeFileSync(STORAGE_FILE, JSON.stringify(obj, null, 2));
    } catch (err) {
        console.error('Error saving purchases.json:', err);
    }
}

const pendingPurchases = loadPurchases();

// ================= بناء الواجهات الفخمة =================
function buildMainStoreEmbed(guild) {
    return new EmbedBuilder()
        .setColor(CONFIG.THEME.PRIMARY)
        .setAuthor({
            name: guild?.name ? `${guild.name} — المتجر الرسمي` : 'المتجر الرسمي',
            iconURL: guild?.iconURL({ dynamic: true }) || undefined
        })
        .setTitle('نظام الشراء والتحويل الآلي')
        .setDescription(
            'اختر القسم المطلوب للبدء بعملية الشراء:\n' +
            '────────────────────────────\n' +
            '• **الرتب الشرائية:** رتب حصرية ومميزات خاصة.\n' +
            '• **التصاريح:** تصاريح مخصصة ومعدات إضافية.\n' +
            '────────────────────────────\n' +
            'سيتم تزويدك بأمر التحويل الجاهز مع الضريبة وتفعيل المنتج تلقائياً فور وصول المبلغ.'
        )
        .setFooter({ text: 'نظام التحقق الآلي • التسليم الفوري' })
        .setTimestamp();
}

function buildCategoryButtons(userId) {
    return new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId(`cat_ranks_${userId}`)
            .setLabel('الرتب الشرائية')
            .setStyle(ButtonStyle.Secondary),
        new ButtonBuilder()
            .setCustomId(`cat_permits_${userId}`)
            .setLabel('التصاريح')
            .setStyle(ButtonStyle.Secondary),
        new ButtonBuilder()
            .setCustomId(`cancel_flow_${userId}`)
            .setLabel('إلغاء')
            .setStyle(ButtonStyle.Danger)
    );
}

// ================= إرسال سجل الشراء في روم اللوق =================
async function sendPurchaseLog(guild, buyerId, item, ticketChannel, methodText) {
    const logChannel = await guild.channels.fetch(CONFIG.PURCHASE_LOG_CHANNEL_ID).catch(() => null);
    if (!logChannel) return;

    const logEmbed = new EmbedBuilder()
        .setColor(CONFIG.THEME.PRIMARY)
        .setAuthor({
            name: guild.name,
            iconURL: guild.iconURL({ dynamic: true }) || undefined
        })
        .setTitle('سجل عملية شراء مكتملة')
        .setDescription('تم تأكيد الدفع وتسليم المنتج بنجاح.')
        .addFields(
            { name: 'المشتري', value: `<@${buyerId}>\n\`${buyerId}\``, inline: true },
            { name: 'المنتج / الرتبة', value: `${item.label}\n<@&${item.roleId}>`, inline: true },
            { name: 'السعر', value: `\`${item.priceText}\``, inline: true },
            { name: 'حالة التسليم', value: `تم التسليم (${methodText})`, inline: true },
            { name: 'التكت', value: `<#${ticketChannel.id}>\n\`${ticketChannel.name}\` (\`${ticketChannel.id}\`)`, inline: true }
        )
        .setFooter({ text: 'سجل المشتريات المعتمد' })
        .setTimestamp();

    await logChannel.send({ embeds: [logEmbed] }).catch(console.error);
}

client.once('ready', () => {
    console.log(`Logged in as ${client.user.tag}`);
});

// ================= أوامر الشات (-شراء / -تحويل / -تم / -طلب / -الغاء) =================
client.on('messageCreate', async (message) => {
    if (!message.guild) return;
    if (message.author.bot && message.author.id !== CONFIG.PROBOT_ID) return;

    // 1. مراقبة روم التحويلات للتأكد من الدفع التلقائي
    if (message.channel.id === CONFIG.LOG_CHANNEL_ID && message.author.id === CONFIG.PROBOT_ID) {
        const content = message.content;
        if (content.includes('has transferred') && content.includes(CONFIG.RECIPIENT_ID)) {
            const amountMatch = content.match(/`\$(\d+)`/);
            if (!amountMatch) return;

            const transferredAmount = parseInt(amountMatch[1], 10);

            for (const [channelId, purchase] of pendingPurchases.entries()) {
                if (purchase.item.amount === transferredAmount) {
                    const ticketChannel = await client.channels.fetch(channelId).catch(() => null);
                    if (!ticketChannel) continue;

                    const member = await message.guild.members.fetch(purchase.buyerId).catch(() => null);
                    if (member) {
                        await member.roles.add(purchase.item.roleId).catch(console.error);
                    }

                    pendingPurchases.delete(channelId);
                    savePurchases(pendingPurchases);

                    const successEmbed = new EmbedBuilder()
                        .setColor(CONFIG.THEME.SUCCESS)
                        .setTitle('تم إتمام الشراء وتسليم المنتج')
                        .setDescription(
                            'تم التحقق من التحويل بنجاح وتفعيل الرتبة مباشرة.\n' +
                            '────────────────────────────'
                        )
                        .addFields(
                            { name: 'المشتري', value: `<@${purchase.buyerId}>`, inline: true },
                            { name: 'المنتج', value: `${purchase.item.label} (<@&${purchase.item.roleId}>)`, inline: true },
                            { name: 'المبلغ المستلم', value: `\`$${transferredAmount.toLocaleString()}\``, inline: true }
                        )
                        .setFooter({ text: 'التسليم الآلي مكتمل' })
                        .setTimestamp();

                    await ticketChannel.send({ content: '-تم', embeds: [successEmbed] });
                    await sendPurchaseLog(message.guild, purchase.buyerId, purchase.item, ticketChannel, 'تلقائي');
                    break;
                }
            }
        }
        return;
    }

    if (!message.content.startsWith(CONFIG.PREFIX)) return;
    const args = message.content.slice(CONFIG.PREFIX.length).trim().split(/ +/);
    const command = args.shift().toLowerCase();

    // 2. أمر -شراء أو -تحويل
    if (command === 'شراء' || command === 'تحويل') {
        await message.reply({
            embeds: [buildMainStoreEmbed(message.guild)],
            components: [buildCategoryButtons(message.author.id)]
        });
    }

    // 3. أمر -طلب لعرض الطلب المعلق الحالي في التكت
    if (command === 'طلب') {
        const purchase = pendingPurchases.get(message.channel.id);
        if (!purchase) {
            return message.reply({ content: 'لا يوجد طلب شراء معلق في هذا التكت حالياً.' });
        }

        const statusEmbed = new EmbedBuilder()
            .setColor(CONFIG.THEME.SECONDARY)
            .setTitle('حالة الطلب المعلق الحالي')
            .addFields(
                { name: 'المشتري', value: `<@${purchase.buyerId}>`, inline: true },
                { name: 'المنتج', value: purchase.item.label, inline: true },
                { name: 'السعر', value: `\`${purchase.item.priceText}\``, inline: true },
                { name: 'روم التحويل', value: `<#${CONFIG.LOG_CHANNEL_ID}>`, inline: true }
            )
            .setFooter({ text: 'بانتظار التحويل أو تأكيد الإدارة' });

        await message.reply({ embeds: [statusEmbed] });
    }

    // 4. أمر -الغاء لإلغاء الطلب المعلق في التكت
    if (command === 'الغاء' || command === 'إلغاء') {
        const purchase = pendingPurchases.get(message.channel.id);
        if (!purchase) {
            return message.reply({ content: 'لا يوجد طلب شراء معلق لإلغائه في هذا التكت.' });
        }

        const isAdmin = message.member.roles.cache.has(CONFIG.ADMIN_ROLE_ID);
        if (message.author.id !== purchase.buyerId && !isAdmin) {
            return message.reply({ content: 'يمكن لصاحب الطلب أو الإدارة فقط إلغاء هذا الطلب.' });
        }

        pendingPurchases.delete(message.channel.id);
        savePurchases(pendingPurchases);

        await message.reply({ content: `تم إلغاء طلب شراء **${purchase.item.label}** بنجاح.` });
    }

    // 5. أمر -تم (يدوي للإدارة في حال الحاجة)
    if (command === 'تم') {
        if (!message.member.roles.cache.has(CONFIG.ADMIN_ROLE_ID)) {
            return message.reply({ content: 'هذا الأمر مخصص لطاقم الإدارة فقط.' });
        }

        const purchase = pendingPurchases.get(message.channel.id);
        if (!purchase) {
            return message.reply({ content: 'لا توجد عملية شراء معلقة في هذه القناة حالياً.' });
        }

        const member = await message.guild.members.fetch(purchase.buyerId).catch(() => null);
        if (!member) {
            return message.reply({ content: 'تعذر العثور على العضو في السيرفر.' });
        }

        await member.roles.add(purchase.item.roleId)
            .then(async () => {
                pendingPurchases.delete(message.channel.id);
                savePurchases(pendingPurchases);

                const manualEmbed = new EmbedBuilder()
                    .setColor(CONFIG.THEME.SUCCESS)
                    .setTitle('تم تأكيد التسليم يدوياً')
                    .addFields(
                        { name: 'المشتري', value: `<@${purchase.buyerId}>`, inline: true },
                        { name: 'المنتج', value: `${purchase.item.label} (<@&${purchase.item.roleId}>)`, inline: true },
                        { name: 'بواسطة الإداري', value: `<@${message.author.id}>`, inline: true }
                    )
                    .setTimestamp();

                await message.channel.send({ embeds: [manualEmbed] });
                await sendPurchaseLog(message.guild, purchase.buyerId, purchase.item, message.channel, `يدوي بواسطة <@${message.author.id}>`);
            })
            .catch(() => {
                message.reply('تعذر إعطاء الرتبة، تأكد من أن رتبة البوت أعلى من الرتبة المطلوبة.');
            });
    }
});

// ================= التفاعل مع الأزرار والقوائم =================
client.on('interactionCreate', async (interaction) => {
    if (!interaction.guild) return;

    // 1. الأزرار (اختيار القسم أو الإلغاء أو الرجوع)
    if (interaction.isButton()) {
        const parts = interaction.customId.split('_');
        const action = parts[0];
        const authorId = parts[parts.length - 1];

        if (interaction.user.id !== authorId) {
            return interaction.reply({ content: 'هذه القائمة خاصة بصاحب الأمر فقط.', ephemeral: true });
        }

        if (action === 'cancel' && parts[1] === 'flow') {
            return interaction.update({
                content: 'تم إغلاق قائمة الشراء.',
                embeds: [],
                components: []
            });
        }

        if (action === 'back' && parts[1] === 'main') {
            return interaction.update({
                content: null,
                embeds: [buildMainStoreEmbed(interaction.guild)],
                components: [buildCategoryButtons(authorId)]
            });
        }

        if (action === 'cat') {
            const category = parts[1];
            const selectedList = category === 'ranks' ? ITEMS.ranks : ITEMS.permits;
            const sectionTitle = category === 'ranks' ? 'قائمة الرتب الشرائية' : 'قائمة التصاريح';
            const placeholderText = category === 'ranks' ? 'اختر الرتبة الشرائية المطلوبة...' : 'اختر التصريح المطلوب...';

            const listEmbed = new EmbedBuilder()
                .setColor(CONFIG.THEME.SECONDARY)
                .setTitle(sectionTitle)
                .setDescription(
                    selectedList
                        .map((item, idx) => `**${idx + 1}. ${item.label}** — السعر: \`${item.priceText}\``)
                        .join('\n')
                )
                .setFooter({ text: 'اختر العنصر من القائمة المنسدلة بالأسفل' });

            const selectMenu = new StringSelectMenuBuilder()
                .setCustomId(`select_${category}_${authorId}`)
                .setPlaceholder(placeholderText)
                .addOptions(
                    selectedList.map(item => ({
                        label: item.label,
                        description: `السعر: ${item.priceText}`,
                        value: item.value
                    }))
                );

            const menuRow = new ActionRowBuilder().addComponents(selectMenu);
            const navRow = new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setCustomId(`back_main_${authorId}`)
                    .setLabel('رجوع')
                    .setStyle(ButtonStyle.Secondary)
            );

            await interaction.update({
                content: null,
                embeds: [listEmbed],
                components: [menuRow, navRow]
            });
        }
    }

    // 2. اختيار الرتبة أو التصريح من القائمة
    if (interaction.isStringSelectMenu()) {
        const parts = interaction.customId.split('_');
        const prefix = parts[0];
        const authorId = parts[parts.length - 1];

        if (prefix !== 'select') return;

        if (interaction.user.id !== authorId) {
            return interaction.reply({ content: 'هذه القائمة خاصة بصاحب الأمر فقط.', ephemeral: true });
        }

        const selectedValue = interaction.values[0];
        const allItems = [...ITEMS.ranks, ...ITEMS.permits];
        const item = allItems.find(i => i.value === selectedValue);

        if (!item) return;

        pendingPurchases.set(interaction.channel.id, {
            buyerId: interaction.user.id,
            item: item
        });
        savePurchases(pendingPurchases);

        const infoEmbed = new EmbedBuilder()
            .setColor(CONFIG.THEME.PRIMARY)
            .setTitle(`فاتورة شراء — ${item.label}`)
            .setDescription(
                'تم تسجيل طلبك بنجاح، اتبع الخطوات التالية لإتمام الشراء:\n' +
                '────────────────────────────'
            )
            .addFields(
                { name: 'المنتج المختار', value: `${item.label} (<@&${item.roleId}>)`, inline: true },
                { name: 'السعر المطلوب', value: `\`${item.priceText}\``, inline: true },
                { name: 'روم التحويل', value: `<#${CONFIG.LOG_CHANNEL_ID}>`, inline: true },
                {
                    name: 'خطوات التنفيذ',
                    value: '1. انسخ أمر التحويل المرسل في الرسالة التالية.\n2. ألصقه في روم التحويل المحدد.\n3. سيتم تسليم الرتبة تلقائياً فور وصول التحويل.'
                }
            )
            .setFooter({ text: 'سيتم التسليم تلقائياً بعد مطابقة التحويل' })
            .setTimestamp();

        await interaction.update({
            content: null,
            embeds: [infoEmbed],
            components: []
        });

        await interaction.channel.send(`C ${CONFIG.RECIPIENT_ID} ${item.priceText} with tax`);
    }
});

client.login(CONFIG.TOKEN);
