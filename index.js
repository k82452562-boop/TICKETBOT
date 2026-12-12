const fs = require('fs');
const path = require('path');
const {
    Client,
    GatewayIntentBits,
    ChannelType,
    EmbedBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    StringSelectMenuBuilder
} = require('discord.js');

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

const CONFIG = {
    TOKEN: process.env.TOKEN.trim(),
    PREFIX: '-',
    RECIPIENT_ID: '391638472022163456',
    LOG_CHANNEL_ID: '1543076071195410462',
    PURCHASE_LOG_CHANNEL_ID: '1553848524205072474',
    TICKET_CATEGORY_ID: '1558418350990696448',
    PROBOT_ID: '282859044593598464',
    INACTIVITY_MS: 30 * 60 * 1000,
    WARNING_MS: 25 * 60 * 1000,
    THEME: {
        PRIMARY: '#111214',
        SECONDARY: '#1E1F22',
        SUCCESS: '#18191C'
    }
};

function getAmountWithTax(netAmount) {
    return Math.ceil(netAmount / 0.95);
}

function formatTransferCommand(netAmount) {
    const taxedAmount = getAmountWithTax(netAmount);
    return `!cr ${CONFIG.RECIPIENT_ID} ${taxedAmount}`;
}

const BUNDLE_PERMIT_IDS = {
    wraps: '1545694795396161556',
    nickel: '1543170454741581874',
    mod: '1543174913916149790',
    plates: '1543174784064553102'
};

const SELECTABLE_RANK_PERMITS = [
    { key: 'mod', label: 'تصريح تعديل اكثر', shortLabel: 'تعديل اكثر', value: 'perm_mod', roleId: BUNDLE_PERMIT_IDS.mod },
    { key: 'nickel', label: 'تصريح نيكل', shortLabel: 'نيكل', value: 'perm_nickel', roleId: BUNDLE_PERMIT_IDS.nickel },
    { key: 'wraps', label: 'تصريح تجاليد', shortLabel: 'تجاليد', value: 'perm_wraps', roleId: BUNDLE_PERMIT_IDS.wraps },
    { key: 'plates', label: 'تصريح فك لوح', shortLabel: 'فك لوح', value: 'perm_plates', roleId: BUNDLE_PERMIT_IDS.plates }
];

const ALL_FOUR_PERMIT_ROLE_IDS = Object.values(BUNDLE_PERMIT_IDS);

const ITEMS = {
    ranks: [
        {
            label: 'زعيم النظيم',
            value: 'rank_zaeem',
            roleId: '1550963030542651433',
            priceText: '300m',
            amount: 300000000,
            autoPermits: ALL_FOUR_PERMIT_ROLE_IDS,
            chooseCount: 0,
            perkSummary: 'تجاليد + نيكل + تعديل اكثر + فك لوح (تلقائي)'
        },
        {
            label: 'ملك النظيم',
            value: 'rank_malik',
            roleId: '1543165725693186048',
            priceText: '125m',
            amount: 125000000,
            autoPermits: ALL_FOUR_PERMIT_ROLE_IDS,
            chooseCount: 0,
            perkSummary: 'تجاليد + نيكل + تعديل اكثر + فك لوح (تلقائي)'
        },
        {
            label: 'بكج النظيم',
            value: 'rank_pkg',
            roleId: '1543168307228577844',
            priceText: '85m',
            amount: 85000000,
            autoPermits: ALL_FOUR_PERMIT_ROLE_IDS,
            chooseCount: 0,
            perkSummary: 'تجاليد + نيكل + تعديل اكثر + فك لوح (تلقائي)'
        },
        {
            label: 'بلاك كينج',
            value: 'rank_black',
            roleId: '1543166127264235580',
            priceText: '50m',
            amount: 50000000,
            autoPermits: [],
            chooseCount: 3,
            perkSummary: 'تختار 3 تصاريح من (تجاليد، نيكل، تعديل اكثر، فك لوح)'
        },
        {
            label: 'بلاتنيوم',
            value: 'rank_plat',
            roleId: '1545689308692881408',
            priceText: '25m',
            amount: 25000000,
            autoPermits: [],
            chooseCount: 2,
            perkSummary: 'تختار تصريحين (2) من (تجاليد، نيكل، تعديل اكثر، فك لوح)'
        }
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
        fs.writeFile(STORAGE_FILE, JSON.stringify(obj, null, 2), (err) => {
            if (err) console.error('Error saving purchases.json:', err);
        });
    } catch (err) {
        console.error('Error serializing purchases.json:', err);
    }
}

const pendingPurchases = loadPurchases();
const pendingConfirmations = new Map();
const ticketOwners = new Map();
const ticketTimers = new Map();
const pendingWelcomeChannels = new Map();
const draftPermitSelections = new Map();
const processedTransferMessages = new Set();

