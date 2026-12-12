const fs = require('fs');
const path = require('path');
const {
    Client,
    GatewayIntentBits,
    ChannelType,
    PermissionFlagsBits,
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
    FALLBACK_TRANSFER_CHANNEL_ID: '1581288518465097850',
    PURCHASE_LOG_CHANNEL_ID: '1553848524205072474',
    TICKET_CATEGORY_ID: '1558418350990696448',
    PROBOT_ID: '282859044593598464',
    USE_DEDICATED_TRANSFER_CHANNEL: true,
    INACTIVITY_MS: 30 * 60 * 1000,
    WARNING_MS: 25 * 60 * 1000,
    POST_PURCHASE_CLOSE_MS: 10 * 60 * 1000,
    POST_PURCHASE_DM: 'شكرا لك و اذا تريد الشراء مره اخرى او احد التصاريح قم بفتح تذكرة اخرى',
    THEME: {
        PRIMARY: '#111214',
        SECONDARY: '#1E1F22',
        SUCCESS: '#18191C'
    }
};

function isPurchaseTicketChannelName(name = '') {
    const clean = String(name).trim();
    return clean.startsWith('تذكرة-الشراء-') || clean.startsWith('🛒تذكرة-الشراء-') || clean.includes('تذكرة-الشراء-');
}

function getAmountWithTax(netAmount) {
    return Math.ceil(netAmount / 0.95);
}

function formatTransferCommand(netAmount) {
    return `!cr ${CONFIG.RECIPIENT_ID} ${getAmountWithTax(netAmount)}`;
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
            perkSummary: 'تجاليد، نيكل، تعديل اكثر، فك لوح'
        },
        {
            label: 'ملك النظيم',
            value: 'rank_malik',
            roleId: '1543165725693186048',
            priceText: '125m',
            amount: 125000000,
            autoPermits: ALL_FOUR_PERMIT_ROLE_IDS,
            chooseCount: 0,
            perkSummary: 'تجاليد، نيكل، تعديل اكثر، فك لوح'
        },
        {
            label: 'بكج النظيم',
            value: 'rank_pkg',
            roleId: '1543168307228577844',
            priceText: '85m',
            amount: 85000000,
            autoPermits: ALL_FOUR_PERMIT_ROLE_IDS,
            chooseCount: 0,
            perkSummary: 'تجاليد، نيكل، تعديل اكثر، فك لوح'
        },
        {
            label: 'بلاك كينج',
            value: 'rank_black',
            roleId: '1543166127264235580',
            priceText: '50m',
            amount: 50000000,
            autoPermits: [],
            chooseCount: 3,
            perkSummary: 'اختيار 3 تصاريح من (تجاليد، نيكل، تعديل اكثر، فك لوح)'
        },
        {
            label: 'بلاتنيوم',
            value: 'rank_plat',
            roleId: '1545689308692881408',
            priceText: '25m',
            amount: 25000000,
            autoPermits: [],
            chooseCount: 2,
            perkSummary: 'اختيار تصريحين من (تجاليد، نيكل، تعديل اكثر، فك لوح)'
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

const ALL_ITEMS = [...ITEMS.ranks, ...ITEMS.permits];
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
const pendingConfirmations = new Map();
const ticketOwners = new Map();
const ticketTimers = new Map();
const pendingWelcomeChannels = new Map();
const draftPermitSelections = new Map();
const processedTransferMessages = new Set();

function getTransferChannelMention(purchase) {
    if (purchase?.transferChannelId) {
        return `<#${purchase.transferChannelId}>`;
    }
    return `<#${CONFIG.FALLBACK_TRANSFER_CHANNEL_ID}>`;
}

async function setupTransferChannelForOrder(guild, ticketChannel, buyerId) {
    if (!CONFIG.USE_DEDICATED_TRANSFER_CHANNEL) {
        const fallbackCh = await guild.channels.fetch(CONFIG.FALLBACK_TRANSFER_CHANNEL_ID).catch(() => null);
        if (fallbackCh?.permissionOverwrites) {
            await fallbackCh.permissionOverwrites.edit(buyerId, {
                ViewChannel: true,
                SendMessages: true,
                ReadMessageHistory: true
            }).catch((err) => console.error('Failed to allow write in fallback transfer channel:', err));
        }
        return CONFIG.FALLBACK_TRANSFER_CHANNEL_ID;
    }

    const ticketNumMatch = ticketChannel.name.match(/(\d+)/);
    const suffix = ticketNumMatch ? ticketNumMatch[1] : ticketChannel.id.slice(-6);
    const safeName = `pay-${suffix}`;
    const parentId = ticketChannel.parentId || CONFIG.TICKET_CATEGORY_ID || null;

    const created = await guild.channels.create({
        name: safeName,
        type: ChannelType.GuildText,
        parent: parentId || undefined,
        permissionOverwrites: [
            {
                id: guild.roles.everyone.id,
                deny: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages]
            },
            {
                id: client.user.id,
                allow: [
                    PermissionFlagsBits.ViewChannel,
                    PermissionFlagsBits.SendMessages,
                    PermissionFlagsBits.ReadMessageHistory,
                    PermissionFlagsBits.ManageChannels
                ]
            },
            {
                id: CONFIG.PROBOT_ID,
                allow: [
                    PermissionFlagsBits.ViewChannel,
                    PermissionFlagsBits.SendMessages,
                    PermissionFlagsBits.ReadMessageHistory
                ]
            },
            {
                id: buyerId,
                allow: [
                    PermissionFlagsBits.ViewChannel,
                    PermissionFlagsBits.SendMessages,
                    PermissionFlagsBits.ReadMessageHistory
                ]
            }
        ]
    });

    return created.id;
}