function parseNum(str) {
    if (!str) return null;
    const cleaned = String(str).replace(/,/g, '').trim();
    const num = parseInt(cleaned, 10);
    return Number.isNaN(num) ? null : num;
}

function extractProBotTransferData(message) {
    const parts = [];
    if (message.content) parts.push(message.content);

    for (const emb of message.embeds || []) {
        if (emb.title) parts.push(emb.title);
        if (emb.description) parts.push(emb.description);
        for (const f of emb.fields || []) {
            if (f.name) parts.push(f.name);
            if (f.value) parts.push(f.value);
        }
    }

    const fullText = parts.join('\n');

    // مطابقة صيغة الإيمبد الجديدة: Sent 1,000,000 Credits to ... They received 950,000 after the 5% tax.
    const sentMatch = fullText.match(/Sent\s+([\d,]+)\s+Credits/i);
    const receivedMatch = fullText.match(/received\s+([\d,]+)\s+after/i);
    const legacyMatch = fullText.match(/has transferred\s+`?\$?([\d,]+)`?/i);

    const sentAmount = sentMatch ? parseNum(sentMatch[1]) : (legacyMatch ? parseNum(legacyMatch[1]) : null);
    const receivedAmount = receivedMatch ? parseNum(receivedMatch[1]) : null;

    // التأكد أن التحويل موجه للحساب المستلم أو يخص تحويل كريديت
    const targetsRecipient =
        fullText.includes(CONFIG.RECIPIENT_ID) ||
        /Sent\s+[\d,]+\s+Credits\s+to/i.test(fullText);

    if (!targetsRecipient) return null;
    if (!sentAmount && !receivedAmount) return null;

    return { sentAmount, receivedAmount, fullText };
}

function getDraftKey(channelId, userId, rankValue) {
    return `${channelId}_${userId}_${rankValue}`;
}

function getConfirmKey(channelId, userId) {
    return `${channelId}_${userId}`;
}

function clearTicketTimer(channelId) {
    const timers = ticketTimers.get(channelId);
    if (timers) {
        if (timers.warningTimer) clearTimeout(timers.warningTimer);
        if (timers.closeTimer) clearTimeout(timers.closeTimer);
        ticketTimers.delete(channelId);
    }
}

function startInactivityTimer(channelId, ownerId) {
    clearTicketTimer(channelId);

    const warningTimer = setTimeout(async () => {
        const channel = await client.channels.fetch(channelId).catch(() => null);
        if (channel && channel.isTextBased()) {
            const targetId = pendingPurchases.get(channelId)?.buyerId || ownerId || ticketOwners.get(channelId);
            await channel.send({
                content: targetId ? `<@${targetId}>` : null,
                embeds: [
                    new EmbedBuilder()
                        .setColor(CONFIG.THEME.SECONDARY)
                        .setTitle('تنبيه قرب إغلاق التذكرة')
                        .setDescription('متبقي **5 دقائق** على إغلاق التكت تلقائياً لعدم إتمام التحويل. يرجى إتمام التحويل في روم اللوق قبل انتهاء المهلة.')
                ]
            }).catch(() => {});
        }
    }, CONFIG.WARNING_MS);

    const closeTimer = setTimeout(async () => {
        ticketTimers.delete(channelId);

        const purchase = pendingPurchases.get(channelId);
        const targetUserId = purchase?.buyerId || ownerId || ticketOwners.get(channelId) || null;

        pendingPurchases.delete(channelId);
        ticketOwners.delete(channelId);
        savePurchases(pendingPurchases);

        if (targetUserId) {
            try {
                const user = await client.users.fetch(targetUserId).catch(() => null);
                if (user) {
                    await user.send('تم اغلاق التكت بسبب اهمال التذكرة').catch(() => {});
                }
            } catch (_) {}
        }

        const channel = await client.channels.fetch(channelId).catch(() => null);
        if (channel && channel.deletable) {
            await channel.delete('إغلاق التكت تلقائياً بعد مرور 30 دقيقة دون إتمام الشراء').catch(console.error);
        }
    }, CONFIG.INACTIVITY_MS);

    ticketTimers.set(channelId, { warningTimer, closeTimer });
}

function hasActivePurchaseInOtherChannel(userId, currentChannelId) {
    for (const [chId, p] of pendingPurchases.entries()) {
        if (p.buyerId === userId && chId !== currentChannelId) {
            return chId;
        }
    }
    return null;
}

function buildMainStoreEmbed(guild, mentionUserId = null) {
    const greetingHeader = mentionUserId
        ? `تفضل <@${mentionUserId}>، وش حاب تطلب اليوم؟`
        : 'أهلاً بك، اختر القسم المطلوب للبدء بعملية الشراء:';

    const ranksOverview = ITEMS.ranks
        .map((r) => `• **${r.label}** (\`${r.priceText}\` • مع الضريبة: \`${getAmountWithTax(r.amount).toLocaleString()}\`) — ${r.perkSummary}`)
        .join('\n');

    const permitsOverview = ITEMS.permits
        .map((p) => `• **${p.label}** — \`${p.priceText}\` (مع الضريبة: \`${getAmountWithTax(p.amount).toLocaleString()}\`)`)
        .join('\n');

    return new EmbedBuilder()
        .setColor(CONFIG.THEME.PRIMARY)
        .setAuthor({
            name: guild?.name ? `${guild.name} — المتجر الرسمي` : 'المتجر الرسمي',
            iconURL: guild?.iconURL({ dynamic: true }) || undefined
        })
        .setTitle('مرحباً بك في نظام الشراء والتحويل الآلي')
        .setDescription(
            `${greetingHeader}\n` +
            '────────────────────────────'
        )
        .addFields(
            {
                name: 'الرتب الشرائية والمميزات المرفقة',
                value: ranksOverview,
                inline: false
            },
            {
                name: 'التصاريح المستقلة',
                value: permitsOverview,
                inline: false
            },
            {
                name: 'طريقة الطلب والتسليم',
                value: 'اختر القسم من الأزرار بالأسفل، راجع ملخص الطلب ثم أكّد لإرسال أمر التحويل `!cr` مع ضريبة 5%. يتم التسليم وحذف التكت تلقائياً فور وصول التحويل (مهلة التذكرة 30 دقيقة).',
                inline: false
            }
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

function getPermitLabelsByIds(roleIds = []) {
    return roleIds.map((id) => {
        const found = SELECTABLE_RANK_PERMITS.find((p) => p.roleId === id);
        return found ? `${found.label} (<@&${id}>)` : `<@&${id}>`;
    });
}

function buildPermitPickerView(rankItem, selectedSet, authorId) {
    const selectedArr = Array.from(selectedSet);
    const chosenText = selectedArr.length > 0
        ? selectedArr.map((k) => SELECTABLE_RANK_PERMITS.find((p) => p.key === k)?.label).filter(Boolean).join('، ')
        : 'لم يتم تحديد أي تصريح بعد';

    const embed = new EmbedBuilder()
        .setColor(CONFIG.THEME.SECONDARY)
        .setTitle(`اختيار التصاريح — ${rankItem.label}`)
        .setDescription(
            `اضغط على الأزرار لاختيار **${rankItem.chooseCount}** تصاريح، ثم اضغط **متابعة للملخص**:\n` +
            '────────────────────────────\n' +
            `**المحدد حالياً (${selectedArr.length}/${rankItem.chooseCount}):** ${chosenText}`
        )
        .setFooter({ text: `المطلوب تحديد ${rankItem.chooseCount} تصاريح بالضبط` });

    const toggleRow = new ActionRowBuilder().addComponents(
        SELECTABLE_RANK_PERMITS.map((p) => {
            const isPicked = selectedSet.has(p.key);
            return new ButtonBuilder()
                .setCustomId(`ptoggle_${rankItem.value}_${p.key}_${authorId}`)
                .setLabel(`${isPicked ? '✓ ' : ''}${p.shortLabel}`)
                .setStyle(isPicked ? ButtonStyle.Success : ButtonStyle.Secondary);
        })
    );

    const actionRow = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId(`pconfirm_${rankItem.value}_${authorId}`)
            .setLabel('متابعة للملخص')
            .setStyle(ButtonStyle.Primary)
            .setDisabled(selectedArr.length !== rankItem.chooseCount),
        new ButtonBuilder()
            .setCustomId(`cat_ranks_${authorId}`)
            .setLabel('رجوع للرتب')
            .setStyle(ButtonStyle.Secondary)
    );

    return { embeds: [embed], components: [toggleRow, actionRow] };
}

function buildOrderSummaryView(item, selectedPermits, authorId) {
    const permitsText = selectedPermits.length > 0
        ? getPermitLabelsByIds(selectedPermits).join('\n')
        : 'لا يوجد';

    const taxedAmount = getAmountWithTax(item.amount);

    const embed = new EmbedBuilder()
        .setColor(CONFIG.THEME.SECONDARY)
        .setTitle('تأكيد تفاصيل الطلب قبل التحويل')
        .setDescription('تأكد من صحة التفاصيل التالية قبل إرسال أمر التحويل:')
        .addFields(
            { name: 'المنتج / الرتبة', value: `${item.label} (<@&${item.roleId}>)`, inline: true },
            { name: 'السعر الصافي', value: `\`${item.priceText}\` (\`${item.amount.toLocaleString()}\`)`, inline: true },
            { name: 'المبلغ مع الضريبة (5%)', value: `\`${taxedAmount}\``, inline: true },
            { name: 'روم التحويل', value: `<#${CONFIG.LOG_CHANNEL_ID}>`, inline: true },
            { name: 'التصاريح المرفقة', value: permitsText, inline: false }
        )
        .setFooter({ text: 'اضغط إرسال أمر التحويل لتأكيد الطلب' });

    const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId(`sendorder_${item.value}_${authorId}`)
            .setLabel('إرسال أمر التحويل')
            .setStyle(ButtonStyle.Success),
        new ButtonBuilder()
            .setCustomId(`back_main_${authorId}`)
            .setLabel('تغيير الاختيار')
            .setStyle(ButtonStyle.Secondary)
    );

    return { embeds: [embed], components: [row] };
}