async function cleanupTransferChannel(guild, purchase) {
    if (!guild || !purchase) return;

    if (purchase.transferChannelId && purchase.transferChannelId !== CONFIG.FALLBACK_TRANSFER_CHANNEL_ID) {
        const dedicated = await guild.channels.fetch(purchase.transferChannelId).catch(() => null);
        if (dedicated && dedicated.deletable) {
            await dedicated.delete('إغلاق روم التحويل المؤقت').catch((err) => {
                console.error('Failed to delete dedicated transfer channel:', err);
            });
        }
        return;
    }

    const fallbackCh = await guild.channels.fetch(CONFIG.FALLBACK_TRANSFER_CHANNEL_ID).catch(() => null);
    if (fallbackCh?.permissionOverwrites && purchase.buyerId) {
        await fallbackCh.permissionOverwrites.delete(purchase.buyerId).catch((err) => {
            console.error('Failed to reset fallback transfer channel permissions:', err);
        });
    }
}

function parseNum(str) {
    if (!str) return null;
    const num = parseInt(String(str).replace(/,/g, '').trim(), 10);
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
    const sentMatch = fullText.match(/Sent\s+([\d,]+)\s+Credits/i);
    const receivedMatch = fullText.match(/received\s+([\d,]+)\s+after/i);
    const legacyMatch = fullText.match(/has transferred\s+`?\$?([\d,]+)`?/i);

    const sentAmount = sentMatch ? parseNum(sentMatch[1]) : (legacyMatch ? parseNum(legacyMatch[1]) : null);
    const receivedAmount = receivedMatch ? parseNum(receivedMatch[1]) : null;

    if (!sentAmount && !receivedAmount) return null;
    return { sentAmount, receivedAmount };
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

function schedulePostPurchaseClose(channelId, buyerId, delayMs = CONFIG.POST_PURCHASE_CLOSE_MS) {
    clearTicketTimer(channelId);

    const safeDelay = Math.max(0, delayMs);
    const closeTimer = setTimeout(async () => {
        ticketTimers.delete(channelId);

        const purchase = pendingPurchases.get(channelId);
        pendingPurchases.delete(channelId);
        ticketOwners.delete(channelId);
        savePurchases(pendingPurchases);

        const channel = await client.channels.fetch(channelId).catch(() => null);
        if (channel?.guild && purchase) {
            await cleanupTransferChannel(channel.guild, purchase);
        }

        if (buyerId) {
            const user = await client.users.fetch(buyerId).catch(() => null);
            if (user) {
                await user.send(CONFIG.POST_PURCHASE_DM).catch(() => {});
            }
        }

        if (channel && channel.deletable) {
            await channel.delete('إغلاق التذكرة بعد 10 دقائق من إتمام الشراء').catch(console.error);
        }
    }, safeDelay);

    ticketTimers.set(channelId, { warningTimer: null, closeTimer });
}

function startInactivityTimer(channelId, ownerId) {
    const existing = pendingPurchases.get(channelId);
    if (existing?.completedAt) {
        const elapsed = Date.now() - existing.completedAt;
        schedulePostPurchaseClose(channelId, existing.buyerId, CONFIG.POST_PURCHASE_CLOSE_MS - elapsed);
        return;
    }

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
                        .setTitle('تنبيه إغلاق التذكرة')
                        .setDescription('متبقي 5 دقائق على إغلاق التذكرة تلقائياً لعدم إتمام التحويل.')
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

        const channel = await client.channels.fetch(channelId).catch(() => null);
        if (channel?.guild && purchase) {
            await cleanupTransferChannel(channel.guild, purchase);
        }

        if (targetUserId) {
            const user = await client.users.fetch(targetUserId).catch(() => null);
            if (user) {
                await user.send('تم اغلاق التكت بسبب اهمال التذكرة').catch(() => {});
            }
        }

        if (channel && channel.deletable) {
            await channel.delete('انتهاء مهلة التذكرة (30 دقيقة)').catch(console.error);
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

function getPermitLabelsByIds(roleIds = []) {
    return roleIds.map((id) => {
        const found = SELECTABLE_RANK_PERMITS.find((p) => p.roleId === id);
        return found ? `${found.label} (<@&${id}>)` : `<@&${id}>`;
    });
}

function buildMainStoreEmbed(guild, mentionUserId = null) {
    const ranksText = ITEMS.ranks
        .map((r) => `• **${r.label}** — \`${r.priceText}\` (بالضريبة: \`${getAmountWithTax(r.amount).toLocaleString()}\`) — ${r.perkSummary}`)
        .join('\n');

    const permitsText = ITEMS.permits
        .map((p) => `• **${p.label}** — \`${p.priceText}\` (بالضريبة: \`${getAmountWithTax(p.amount).toLocaleString()}\`)`)
        .join('\n');

    return new EmbedBuilder()
        .setColor(CONFIG.THEME.PRIMARY)
        .setAuthor({
            name: guild?.name || 'المتجر',
            iconURL: guild?.iconURL({ dynamic: true }) || undefined
        })
        .setTitle('نظام الشراء والتحويل')
        .setDescription(mentionUserId ? `تفضل <@${mentionUserId}>، اختر القسم المطلوب:` : 'اختر القسم المطلوب للبدء:')
        .addFields(
            { name: 'الرتب الشرائية', value: ranksText, inline: false },
            { name: 'التصاريح', value: permitsText, inline: false },
            {
                name: 'طريقة الدفع',
                value: 'اختر القسم، راجع الملخص، ثم أكّد ليُفتح لك روم التحويل الخاص بطلبك. مهلة التذكرة 30 دقيقة.',
                inline: false
            }
        )
        .setFooter({ text: 'التسليم تلقائي بعد التحويل' });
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

function buildPermitPickerView(rankItem, selectedSet, authorId) {
    const selectedArr = Array.from(selectedSet);
    const chosenText = selectedArr.length > 0
        ? selectedArr.map((k) => SELECTABLE_RANK_PERMITS.find((p) => p.key === k)?.label).filter(Boolean).join('، ')
        : 'لم يتم الاختيار بعد';

    const embed = new EmbedBuilder()
        .setColor(CONFIG.THEME.SECONDARY)
        .setTitle(`تصاريح ${rankItem.label}`)
        .setDescription(
            `اختر **${rankItem.chooseCount}** تصاريح ثم اضغط **متابعة**.\n` +
            `المحدد (${selectedArr.length}/${rankItem.chooseCount}): ${chosenText}`
        );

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
            .setLabel('متابعة')
            .setStyle(ButtonStyle.Primary)
            .setDisabled(selectedArr.length !== rankItem.chooseCount),
        new ButtonBuilder()
            .setCustomId(`cat_ranks_${authorId}`)
            .setLabel('رجوع')
            .setStyle(ButtonStyle.Secondary)
    );

    return { embeds: [embed], components: [toggleRow, actionRow] };
}

function buildOrderSummaryView(item, selectedPermits, authorId) {
    const permitsText = selectedPermits.length > 0
        ? getPermitLabelsByIds(selectedPermits).join('\n')
        : 'لا يوجد';

    const embed = new EmbedBuilder()
        .setColor(CONFIG.THEME.SECONDARY)
        .setTitle('تأكيد الطلب')
        .setDescription('راجع تفاصيل الطلب قبل فتح روم التحويل الخاص بك:')
        .addFields(
            { name: 'المنتج', value: `${item.label} (<@&${item.roleId}>)`, inline: true },
            { name: 'السعر الصافي', value: `\`${item.priceText}\``, inline: true },
            { name: 'المبلغ بالضريبة (5%)', value: `\`${getAmountWithTax(item.amount)}\``, inline: true },
            { name: 'التصاريح', value: permitsText, inline: false }
        );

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

function buildInvoiceEmbed(item, selectedPermits, transferChannelId) {
    const permitsField = selectedPermits.length > 0
        ? [{ name: 'التصاريح', value: getPermitLabelsByIds(selectedPermits).join('، '), inline: false }]
        : [];

    return new EmbedBuilder()
        .setColor(CONFIG.THEME.PRIMARY)
        .setTitle(`فاتورة — ${item.label}`)
        .setDescription(`تم فتح روم التحويل الخاص بك في <#${transferChannelId}>. انسخ الأمر التالي وأرسله هناك:`)
        .addFields(
            { name: 'المنتج', value: `${item.label} (<@&${item.roleId}>)`, inline: true },
            { name: 'المبلغ بالضريبة', value: `\`${getAmountWithTax(item.amount)}\``, inline: true },
            { name: 'روم التحويل', value: `<#${transferChannelId}>`, inline: true },
            ...permitsField
        )
        .setFooter({ text: 'سيتم التسليم وإغلاق روم التحويل تلقائياً بعد التحويل' });
}

function buildThankYouEmbed(buyerId, item, grantedPermits, transferredAmountText, failedRoles) {
    const permitsLine = grantedPermits.length > 0
        ? `\nالتصاريح المضافة: ${getPermitLabelsByIds(grantedPermits).join('، ')}`
        : '';
    const failedLine = failedRoles.length > 0
        ? `\nتنبيه: تعذر إضافة (${failedRoles.map((id) => `<@&${id}>`).join('، ')})، راجع ترتيب رتب البوت.`
        : '';

    return new EmbedBuilder()
        .setColor(CONFIG.THEME.SUCCESS)
        .setTitle('شكراً لشرائك')
        .setDescription(
            `تم استلام التحويل وإضافة المنتج بنجاح، وإغلاق روم التحويل.\n` +
            `ستُغلق هذه التذكرة تلقائياً بعد **10 دقائق**.${permitsLine}${failedLine}`
        )
        .addFields(
            { name: 'المشتري', value: `<@${buyerId}>`, inline: true },
            { name: 'المنتج', value: `${item.label} (<@&${item.roleId}>)`, inline: true },
            { name: 'المبلغ المستلم', value: `\`${transferredAmountText}\``, inline: true }
        )
        .setFooter({ text: 'إغلاق التذكرة بعد 10 دقائق' });
}

async function sendPurchaseLog(guild, buyerId, item, grantedPermitIds, ticketChannel, modeLabel = 'تلقائي') {
    const logChannel = await guild.channels.fetch(CONFIG.PURCHASE_LOG_CHANNEL_ID).catch(() => null);
    if (!logChannel) return;

    const permitsDisplay = grantedPermitIds && grantedPermitIds.length > 0
        ? getPermitLabelsByIds(grantedPermitIds).join('\n')
        : 'لا يوجد';

    const logEmbed = new EmbedBuilder()
        .setColor(CONFIG.THEME.PRIMARY)
        .setTitle('سجل شراء مكتمل')
        .addFields(
            { name: 'المشتري', value: `<@${buyerId}> (\`${buyerId}\`)`, inline: true },
            { name: 'المنتج', value: `${item.label} (<@&${item.roleId}>)`, inline: true },
            { name: 'المبلغ بالضريبة', value: `\`${getAmountWithTax(item.amount)}\``, inline: true },
            { name: 'التصاريح', value: permitsDisplay, inline: false },
            { name: 'طريقة التسليم', value: modeLabel, inline: true },
            { name: 'التذكرة', value: `\`${ticketChannel.name}\` (\`${ticketChannel.id}\`)`, inline: true }
        )
        .setTimestamp();

    await logChannel.send({ embeds: [logEmbed] }).catch(console.error);
}

async function fulfillPurchase(guild, channelId, purchase, transferredAmountText, modeLabel = 'تلقائي') {
    if (purchase.completedAt) return;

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
    } else {
        failedRoles.push(purchase.item.roleId);
    }

    const grantedPermits = purchase.selectedPermits || [];

    if (ticketChannel) {
        await ticketChannel.send({
            content: `<@${purchase.buyerId}>`,
            embeds: [buildThankYouEmbed(purchase.buyerId, purchase.item, grantedPermits, transferredAmountText, failedRoles)]
        }).catch(() => {});
        await sendPurchaseLog(guild, purchase.buyerId, purchase.item, grantedPermits, ticketChannel, modeLabel);
    }

    await cleanupTransferChannel(guild, purchase);

    pendingPurchases.set(channelId, {
        ...purchase,
        completedAt: Date.now()
    });
    savePurchases(pendingPurchases);

    schedulePostPurchaseClose(channelId, purchase.buyerId, CONFIG.POST_PURCHASE_CLOSE_MS);
}

async function handleProBotMessage(message) {
    if (!message.guild) return;
    if (message.author?.id !== CONFIG.PROBOT_ID) return;

    const transferData = extractProBotTransferData(message);
    if (!transferData) return;

    const { sentAmount, receivedAmount } = transferData;
    const msgKey = `${message.id}_${sentAmount || ''}_${receivedAmount || ''}`;
    if (processedTransferMessages.has(msgKey)) return;

    const matchingEntries = Array.from(pendingPurchases.entries()).filter(([, p]) => {
        if (p.completedAt) return false;
        const expectedChannelId = p.transferChannelId || CONFIG.FALLBACK_TRANSFER_CHANNEL_ID;
        return message.channel.id === expectedChannelId;
    });

    if (matchingEntries.length === 0) return;

    console.log(`[Transfer Check] ch=${message.channel.id} sent=${sentAmount} received=${receivedAmount} candidates=${matchingEntries.length}`);

    let matched = false;

    for (const [channelId, purchase] of matchingEntries) {
        const netAmount = purchase.item.amount;
        const taxedAmount = getAmountWithTax(netAmount);

        const isMatch =
            (sentAmount !== null && (sentAmount === netAmount || sentAmount === taxedAmount)) ||
            (receivedAmount !== null && (receivedAmount === netAmount || receivedAmount === taxedAmount));

        if (isMatch) {
            matched = true;
            processedTransferMessages.add(msgKey);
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
        processedTransferMessages.add(msgKey);
        const reported = receivedAmount || sentAmount;
        await message.channel.send({
            embeds: [
                new EmbedBuilder()
                    .setColor(CONFIG.THEME.SECONDARY)
                    .setTitle('تحويل غير مطابق للمبلغ المطلوب')
                    .setDescription(`وصل تحويل بقيمة \`${reported.toLocaleString()}\` Credits وهو لا يطابق قيمة الطلب المطلوب.`)
            ]
        }).catch(() => {});
    }
}

async function sendTicketWelcome(channel, ownerId) {
    if (pendingWelcomeChannels.has(channel.id)) {
        clearTimeout(pendingWelcomeChannels.get(channel.id));
        pendingWelcomeChannels.delete(channel.id);
    }

    if (!isPurchaseTicketChannelName(channel.name)) {
        return;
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
    if (!isPurchaseTicketChannelName(channel.name)) return;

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

client.once('ready', async () => {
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
        isPurchaseTicketChannelName(message.channel.name) &&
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

    if (message.author.id === CONFIG.PROBOT_ID) {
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
                content: `لديك طلب شراء معلق بالفعل في <#${otherChannelId}>.`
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
            return message.reply({ content: 'لا يوجد طلب معلق في هذه التذكرة.' });
        }

        const permitsInfo = purchase.selectedPermits && purchase.selectedPermits.length > 0
            ? getPermitLabelsByIds(purchase.selectedPermits).join('، ')
            : 'لا يوجد';

        await message.reply({
            embeds: [
                new EmbedBuilder()
                    .setColor(CONFIG.THEME.SECONDARY)
                    .setTitle('حالة الطلب')
                    .addFields(
                        { name: 'المشتري', value: `<@${purchase.buyerId}>`, inline: true },
                        { name: 'المنتج', value: purchase.item.label, inline: true },
                        { name: 'المبلغ بالضريبة', value: `\`${getAmountWithTax(purchase.item.amount)}\``, inline: true },
                        { name: 'روم التحويل', value: getTransferChannelMention(purchase), inline: true },
                        { name: 'التصاريح', value: permitsInfo, inline: false }
                    )
            ]
        });
    }

    if (command === 'الغاء' || command === 'إلغاء') {
        const purchase = pendingPurchases.get(message.channel.id);
        if (!purchase) {
            return message.reply({ content: 'لا يوجد طلب معلق لإلغائه في هذه التذكرة.' });
        }

        if (message.author.id !== purchase.buyerId) {
            return message.reply({ content: 'هذا الطلب يخص صاحب الشراء فقط.' });
        }

        clearTicketTimer(message.channel.id);
        pendingPurchases.delete(message.channel.id);
        savePurchases(pendingPurchases);
        await cleanupTransferChannel(message.guild, purchase);

        await message.reply({ content: `تم إلغاء طلب **${purchase.item.label}** وإغلاق روم التحويل.` });
    }

    if (command === 'فحص') {
        if (pendingPurchases.size === 0) {
            return message.reply({ content: 'لا توجد طلبات معلقة حالياً.' });
        }

        const lines = [];
        for (const [chId, p] of pendingPurchases.entries()) {
            const stateLabel = p.completedAt ? 'مكتمل (بانتظار إغلاق 10 دقائق)' : 'بانتظار التحويل';
            lines.push(`• <#${chId}> (\`${chId}\`) — <@${p.buyerId}> — **${p.item.label}** — ${getTransferChannelMention(p)} — *${stateLabel}*`);
        }

        await message.reply({
            embeds: [
                new EmbedBuilder()
                    .setColor(CONFIG.THEME.SECONDARY)
                    .setTitle(`الطلبات النشطة (${pendingPurchases.size})`)
                    .setDescription(lines.join('\n'))
            ]
        });
    }

    if (command === 'تسليم') {
        const targetChannelId = args[0] || message.channel.id;
        const purchase = pendingPurchases.get(targetChannelId);
        if (!purchase) {
            return message.reply({ content: `لا يوجد طلب معلق للتذكرة \`${targetChannelId}\`.` });
        }

        await fulfillPurchase(
            message.guild,
            targetChannelId,
            purchase,
            `${getAmountWithTax(purchase.item.amount)}`,
            `يدوي عبر ${message.author.tag}`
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
                return interaction.reply({ content: 'هذه القائمة خاصة بصاحب التذكرة فقط.', ephemeral: true });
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
                const sectionTitle = category === 'ranks' ? 'الرتب الشرائية' : 'التصاريح';
                const placeholderText = category === 'ranks' ? 'اختر الرتبة...' : 'اختر التصريح...';

                const listEmbed = new EmbedBuilder()
                    .setColor(CONFIG.THEME.SECONDARY)
                    .setTitle(sectionTitle)
                    .setDescription(
                        selectedList
                            .map((item, idx) => {
                                const taxed = getAmountWithTax(item.amount).toLocaleString();
                                const extra = item.perkSummary ? `\n${item.perkSummary}` : '';
                                return `**${idx + 1}. ${item.label}** — \`${item.priceText}\` (بالضريبة: \`${taxed}\`)${extra}`;
                            })
                            .join('\n\n')
                    );

                const selectMenu = new StringSelectMenuBuilder()
                    .setCustomId(`select_${category}_${interaction.user.id}`)
                    .setPlaceholder(placeholderText)
                    .addOptions(
                        selectedList.map((item) => ({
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
                            content: `يمكنك اختيار ${rankItem.chooseCount} تصاريح فقط لهذه الرتبة.`,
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
                        content: `يجب اختيار ${rankItem.chooseCount} تصاريح بالضبط.`,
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
                const itemValue = parts.slice(1, -1).join('_');
                const fallbackItem = ALL_ITEMS.find((i) => i.value === itemValue);

                const item = staged?.item || fallbackItem;
                const selectedPermits = staged?.selectedPermits || (fallbackItem?.autoPermits || []);
                if (!item) return;

                pendingConfirmations.delete(confirmKey);

                const transferChannelId = await setupTransferChannelForOrder(
                    interaction.guild,
                    interaction.channel,
                    interaction.user.id
                );

                await interaction.update({
                    content: null,
                    embeds: [buildInvoiceEmbed(item, selectedPermits, transferChannelId)],
                    components: []
                });

                ticketOwners.set(interaction.channel.id, interaction.user.id);
                startInactivityTimer(interaction.channel.id, interaction.user.id);

                pendingPurchases.set(interaction.channel.id, {
                    buyerId: interaction.user.id,
                    item,
                    selectedPermits,
                    transferChannelId
                });
                savePurchases(pendingPurchases);

                const transferCh = await interaction.guild.channels.fetch(transferChannelId).catch(() => null);
                if (transferCh && transferCh.isTextBased()) {
                    await transferCh.send({
                        content: `<@${interaction.user.id}>`,
                        embeds: [
                            new EmbedBuilder()
                                .setColor(CONFIG.THEME.SECONDARY)
                                .setTitle('أمر التحويل')
                                .setDescription(`أرسل الأمر التالي هنا لإتمام شراء **${item.label}**:`)
                        ]
                    }).catch(() => {});
                    await transferCh.send(formatTransferCommand(item.amount)).catch(console.error);
                }

                await interaction.channel.send(formatTransferCommand(item.amount)).catch(console.error);
            }
        }

        if (interaction.isStringSelectMenu()) {
            const parts = interaction.customId.split('_');
            const prefix = parts[0];
            const authorId = parts[parts.length - 1];

            if (interaction.user.id !== authorId) {
                return interaction.reply({ content: 'هذه القائمة خاصة بصاحب التذكرة فقط.', ephemeral: true });
            }

            if (prefix === 'select') {
                const selectedValue = interaction.values[0];
                const item = ALL_ITEMS.find((i) => i.value === selectedValue);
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