function buildInvoiceEmbed(item, selectedPermits) {
    const permitsLine = selectedPermits.length > 0
        ? `\n**التصاريح المرفقة:** ${getPermitLabelsByIds(selectedPermits).join('، ')}`
        : '';

    const taxedAmount = getAmountWithTax(item.amount);

    return new EmbedBuilder()
        .setColor(CONFIG.THEME.PRIMARY)
        .setTitle(`فاتورة شراء — ${item.label}`)
        .setDescription(
            'تم تسجيل طلبك بنجاح، اتبع الخطوات التالية لإتمام الشراء:\n' +
            '────────────────────────────' +
            permitsLine
        )
        .addFields(
            { name: 'المنتج المختار', value: `${item.label} (<@&${item.roleId}>)`, inline: true },
            { name: 'السعر الصافي', value: `\`${item.priceText}\``, inline: true },
            { name: 'المبلغ مع الضريبة (5%)', value: `\`${taxedAmount}\``, inline: true },
            { name: 'روم التحويل', value: `<#${CONFIG.LOG_CHANNEL_ID}>`, inline: true },
            {
                name: 'خطوات التنفيذ',
                value: '1. انسخ أمر التحويل المرسل في الرسالة التالية.\n2. ألصقه في روم التحويل المحدد.\n3. سيتم تسليم الرتبة والتصاريح وحذف التكت تلقائياً فور وصول التحويل (المهلة 30 دقيقة).'
            }
        )
        .setFooter({ text: 'سيتم التسليم تلقائياً بعد مطابقة التحويل' })
        .setTimestamp();
}

async function sendPurchaseLog(guild, buyerId, item, grantedPermitIds, ticketChannel, modeLabel = 'تلقائي') {
    const logChannel = await guild.channels.fetch(CONFIG.PURCHASE_LOG_CHANNEL_ID).catch(() => null);
    if (!logChannel) return;

    const permitsDisplay = grantedPermitIds && grantedPermitIds.length > 0
        ? getPermitLabelsByIds(grantedPermitIds).join('\n')
        : 'لا يوجد';

    const logEmbed = new EmbedBuilder()
        .setColor(CONFIG.THEME.PRIMARY)
        .setAuthor({
            name: guild.name,
            iconURL: guild.iconURL({ dynamic: true }) || undefined
        })
        .setTitle('سجل عملية شراء مكتملة')
        .setDescription('تم تأكيد التحويل وتسليم المنتج بنجاح.')
        .addFields(
            { name: 'المشتري', value: `<@${buyerId}>\n\`${buyerId}\``, inline: true },
            { name: 'المنتج / الرتبة', value: `${item.label}\n<@&${item.roleId}>`, inline: true },
            { name: 'السعر', value: `\`${item.priceText}\` (\`${getAmountWithTax(item.amount)}\` بالضريبة)`, inline: true },
            { name: 'التصاريح المسلّمة', value: permitsDisplay, inline: false },
            { name: 'حالة التسليم', value: `تم التسليم (${modeLabel})`, inline: true },
            { name: 'التكت', value: `\`${ticketChannel.name}\` (\`${ticketChannel.id}\`)`, inline: true }
        )
        .setFooter({ text: 'سجل المشتريات المعتمد' })
        .setTimestamp();

    await logChannel.send({ embeds: [logEmbed] }).catch(console.error);
}

async function fulfillPurchase(guild, channelId, purchase, transferredAmountText, modeLabel = 'تلقائي') {
    clearTicketTimer(channelId);

    const ticketChannel = await guild.channels.fetch(channelId).catch(() => null);
    const member = await guild.members.fetch(purchase.buyerId).catch(() => null);
    const rolesToAdd = [
        purchase.item.roleId,
        ...(purchase.selectedPermits || [])
    ];

    const failedRoles = [];
    if (member) {
        for (const rId of rolesToAdd) {
            await member.roles.add(rId).catch((err) => {
                console.error(`Failed to add role ${rId}:`, err);
                failedRoles.push(rId);
            });
        }
    }

    const grantedPermits = purchase.selectedPermits || [];
    const permitsText = grantedPermits.length > 0
        ? `\n**التصاريح المسلّمة:** ${getPermitLabelsByIds(grantedPermits).join('، ')}`
        : '';

    const failedText = failedRoles.length > 0
        ? `\n**تنبيه:** تعذر إضافة بعض الرتب تلقائياً (${failedRoles.map((id) => `<@&${id}>`).join('، ')})، يرجى مراجعة ترتيب رتب البوت.`
        : '';

    const successEmbed = new EmbedBuilder()
        .setColor(CONFIG.THEME.SUCCESS)
        .setTitle('تم إتمام الشراء وتسليم المنتج')
        .setDescription(
            'تم التحقق من التحويل بنجاح وتفعيل الرتبة مباشرة، وسيتم حذف التكت فوراً.\n' +
            '────────────────────────────' +
            permitsText +
            failedText
        )
        .addFields(
            { name: 'المشتري', value: `<@${purchase.buyerId}>`, inline: true },
            { name: 'المنتج', value: `${purchase.item.label} (<@&${purchase.item.roleId}>)`, inline: true },
            { name: 'المبلغ المستلم', value: `\`${transferredAmountText}\``, inline: true }
        )
        .setFooter({ text: 'التسليم الآلي مكتمل' })
        .setTimestamp();

    if (ticketChannel) {
        await ticketChannel.send({ content: `<@${purchase.buyerId}>`, embeds: [successEmbed] }).catch(() => {});
        await sendPurchaseLog(guild, purchase.buyerId, purchase.item, grantedPermits, ticketChannel, modeLabel);
    }

    pendingPurchases.delete(channelId);
    ticketOwners.delete(channelId);
    savePurchases(pendingPurchases);

    if (ticketChannel && ticketChannel.deletable) {
        setTimeout(async () => {
            const ch = await guild.channels.fetch(channelId).catch(() => null);
            if (ch && ch.deletable) {
                await ch.delete('تم إتمام عملية الشراء وتسليم المنتج').catch(console.error);
            }
        }, 2000);
    }
}

async function handleProBotMessage(message) {
    if (!message.guild) return;
    if (message.channel.id !== CONFIG.LOG_CHANNEL_ID) return;
    if (message.author?.id !== CONFIG.PROBOT_ID) return;
    if (processedTransferMessages.has(message.id)) return;

    const transferData = extractProBotTransferData(message);
    if (!transferData) return;

    const { sentAmount, receivedAmount } = transferData;
    let matched = false;

    for (const [channelId, purchase] of pendingPurchases.entries()) {
        const netAmount = purchase.item.amount;
        const taxedAmount = getAmountWithTax(netAmount);

        const isMatch =
            (sentAmount !== null && (sentAmount === netAmount || sentAmount === taxedAmount)) ||
            (receivedAmount !== null && (receivedAmount === netAmount || receivedAmount === taxedAmount));

        if (isMatch) {
            matched = true;
            processedTransferMessages.add(message.id);
            const displayAmount = (receivedAmount || sentAmount).toLocaleString();
            await fulfillPurchase(
                message.guild,
                channelId,
                purchase,
                `${displayAmount} Credits`,
                'تلقائي'
            );
            break;
        }
    }

    if (!matched) {
        processedTransferMessages.add(message.id);
        const logCh = await message.guild.channels.fetch(CONFIG.PURCHASE_LOG_CHANNEL_ID).catch(() => null);
        if (logCh) {
            const reported = receivedAmount || sentAmount;
            await logCh.send({
                embeds: [
                    new EmbedBuilder()
                        .setColor(CONFIG.THEME.SECONDARY)
                        .setTitle('تنبيه تحويل غير مطابق لطلب نشط')
                        .setDescription(`وصل تحويل بقيمة \`${reported.toLocaleString()}\` Credits دون وجود طلب معلق مطابق حالياً.`)
                        .setTimestamp()
                ]
            }).catch(() => {});
        }
    }
}

async function sendTicketWelcome(channel, ownerId) {
    if (pendingWelcomeChannels.has(channel.id)) {
        clearTimeout(pendingWelcomeChannels.get(channel.id));
        pendingWelcomeChannels.delete(channel.id);
    }

    if (ownerId) {
        ticketOwners.set(channel.id, ownerId);
    }

    const targetUserId = ownerId || 'any';

    await channel.send({
        content: ownerId ? `<@${ownerId}>` : null,
        embeds: [buildMainStoreEmbed(channel.guild, ownerId)],
        components: [buildCategoryButtons(targetUserId)]
    }).catch(console.error);

    startInactivityTimer(channel.id, ownerId);
}

client.on('channelCreate', async (channel) => {
    if (!channel.guild) return;
    if (channel.type !== ChannelType.GuildText) return;
    if (channel.parentId !== CONFIG.TICKET_CATEGORY_ID) return;

    const fallbackTimeout = setTimeout(async () => {
        pendingWelcomeChannels.delete(channel.id);

        let ownerId = ticketOwners.get(channel.id) || null;
        if (!ownerId) {
            const membersOnly = channel.permissionOverwrites.cache.filter(
                (perm) => perm.type === 1 && perm.allow.has('ViewChannel') && perm.id !== client.user.id
            );
            const nonBotOverwrite = membersOnly.find((perm) => {
                const m = channel.guild.members.cache.get(perm.id);
                return m && !m.user.bot;
            });
            if (nonBotOverwrite) ownerId = nonBotOverwrite.id;
        }

        await sendTicketWelcome(channel, ownerId);
    }, 1200);

    pendingWelcomeChannels.set(channel.id, fallbackTimeout);
});

client.once('ready', () => {
    console.log(`Logged in as ${client.user.tag} (PID: ${process.pid})`);

    for (const [channelId, purchase] of pendingPurchases.entries()) {
        startInactivityTimer(channelId, purchase.buyerId);
    }
});

client.on('messageUpdate', async (_oldMessage, newMessage) => {
    const msg = newMessage.partial ? await newMessage.fetch().catch(() => null) : newMessage;
    if (msg) {
        await handleProBotMessage(msg);
    }
});

client.on('messageCreate', async (message) => {
    if (!message.guild) return;

    if (
        message.author.bot &&
        message.author.id !== client.user.id &&
        message.channel.parentId === CONFIG.TICKET_CATEGORY_ID &&
        pendingWelcomeChannels.has(message.channel.id)
    ) {
        const mentionMatch = message.content.match(/<@!?(\d+)>/);
        if (mentionMatch) {
            const mentionedId = mentionMatch[1];
            const mentionedMember = await message.guild.members.fetch(mentionedId).catch(() => null);
            if (mentionedMember && !mentionedMember.user.bot) {
                await sendTicketWelcome(message.channel, mentionedId);
                return;
            }
        }
    }

    if (message.channel.id === CONFIG.LOG_CHANNEL_ID && message.author.id === CONFIG.PROBOT_ID) {
        await handleProBotMessage(message);
        return;
    }

    if (message.author.bot) return;
    if (!message.content.startsWith(CONFIG.PREFIX)) return;
    const args = message.content.slice(CONFIG.PREFIX.length).trim().split(/ +/);
    const command = args.shift().toLowerCase();

    if (command === 'شراء' || command === 'تحويل') {
        const otherChannelId = hasActivePurchaseInOtherChannel(message.author.id, message.channel.id);
        if (otherChannelId) {
            return message.reply({
                content: `لديك طلب شراء معلق بالفعل في <#${otherChannelId}>. أكمله أو ألغِه أولاً.`
            });
        }

        ticketOwners.set(message.channel.id, message.author.id);
        startInactivityTimer(message.channel.id, message.author.id);

        await message.reply({
            embeds: [buildMainStoreEmbed(message.guild, message.author.id)],
            components: [buildCategoryButtons(message.author.id)]
        });
    }

    if (command === 'طلب') {
        const purchase = pendingPurchases.get(message.channel.id);
        if (!purchase) {
            return message.reply({ content: 'لا يوجد طلب شراء معلق في هذا التكت حالياً.' });
        }

        const permitsInfo = purchase.selectedPermits && purchase.selectedPermits.length > 0
            ? getPermitLabelsByIds(purchase.selectedPermits).join('، ')
            : 'لا يوجد';

        const statusEmbed = new EmbedBuilder()
            .setColor(CONFIG.THEME.SECONDARY)
            .setTitle('حالة الطلب المعلق الحالي')
            .addFields(
                { name: 'المشتري', value: `<@${purchase.buyerId}>`, inline: true },
                { name: 'المنتج', value: purchase.item.label, inline: true },
                { name: 'السعر مع الضريبة', value: `\`${getAmountWithTax(purchase.item.amount)}\``, inline: true },
                { name: 'التصاريح المحددة', value: permitsInfo, inline: false },
                { name: 'روم التحويل', value: `<#${CONFIG.LOG_CHANNEL_ID}>`, inline: true }
            )
            .setFooter({ text: 'بانتظار التحويل في روم اللوق (مهلة التكت 30 دقيقة)' });

        await message.reply({ embeds: [statusEmbed] });
    }

    if (command === 'الغاء' || command === 'إلغاء') {
        const purchase = pendingPurchases.get(message.channel.id);
        if (!purchase) {
            return message.reply({ content: 'لا يوجد طلب شراء معلق لإلغائه في هذا التكت.' });
        }

        if (message.author.id !== purchase.buyerId) {
            return message.reply({ content: 'هذا الطلب يخص صاحب الشراء فقط.' });
        }

        pendingPurchases.delete(message.channel.id);
        savePurchases(pendingPurchases);

        await message.reply({ content: `تم إلغاء طلب شراء **${purchase.item.label}** بنجاح.` });
    }

    if (command === 'فحص') {
        if (pendingPurchases.size === 0) {
            return message.reply({ content: 'لا توجد أي طلبات شراء معلقة حالياً.' });
        }

        const lines = [];
        for (const [chId, p] of pendingPurchases.entries()) {
            lines.push(`• <#${chId}> (\`${chId}\`) — <@${p.buyerId}> — **${p.item.label}** (\`${getAmountWithTax(p.item.amount)}\`)`);
        }

        await message.reply({
            embeds: [
                new EmbedBuilder()
                    .setColor(CONFIG.THEME.SECONDARY)
                    .setTitle(`الطلبات المعلقة الحالية (${pendingPurchases.size})`)
                    .setDescription(lines.join('\n'))
                    .setTimestamp()
            ]
        });
    }

    if (command === 'تسليم') {
        const targetChannelId = args[0] || message.channel.id;
        const purchase = pendingPurchases.get(targetChannelId);
        if (!purchase) {
            return message.reply({ content: `لا يوجد طلب معلق للتكت \`${targetChannelId}\`.` });
        }

        await fulfillPurchase(
            message.guild,
            targetChannelId,
            purchase,
            `${getAmountWithTax(purchase.item.amount)}`,
            `تأكيد عبر ${message.author.tag}`
        );
    }
});

client.on('interactionCreate', async (interaction) => {
    if (!interaction.guild) return;

    try {
        if (interaction.isButton()) {
            const parts = interaction.customId.split('_');
            const action = parts[0];
            const authorId = parts[parts.length - 1];

            if (authorId !== 'any' && interaction.user.id !== authorId) {
                return interaction.reply({ content: 'هذه القائمة خاصة بصاحب التكت فقط.', ephemeral: true });
            }

            if (action === 'cancel' && parts[1] === 'flow') {
                pendingConfirmations.delete(getConfirmKey(interaction.channel.id, interaction.user.id));
                await interaction.update({
                    content: 'تم إغلاق قائمة الشراء.',
                    embeds: [],
                    components: []
                });
                ticketOwners.set(interaction.channel.id, interaction.user.id);
                startInactivityTimer(interaction.channel.id, interaction.user.id);
                return;
            }

            if (action === 'back' && parts[1] === 'main') {
                pendingConfirmations.delete(getConfirmKey(interaction.channel.id, interaction.user.id));
                await interaction.update({
                    content: null,
                    embeds: [buildMainStoreEmbed(interaction.guild, interaction.user.id)],
                    components: [buildCategoryButtons(interaction.user.id)]
                });
                ticketOwners.set(interaction.channel.id, interaction.user.id);
                startInactivityTimer(interaction.channel.id, interaction.user.id);
                return;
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
                            .map((item, idx) => {
                                const taxed = getAmountWithTax(item.amount);
                                const extra = item.perkSummary ? `\n  └ *${item.perkSummary}*` : '';
                                return `**${idx + 1}. ${item.label}** — السعر: \`${item.priceText}\` (بالضريبة: \`${taxed}\`)${extra}`;
                            })
                            .join('\n')
                    )
                    .setFooter({ text: 'اختر العنصر من القائمة المنسدلة بالأسفل' });

                const selectMenu = new StringSelectMenuBuilder()
                    .setCustomId(`select_${category}_${interaction.user.id}`)
                    .setPlaceholder(placeholderText)
                    .addOptions(
                        selectedList.map(item => ({
                            label: item.label,
                            description: `السعر: ${item.priceText} | بالضريبة: ${getAmountWithTax(item.amount)}`,
                            value: item.value
                        }))
                    );

                const menuRow = new ActionRowBuilder().addComponents(selectMenu);
                const navRow = new ActionRowBuilder().addComponents(
                    new ButtonBuilder()
                        .setCustomId(`back_main_${interaction.user.id}`)
                        .setLabel('رجوع')
                        .setStyle(ButtonStyle.Secondary)
                );

                await interaction.update({
                    content: null,
                    embeds: [listEmbed],
                    components: [menuRow, navRow]
                });
                ticketOwners.set(interaction.channel.id, interaction.user.id);
                startInactivityTimer(interaction.channel.id, interaction.user.id);
                return;
            }

            if (action === 'ptoggle') {
                const rankValue = `${parts[1]}_${parts[2]}`;
                const permitKey = parts[3];
                const rankItem = ITEMS.ranks.find((r) => r.value === rankValue);
                if (!rankItem) return;

                const draftKey = getDraftKey(interaction.channel.id, interaction.user.id, rankValue);
                const currentSet = draftPermitSelections.get(draftKey) || new Set();

                if (currentSet.has(permitKey)) {
                    currentSet.delete(permitKey);
                } else {
                    if (currentSet.size >= rankItem.chooseCount) {
                        return interaction.reply({
                            content: `يمكنك اختيار ${rankItem.chooseCount} تصاريح فقط لهذه الرتبة. ألغِ تحديد تصريح أولاً.`,
                            ephemeral: true
                        });
                    }
                    currentSet.add(permitKey);
                }

                draftPermitSelections.set(draftKey, currentSet);

                await interaction.update(buildPermitPickerView(rankItem, currentSet, interaction.user.id));
                ticketOwners.set(interaction.channel.id, interaction.user.id);
                startInactivityTimer(interaction.channel.id, interaction.user.id);
                return;
            }

            if (action === 'pconfirm') {
                const rankValue = `${parts[1]}_${parts[2]}`;
                const rankItem = ITEMS.ranks.find((r) => r.value === rankValue);
                if (!rankItem) return;

                const draftKey = getDraftKey(interaction.channel.id, interaction.user.id, rankValue);
                const currentSet = draftPermitSelections.get(draftKey) || new Set();

                if (currentSet.size !== rankItem.chooseCount) {
                    return interaction.reply({
                        content: `يجب اختيار ${rankItem.chooseCount} تصاريح بالضبط قبل المتابعة.`,
                        ephemeral: true
                    });
                }

                const chosenPermitRoleIds = Array.from(currentSet)
                    .map((key) => SELECTABLE_RANK_PERMITS.find((p) => p.key === key)?.roleId)
                    .filter(Boolean);

                draftPermitSelections.delete(draftKey);
                pendingConfirmations.set(getConfirmKey(interaction.channel.id, interaction.user.id), {
                    item: rankItem,
                    selectedPermits: chosenPermitRoleIds
                });

                await interaction.update(buildOrderSummaryView(rankItem, chosenPermitRoleIds, interaction.user.id));
                ticketOwners.set(interaction.channel.id, interaction.user.id);
                startInactivityTimer(interaction.channel.id, interaction.user.id);
                return;
            }

            if (action === 'sendorder') {
                const confirmKey = getConfirmKey(interaction.channel.id, interaction.user.id);
                const staged = pendingConfirmations.get(confirmKey);
                const itemValue = `${parts[1]}_${parts[2]}`;
                const allItems = [...ITEMS.ranks, ...ITEMS.permits];
                const fallbackItem = allItems.find((i) => i.value === itemValue);

                const item = staged?.item || fallbackItem;
                const selectedPermits = staged?.selectedPermits || (fallbackItem?.autoPermits || []);
                if (!item) return;

                pendingConfirmations.delete(confirmKey);

                await interaction.update({
                    content: null,
                    embeds: [buildInvoiceEmbed(item, selectedPermits)],
                    components: []
                });

                ticketOwners.set(interaction.channel.id, interaction.user.id);
                startInactivityTimer(interaction.channel.id, interaction.user.id);

                pendingPurchases.set(interaction.channel.id, {
                    buyerId: interaction.user.id,
                    item,
                    selectedPermits
                });
                savePurchases(pendingPurchases);

                await interaction.channel.send(formatTransferCommand(item.amount)).catch(console.error);
            }
        }

        if (interaction.isStringSelectMenu()) {
            const parts = interaction.customId.split('_');
            const prefix = parts[0];
            const authorId = parts[parts.length - 1];

            if (interaction.user.id !== authorId) {
                return interaction.reply({ content: 'هذه القائمة خاصة بصاحب التكت فقط.', ephemeral: true });
            }

            if (prefix === 'select') {
                const selectedValue = interaction.values[0];
                const allItems = [...ITEMS.ranks, ...ITEMS.permits];
                const item = allItems.find((i) => i.value === selectedValue);
                if (!item) return;

                if (item.chooseCount && item.chooseCount > 0) {
                    const draftKey = getDraftKey(interaction.channel.id, interaction.user.id, item.value);
                    const emptySet = new Set();
                    draftPermitSelections.set(draftKey, emptySet);

                    await interaction.update(buildPermitPickerView(item, emptySet, authorId));
                    ticketOwners.set(interaction.channel.id, interaction.user.id);
                    startInactivityTimer(interaction.channel.id, interaction.user.id);
                    return;
                }

                const autoPermits = item.autoPermits || [];
                pendingConfirmations.set(getConfirmKey(interaction.channel.id, interaction.user.id), {
                    item,
                    selectedPermits: autoPermits
                });

                await interaction.update(buildOrderSummaryView(item, autoPermits, authorId));
                ticketOwners.set(interaction.channel.id, interaction.user.id);
                startInactivityTimer(interaction.channel.id, interaction.user.id);
            }
        }
    } catch (err) {
        console.error('Interaction handling error:', err);
    }
});

client.login(CONFIG.TOKEN);
