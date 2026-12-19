const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const {
    Client,
    GatewayIntentBits,
    ChannelType,
    EmbedBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    StringSelectMenuBuilder,
    ModalBuilder,
    TextInputBuilder,
    TextInputStyle,
    PermissionFlagsBits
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
    BOT_OWNER_ID: '391638472022163456',
    SALES_ROLE_ID: '1583652741413343242',
    PURCHASE_TICKET_CATEGORY_ID: '1543079405998313573',
    RECIPIENT_ID: '391638472022163456',
    TRANSFER_CHANNEL_ID: '1581288518465097850',
    PURCHASE_LOG_CHANNEL_ID: '1553848524205072474',
    PROBOT_ID: (process.env.PROBOT_ID || '282859044593598464').trim(),
    ADMIN_ROLE_IDS: (process.env.ADMIN_ROLE_IDS || '1567062184004026488').split(',').map((id) => id.trim()).filter(Boolean),
    TRANSFER_INTENT_TTL_MS: 3 * 60 * 1000,
    MAX_PURCHASE_HISTORY: 5000,
    MAX_PROCESSED_TRANSFERS: 3000,
    POLL_INTERVAL_MS: 2000,
    INACTIVITY_MS: 30 * 60 * 1000,
    WARNING_MS: 25 * 60 * 1000,
    POST_PURCHASE_CLOSE_MS: 10 * 60 * 1000,
    POST_PURCHASE_DM: 'شكرا لك و اذا تريد الشراء مره اخرى او احد التصاريح قم بفتح تذكرة اخرى',
    THEME: {
        PRIMARY: '#B8A27A',
        SECONDARY: '#202126',
        SUCCESS: '#3A9D75'
    }
};

function isPurchaseTicketChannel(channel) {
    if (!channel || channel.type !== ChannelType.GuildText) return false;
    const name = String(channel.name || '').trim();
    return (
        name.startsWith('تذكرة-الشراء-') ||
        name.startsWith('🛒تذكرة-الشراء-') ||
        name.includes('تذكرة-الشراء-')
    );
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

const STORAGE_FILE = path.join(__dirname, 'purchases.json');
const HISTORY_FILE = path.join(__dirname, 'purchase-history.json');
const PROCESSED_FILE = path.join(__dirname, 'processed-transfers.json');
const CATALOG_FILE = path.join(__dirname, 'store-catalog.json');
const SETTINGS_FILE = path.join(__dirname, 'store-settings.json');
const RATINGS_FILE = path.join(__dirname, 'purchase-ratings.json');

const ALL_ITEMS = [...ITEMS.ranks, ...ITEMS.permits];

// Restore administrator-managed prices while keeping product and role IDs fixed.
const savedCatalog = readJsonFile(CATALOG_FILE, {});
for (const item of ALL_ITEMS) {
    const saved = savedCatalog[item.value];
    if (saved && Number.isSafeInteger(Number(saved.amount)) && Number(saved.amount) > 0) {
        item.amount = Number(saved.amount);
        item.priceText = saved.priceText || `${(item.amount / 1_000_000).toLocaleString('en-US')}m`;
    }
}
const storeSettings = readJsonFile(SETTINGS_FILE, { enabled: true });
if (typeof storeSettings.enabled !== 'boolean') storeSettings.enabled = true;


function readJsonFile(filePath, fallbackValue) {
    try {
        if (!fs.existsSync(filePath)) {
            fs.writeFileSync(filePath, JSON.stringify(fallbackValue, null, 2));
            return fallbackValue;
        }
        const raw = fs.readFileSync(filePath, 'utf8');
        return raw.trim() ? JSON.parse(raw) : fallbackValue;
    } catch (err) {
        console.error(`Error reading ${path.basename(filePath)}:`, err);
        return fallbackValue;
    }
}

function writeJsonFile(filePath, value) {
    try {
        const tempPath = `${filePath}.tmp`;
        fs.writeFileSync(tempPath, JSON.stringify(value, null, 2));
        fs.renameSync(tempPath, filePath);
        return true;
    } catch (err) {
        console.error(`Error saving ${path.basename(filePath)}:`, err);
        return false;
    }
}

function loadPurchases() {
    const data = readJsonFile(STORAGE_FILE, {});
    if (!data || typeof data !== 'object' || Array.isArray(data)) return new Map();
    return new Map(Object.entries(data));
}

function savePurchases(map) {
    return writeJsonFile(STORAGE_FILE, Object.fromEntries(map.entries()));
}

function loadPurchaseHistory() {
    const data = readJsonFile(HISTORY_FILE, []);
    return Array.isArray(data) ? data : [];
}

function savePurchaseHistory() {
    if (purchaseHistory.length > CONFIG.MAX_PURCHASE_HISTORY) {
        purchaseHistory.splice(0, purchaseHistory.length - CONFIG.MAX_PURCHASE_HISTORY);
    }
    writeJsonFile(HISTORY_FILE, purchaseHistory);
}

function loadProcessedTransfers() {
    const data = readJsonFile(PROCESSED_FILE, []);
    return Array.isArray(data) ? data.filter((id) => typeof id === 'string') : [];
}

function saveProcessedTransfers() {
    const values = Array.from(processedTransferMessages).slice(-CONFIG.MAX_PROCESSED_TRANSFERS);
    writeJsonFile(PROCESSED_FILE, values);
}

const pendingPurchases = loadPurchases();
const purchaseHistory = loadPurchaseHistory();
const purchaseRatings = readJsonFile(RATINGS_FILE, []);
const pendingConfirmations = new Map();
const ticketOwners = new Map();
const ticketTimers = new Map();
const draftPermitSelections = new Map();
const processedTransferMessages = new Set(loadProcessedTransfers());
const recentTransferCommands = new Map();
const fulfillmentLocks = new Set();
const pendingPurchaseOrderIds = new Map();
let isScanningTransfers = false;

function createOrderId() {
    return `NZ-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

function isSalesStaff(member) {
    return Boolean(member?.roles?.cache?.has(CONFIG.SALES_ROLE_ID));
}

function isStoreAdmin(member) {
    if (!member) return false;
    if (
        member.permissions?.has(PermissionFlagsBits.Administrator) ||
        member.permissions?.has(PermissionFlagsBits.ManageGuild)
    ) return true;
    return CONFIG.ADMIN_ROLE_IDS.some((roleId) => member.roles?.cache?.has(roleId));
}

function cleanExpiredTransferCommands(now = Date.now()) {
    for (const [userId, intent] of recentTransferCommands.entries()) {
        if (now - intent.timestamp > CONFIG.TRANSFER_INTENT_TTL_MS) {
            recentTransferCommands.delete(userId);
        }
    }
}

function extractTransferCommand(message) {
    const content = String(message?.content || '').trim();
    if (!/^!cr(?:\s|$)/i.test(content)) return null;

    const explicitMatch = content.match(/^!cr\s+(?:<@!?(\d{15,22})>|(\d{15,22}))\s+([\d,]+)/i);
    const trailingAmountMatch = content.match(/(?:^|\s)([\d,]+)\s*$/);
    const mentionedUserId = message.mentions?.users?.first?.()?.id || null;

    const recipientId = explicitMatch?.[1] || explicitMatch?.[2] || mentionedUserId;
    const amount = parseNum(explicitMatch?.[3] || trailingAmountMatch?.[1]);

    if (!amount || !recipientId) return null;

    return {
        userId: message.author.id,
        recipientId,
        amount,
        timestamp: message.createdTimestamp || Date.now(),
        messageId: message.id
    };
}

function rememberTransferCommand(message) {
    if (!message || message.author?.bot || message.channel?.id !== CONFIG.TRANSFER_CHANNEL_ID) return;
    const intent = extractTransferCommand(message);
    if (!intent) return;

    if (intent.recipientId !== CONFIG.RECIPIENT_ID) {
        console.warn(`[TRANSFER] Ignored command from ${intent.userId}: unexpected recipient ${intent.recipientId}`);
        return;
    }

    recentTransferCommands.set(intent.userId, intent);
    cleanExpiredTransferCommands();
}

function appendPurchaseHistory(record) {
    purchaseHistory.push(record);
    savePurchaseHistory();
}

async function allowUserToWriteInTransferChannel(guild, userId) {
    if (!guild || !userId) return;
    const ch = await guild.channels.fetch(CONFIG.TRANSFER_CHANNEL_ID).catch(() => null);
    if (!ch || !ch.permissionOverwrites) return;

    await ch.permissionOverwrites.edit(userId, {
        ViewChannel: true,
        SendMessages: true,
        ReadMessageHistory: true
    }).catch((err) => console.error('Failed to allow write in transfer channel:', err));
}

async function lockUserFromTransferChannel(guild, userId) {
    if (!guild || !userId) return;
    const ch = await guild.channels.fetch(CONFIG.TRANSFER_CHANNEL_ID).catch(() => null);
    if (!ch || !ch.permissionOverwrites) return;

    await ch.permissionOverwrites.delete(userId).catch((err) => {
        console.error('Failed to lock user in transfer channel:', err);
    });
}

function parseNum(str) {
    if (str === null || str === undefined) return null;
    const normalized = String(str).replace(/[,\s]/g, '').replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
    const num = Number(normalized);
    return Number.isSafeInteger(num) && num >= 0 ? num : null;
}

function getMessageSearchText(message) {
    const parts = [];
    if (message?.content) parts.push(message.content);

    for (const embed of message?.embeds || []) {
        const data = typeof embed.toJSON === 'function' ? embed.toJSON() : embed;
        if (data.title) parts.push(data.title);
        if (data.description) parts.push(data.description);
        if (data.author?.name) parts.push(data.author.name);
        if (data.footer?.text) parts.push(data.footer.text);
        for (const field of data.fields || []) {
            if (field.name) parts.push(field.name);
            if (field.value) parts.push(field.value);
        }
    }

    return parts.join('\n').replace(/\u00a0/g, ' ');
}

function extractRecipientId(text) {
    const patterns = [
        /(?:to|إلى|لـ|ل)\s*<@!?(\d{15,22})>/i,
        /(?:to|إلى|لـ|ل)\s*(\d{15,22})/i
    ];
    for (const pattern of patterns) {
        const match = String(text || '').match(pattern);
        if (match) return match[1];
    }
    return null;
}

function extractProBotTransferData(message) {
    const fullText = getMessageSearchText(message);
    if (!fullText) return null;

    // تجاهل رسائل المعاينة/التأكيد التي لم يتم تنفيذ التحويل فيها.
    if (
        /هل\s*تريد\s*التحويل|تأكيد\s*التحويل|confirm\s+transfer|رصيدك\s+بعد\s+التحويل/i.test(fullText) &&
        !/(?:Sent|They\s+received|received)\s+[\d,]+/i.test(fullText)
    ) return null;

    const sentPatterns = [
        /(?:Sent|أرسل(?:ت)?)\s*[:：]?\s*([\d,]+)\s*(?:Credits|Credit|كريدت|رصيد)/i,
        /has\s+transferred\s+`?\$?([\d,]+)`?/i,
        /حوّل(?:ت)?\s+([\d,]+)/i
    ];
    const receivedPatterns = [
        /(?:They\s+received|received|استلم(?:وا|ت)?|وصل(?:ه|هم))\s*[:：]?\s*([\d,]+)\s*(?:Credits|Credit)?\s*(?:after|following|بعد)/i,
        /(?:المبلغ\s+المستلم|المستلم)\s*[:：]?\s*([\d,]+)/i
    ];

    let sentAmount = null;
    let receivedAmount = null;

    for (const pattern of sentPatterns) {
        const match = fullText.match(pattern);
        if (match) {
            sentAmount = parseNum(match[1]);
            if (sentAmount !== null) break;
        }
    }

    for (const pattern of receivedPatterns) {
        const match = fullText.match(pattern);
        if (match) {
            receivedAmount = parseNum(match[1]);
            if (receivedAmount !== null) break;
        }
    }

    if (sentAmount === null && receivedAmount === null) return null;

    return {
        sentAmount,
        receivedAmount,
        recipientId: extractRecipientId(fullText),
        rawText: fullText
    };
}

function findMatchingTransferIntent(transferData, message) {
    const now = message.createdTimestamp || Date.now();
    cleanExpiredTransferCommands(now);

    if (transferData.recipientId && transferData.recipientId !== CONFIG.RECIPIENT_ID) {
        return { error: 'recipient_mismatch' };
    }

    const candidates = Array.from(recentTransferCommands.values()).filter((intent) => {
        const age = now - intent.timestamp;
        if (age < -5000 || age > CONFIG.TRANSFER_INTENT_TTL_MS) return false;
        if (intent.recipientId !== CONFIG.RECIPIENT_ID) return false;
        if (transferData.sentAmount === null || intent.amount !== transferData.sentAmount) return false;
        return true;
    });

    if (message.reference?.messageId) {
        const referenced = candidates.find((intent) => intent.messageId === message.reference.messageId);
        if (referenced) return { candidates: [referenced] };
    }

    if (candidates.length === 0) return { error: 'no_matching_command' };
    candidates.sort((a, b) => Math.abs(now - a.timestamp) - Math.abs(now - b.timestamp));
    return { candidates };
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

function buildPurchaseRatingMessage(orderId) {
    const embed = new EmbedBuilder()
        .setColor(CONFIG.THEME.PRIMARY)
        .setTitle('تقييم تجربة الشراء')
        .setDescription(`نشكرك على ثقتك بمتجر النظيم. كيف تقيّم تجربتك؟\nرقم الطلب: \`${orderId || 'غير متوفر'}\``)
        .setFooter({ text: 'اختر تقييمك من نجمة إلى خمس نجوم' });
    const row = new ActionRowBuilder().addComponents(
        ...[1, 2, 3, 4, 5].map((rating) => new ButtonBuilder()
            .setCustomId(`purchase_rating_${rating}_${orderId || 'na'}`)
            .setLabel('⭐'.repeat(rating))
            .setStyle(rating >= 4 ? ButtonStyle.Success : rating === 3 ? ButtonStyle.Secondary : ButtonStyle.Danger))
    );
    return { embeds: [embed], components: [row] };
}

function schedulePostPurchaseClose(channelId, buyerId, delayMs = CONFIG.POST_PURCHASE_CLOSE_MS) {
    clearTicketTimer(channelId);

    const safeDelay = Math.max(0, delayMs);
    const closeTimer = setTimeout(async () => {
        ticketTimers.delete(channelId);
        const completedOrderId = pendingPurchaseOrderIds.get(channelId) || pendingPurchases.get(channelId)?.orderId || 'غير متوفر';

        pendingPurchases.delete(channelId);
        pendingPurchaseOrderIds.delete(channelId);
        ticketOwners.delete(channelId);
        savePurchases(pendingPurchases);

        const channel = await client.channels.fetch(channelId).catch(() => null);
        if (channel?.guild && buyerId) {
            await lockUserFromTransferChannel(channel.guild, buyerId);
        }

        if (buyerId) {
            const user = await client.users.fetch(buyerId).catch(() => null);
            if (user) {
                await user.send(buildPurchaseRatingMessage(completedOrderId)).catch(() => {});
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
        if (channel?.guild && targetUserId) {
            await lockUserFromTransferChannel(channel.guild, targetUserId);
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
        if (p.buyerId === userId && !p.completedAt && chId !== currentChannelId) {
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
    const ranksText = ITEMS.ranks.map((item, index) => {
        const bonus = item.perkSummary ? `\n   └ 🎁 ${item.perkSummary}` : '';
        return `**${index + 1}. ${item.label}**  ·  **${item.priceText}**\n   بالضريبة: ${getAmountWithTax(item.amount).toLocaleString('en-US')}${bonus}`;
    }).join('\n\n');
    const permitsText = ITEMS.permits.map((item) =>
        `• **${item.label}** — ${item.priceText}  ·  بالضريبة ${getAmountWithTax(item.amount).toLocaleString('en-US')}`
    ).join('\n');

    return new EmbedBuilder()
        .setColor(CONFIG.THEME.PRIMARY)
        .setAuthor({ name: `${guild?.name || 'النظيم'} | المتجر`, iconURL: guild?.iconURL({ dynamic: true }) || undefined })
        .setTitle('🛍️ متجر النظيم | قائمة المنتجات')
        .setDescription('اختر القسم من الأزرار بالأسفل لاستعراض المنتجات وإكمال طلبك. جميع الأسعار موضحة قبل الضريبة وبعدها.')
        .addFields(
            { name: '👑 الرتب والبكجات', value: ranksText.slice(0, 1024) || 'لا توجد منتجات حالياً.', inline: false },
            { name: '🎟️ التصاريح الإضافية', value: permitsText.slice(0, 1024) || 'لا توجد تصاريح حالياً.', inline: false },
            { name: '💳 خطوات إتمام الطلب', value: `1. اختر المنتج المناسب.\n2. راجع السعر والهدايا والتصاريح.\n3. أكّد الطلب لتحصل على أمر التحويل في <#${CONFIG.TRANSFER_CHANNEL_ID}>.\n4. بعد وصول التحويل الصحيح، يبدأ التسليم تلقائياً.`, inline: false }
        )
        .setFooter({ text: 'AL-NADHIM • OFFICIAL STORE' });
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

    return { embeds: [embed], components: [toggleRow, actionRow, buildTicketCloseRow()] };
}

function buildOrderSummaryView(item, selectedPermits, authorId) {
    const permitsText = selectedPermits.length > 0
        ? getPermitLabelsByIds(selectedPermits).join('\n')
        : 'لا يوجد';

    const embed = new EmbedBuilder()
        .setColor(CONFIG.THEME.SECONDARY)
        .setTitle('تأكيد الطلب')
        .setDescription('راجع تفاصيل الطلب قبل فتح إمكانية الإرسال في روم التحويل:')
        .addFields(
            { name: 'المنتج', value: `${item.label} (<@&${item.roleId}>)`, inline: true },
            { name: 'السعر الصافي', value: `\`${item.priceText}\``, inline: true },
            { name: 'المبلغ بالضريبة (5%)', value: `\`${getAmountWithTax(item.amount)}\``, inline: true },
            { name: 'روم التحويل', value: `<#${CONFIG.TRANSFER_CHANNEL_ID}>`, inline: true },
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

    return { embeds: [embed], components: [row, buildTicketCloseRow()] };
}

function buildInvoiceEmbed(item, selectedPermits, orderId = null) {
    const permitsField = selectedPermits.length > 0
        ? [{ name: 'التصاريح', value: getPermitLabelsByIds(selectedPermits).join('، '), inline: false }]
        : [];

    return new EmbedBuilder()
        .setColor(CONFIG.THEME.PRIMARY)
        .setTitle(`فاتورة — ${item.label}`)
        .setDescription(`تم فتح الإرسال لك في <#${CONFIG.TRANSFER_CHANNEL_ID}>. انسخ الأمر التالي وأرسله هناك:`)
        .addFields(
            { name: 'رقم الطلب', value: `\`${orderId || 'سيتم إنشاؤه'}\``, inline: true },
            { name: 'المنتج', value: `${item.label} (<@&${item.roleId}>)`, inline: true },
            { name: 'المبلغ بالضريبة', value: `\`${getAmountWithTax(item.amount).toLocaleString()}\``, inline: true },
            { name: 'روم التحويل', value: `<#${CONFIG.TRANSFER_CHANNEL_ID}>`, inline: true },
            ...permitsField
        )
        .setFooter({ text: 'سيتم التسليم وإغلاق الإرسال تلقائياً بعد التحويل' });
}

function buildThankYouEmbed(buyerId, item, grantedPermits, transferredAmountText, failedRoles) {
    const permitsLine = grantedPermits.length > 0
        ? `\nالتصاريح المضافة: ${getPermitLabelsByIds(grantedPermits).join('، ')}`
        : '';
    const failedLine = failedRoles.length > 0
        ? `\nتنبيه: تعذر إضافة (${failedRoles.map((id) => `<@&${id}>`).join('، ')})، راجع ترتيب رتب البوت وصلاحية Manage Roles.`
        : '';

    return new EmbedBuilder()
        .setColor(CONFIG.THEME.SUCCESS)
        .setTitle('شكراً لشرائك')
        .setDescription(
            `تم استلام التحويل وتنفيذ محاولة التسليم، وإغلاق الإرسال في روم التحويل.\n` +
            `ستُغلق هذه التذكرة تلقائياً بعد **10 دقائق**.${permitsLine}${failedLine}`
        )
        .addFields(
            { name: 'المشتري', value: `<@${buyerId}>`, inline: true },
            { name: 'المنتج', value: `${item.label} (<@&${item.roleId}>)`, inline: true },
            { name: 'المبلغ المستلم', value: `\`${transferredAmountText}\``, inline: true }
        )
        .setFooter({ text: 'إغلاق التذكرة بعد 10 دقائق' });
}

async function sendPurchaseLog(guild, buyerId, item, grantedRoleIds, ticketChannel, modeLabel = 'تلقائي', details = {}) {
    const logChannel = await guild.channels.fetch(CONFIG.PURCHASE_LOG_CHANNEL_ID).catch(() => null);
    if (!logChannel) return;

    const grantedDisplay = grantedRoleIds?.length
        ? grantedRoleIds.map((id) => `<@&${id}>`).join('\n')
        : 'لا يوجد';
    const failedDisplay = details.failedRoles?.length
        ? details.failedRoles.map((id) => `<@&${id}>`).join('\n')
        : 'لا يوجد';

    const logEmbed = new EmbedBuilder()
        .setColor(CONFIG.THEME.PRIMARY)
        .setTitle('سجل شراء مكتمل')
        .addFields(
            { name: 'رقم الطلب', value: `\`${details.orderId || 'غير متوفر'}\``, inline: true },
            { name: 'المشتري', value: `<@${buyerId}> (\`${buyerId}\`)`, inline: true },
            { name: 'المنتج', value: `${item.label} (<@&${item.roleId}>)`, inline: true },
            { name: 'المبلغ المستلم', value: `\`${details.transferredAmountText || getAmountWithTax(item.amount)}\``, inline: true },
            { name: 'التصاريح/الرتب المضافة', value: grantedDisplay, inline: false },
            { name: 'رتب تعذر إضافتها', value: failedDisplay, inline: false },
            { name: 'طريقة التسليم', value: modeLabel, inline: true },
            { name: 'التذكرة', value: ticketChannel ? `\`${ticketChannel.name}\` (\`${ticketChannel.id}\`)` : 'التذكرة غير متاحة', inline: true },
            { name: 'رسالة التحويل', value: details.transferMessageId ? `\`${details.transferMessageId}\`` : 'تسليم يدوي', inline: false }
        )
        .setTimestamp();

    await logChannel.send({ embeds: [logEmbed] }).catch(console.error);
}

async function fulfillPurchase(guild, channelId, purchase, transferredAmountText, modeLabel = 'تلقائي', transferMessageId = null) {
    if (!purchase || purchase.completedAt || fulfillmentLocks.has(channelId)) return false;

    fulfillmentLocks.add(channelId);
    const processingPurchase = {
        ...purchase,
        status: 'processing',
        processingAt: Date.now(),
        transferMessageId: transferMessageId || purchase.transferMessageId || null
    };
    pendingPurchases.set(channelId, processingPurchase);
    savePurchases(pendingPurchases);

    try {
        await lockUserFromTransferChannel(guild, purchase.buyerId);

        const ticketChannel = await guild.channels.fetch(channelId).catch(() => null);
        const member = await guild.members.fetch(purchase.buyerId).catch(() => null);
        const rolesToAdd = Array.from(new Set([
            purchase.item.roleId,
            ...(purchase.selectedPermits || [])
        ]));

        const failedRoles = [];
        const grantedRoleIds = [];

        if (member) {
            for (const roleId of rolesToAdd) {
                try {
                    await member.roles.add(roleId);
                    grantedRoleIds.push(roleId);
                } catch (err) {
                    console.error(`Failed to add role ${roleId}:`, err);
                    failedRoles.push(roleId);
                }
            }
        } else {
            failedRoles.push(...rolesToAdd);
        }

        const grantedPermits = (purchase.selectedPermits || [])
            .filter((roleId) => grantedRoleIds.includes(roleId));

        const completedAt = Date.now();
        const completedPurchase = {
            ...processingPurchase,
            status: failedRoles.length ? 'completed_with_role_errors' : 'completed',
            completedAt,
            transferredAmountText,
            grantedRoleIds,
            failedRoles,
            modeLabel
        };

        pendingPurchases.set(channelId, completedPurchase);
        savePurchases(pendingPurchases);

        if (ticketChannel) {
            await ticketChannel.send({
                content: `<@${purchase.buyerId}>`,
                embeds: [buildThankYouEmbed(purchase.buyerId, purchase.item, grantedPermits, transferredAmountText, failedRoles)]
            }).catch(() => {});
        }

        await sendPurchaseLog(
            guild,
            purchase.buyerId,
            purchase.item,
            grantedRoleIds,
            ticketChannel,
            modeLabel,
            {
                orderId: purchase.orderId,
                transferredAmountText,
                failedRoles,
                transferMessageId
            }
        );

        appendPurchaseHistory({
            orderId: purchase.orderId || createOrderId(),
            buyerId: purchase.buyerId,
            guildId: guild.id,
            channelId,
            itemValue: purchase.item.value,
            itemLabel: purchase.item.label,
            netAmount: purchase.item.amount,
            transferredAmountText,
            selectedPermits: purchase.selectedPermits || [],
            grantedRoleIds,
            failedRoles,
            modeLabel,
            transferMessageId,
            completedAt,
            status: completedPurchase.status
        });

        pendingPurchaseOrderIds.set(channelId, purchase.orderId || 'غير متوفر');
        schedulePostPurchaseClose(channelId, purchase.buyerId, CONFIG.POST_PURCHASE_CLOSE_MS);
        return true;
    } catch (err) {
        console.error('Purchase fulfillment error:', err);
        const current = pendingPurchases.get(channelId) || processingPurchase;
        const reviewAt = Date.now();
        const rolesToRetry = current.failedRoles?.length
            ? current.failedRoles
            : [current.item.roleId, ...(current.selectedPermits || [])];
        const reviewPurchase = {
            ...current,
            status: 'paid_needs_review',
            paidAt: current.paidAt || reviewAt,
            completedAt: current.completedAt || reviewAt,
            failedRoles: rolesToRetry,
            lastError: String(err?.message || err)
        };
        pendingPurchases.set(channelId, reviewPurchase);
        savePurchases(pendingPurchases);

        const existingHistory = purchaseHistory.find((record) => record.orderId === reviewPurchase.orderId);
        if (existingHistory) {
            existingHistory.failedRoles = rolesToRetry;
            existingHistory.status = 'paid_needs_review';
            savePurchaseHistory();
        } else {
            appendPurchaseHistory({
                orderId: reviewPurchase.orderId || createOrderId(),
                buyerId: reviewPurchase.buyerId,
                guildId: guild.id,
                channelId,
                itemValue: reviewPurchase.item.value,
                itemLabel: reviewPurchase.item.label,
                netAmount: reviewPurchase.item.amount,
                transferredAmountText,
                selectedPermits: reviewPurchase.selectedPermits || [],
                grantedRoleIds: reviewPurchase.grantedRoleIds || [],
                failedRoles: rolesToRetry,
                modeLabel,
                transferMessageId,
                completedAt: reviewAt,
                status: 'paid_needs_review'
            });
        }

        schedulePostPurchaseClose(channelId, current.buyerId, CONFIG.POST_PURCHASE_CLOSE_MS);
        return false;
    } finally {
        fulfillmentLocks.delete(channelId);
    }
}

function isProBotMessage(message) {
    return message?.author?.id === CONFIG.PROBOT_ID ||
        message?.applicationId === CONFIG.PROBOT_ID;
}

function looksLikeProBotTransferResult(message) {
    const text = getMessageSearchText(message);
    return /Sent\s+[\d,]+\s+Credits/i.test(text) &&
        /received\s+[\d,]+\s+after\s+the\s+5%\s+tax/i.test(text);
}

async function handleProBotMessage(rawMessage) {
    if (!rawMessage) return;
    const message = rawMessage.partial ? await rawMessage.fetch().catch(() => null) : rawMessage;
    if (!message || !message.guild) return;
    if (message.channel?.id !== CONFIG.TRANSFER_CHANNEL_ID) return;
    if (!isProBotMessage(message)) return;

    const transferData = extractProBotTransferData(message);
    if (!transferData) {
        console.log(`[TRANSFER] ProBot message ${message.id} did not contain a recognized successful transfer.`);
        return;
    }

    if (processedTransferMessages.has(message.id)) return;

    const match = findMatchingTransferIntent(transferData, message);
    if (!match.candidates?.length) {
        console.warn(`[TRANSFER] ProBot message ${message.id} was not matched: ${match.error || 'unknown reason'}.`);
        return;
    }

    const eligibleMatches = [];
    for (const intent of match.candidates) {
        const purchaseEntry = Array.from(pendingPurchases.entries()).find(([, purchase]) =>
            purchase.buyerId === intent.userId &&
            !purchase.completedAt &&
            purchase.status !== 'paid_needs_review'
        );
        if (!purchaseEntry) continue;

        const [candidateChannelId, candidatePurchase] = purchaseEntry;
        if (candidatePurchase.createdAt && intent.timestamp < candidatePurchase.createdAt - 5000) continue;

        const expectedNet = candidatePurchase.item.amount;
        const expectedTaxed = getAmountWithTax(expectedNet);
        const sentMatches = transferData.sentAmount !== null &&
            (transferData.sentAmount === expectedTaxed || transferData.sentAmount === expectedNet);
        const receivedMatches = transferData.receivedAmount !== null &&
            transferData.receivedAmount === expectedNet;
        const amountMatches = transferData.receivedAmount !== null
            ? receivedMatches && (transferData.sentAmount === null || sentMatches)
            : sentMatches;

        if (amountMatches) {
            eligibleMatches.push({
                intent,
                channelId: candidateChannelId,
                purchase: candidatePurchase
            });
        }
    }

    if (eligibleMatches.length === 0) {
        console.warn(`[TRANSFER] No active order matched the payment from recent transfer commands. Message=${message.id}`);
        return;
    }

    eligibleMatches.sort((a, b) =>
        Math.abs((message.createdTimestamp || Date.now()) - a.intent.timestamp) -
        Math.abs((message.createdTimestamp || Date.now()) - b.intent.timestamp)
    );

    if (
        eligibleMatches.length > 1 &&
        Math.abs(eligibleMatches[0].intent.timestamp - eligibleMatches[1].intent.timestamp) < 5000
    ) {
        console.warn(`[TRANSFER] Ambiguous payment sender for ProBot message ${message.id}; automatic delivery was stopped.`);
        return;
    }

    const { intent, channelId, purchase } = eligibleMatches[0];
    const buyerId = intent.userId;

    processedTransferMessages.add(message.id);
    saveProcessedTransfers();
    recentTransferCommands.delete(buyerId);

    const actualReceived = transferData.receivedAmount ?? transferData.sentAmount;
    const displayAmount = `${actualReceived.toLocaleString()} Credits`;

    await fulfillPurchase(
        message.guild,
        channelId,
        purchase,
        displayAmount,
        'تلقائي',
        message.id
    );
}

async function pollTransferChannelForPendingOrders() {
    if (isScanningTransfers) return;
    const activeEntries = Array.from(pendingPurchases.entries()).filter(([, purchase]) =>
        !purchase.completedAt && purchase.status !== 'paid_needs_review'
    );
    if (activeEntries.length === 0) return;

    isScanningTransfers = true;
    try {
        const transferCh = await client.channels.fetch(CONFIG.TRANSFER_CHANNEL_ID).catch(() => null);
        if (!transferCh || !transferCh.isTextBased() || !transferCh.messages) return;

        const messages = await transferCh.messages.fetch({ limit: 50 }).catch(() => null);
        if (!messages) return;

        const ordered = Array.from(messages.values()).reverse();
        for (const msg of ordered) {
            if (!msg.author.bot) {
                rememberTransferCommand(msg);
            }
            if (isProBotMessage(msg)) {
                await handleProBotMessage(msg);
            }
        }
        cleanExpiredTransferCommands();
    } catch (err) {
        console.error('Transfer channel scan failed:', err);
    } finally {
        isScanningTransfers = false;
    }
}

async function createServiceTicket(guild, user, kind, compensationDetails = null) {
    const topicPrefix = kind === 'purchase' ? 'purchase-ticket' : 'compensation-ticket';
    const existing = guild.channels.cache.find((channel) =>
        channel.type === ChannelType.GuildText && channel.topic === `${topicPrefix}:${user.id}`
    );
    if (existing) return { channel: existing, alreadyOpen: true };

    const category = await guild.channels.fetch(CONFIG.PURCHASE_TICKET_CATEGORY_ID).catch(() => null);
    if (!category || category.type !== ChannelType.GuildCategory) {
        throw new Error('تعذر العثور على كاتجوري التذاكر. تحقق من معرّف الكاتجوري وصلاحيات البوت.');
    }

    const safeName = (user.username || 'member').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 12) || 'member';
    const channel = await guild.channels.create({
        name: `${kind === 'purchase' ? 'تذكرة-الشراء' : 'تذكرة-التعويض'}-${safeName}`.slice(0, 90),
        type: ChannelType.GuildText,
        parent: category.id,
        topic: `${topicPrefix}:${user.id}`,
        permissionOverwrites: [
            { id: guild.roles.everyone.id, deny: [PermissionFlagsBits.ViewChannel] },
            { id: user.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.AttachFiles] },
            { id: CONFIG.SALES_ROLE_ID, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.AttachFiles] },
            { id: client.user.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.ManageChannels, PermissionFlagsBits.ManageMessages] }
        ]
    });

    if (kind === 'purchase') {
        ticketOwners.set(channel.id, user.id);
        const welcome = new EmbedBuilder()
            .setColor(CONFIG.THEME.PRIMARY)
            .setTitle('🛒 تذكرة شراء | متجر النظيم')
            .setDescription('أهلاً بك! اختر القسم من القائمة بالأسفل، ثم حدد الرتبة أو التصريح المطلوب. سيقوم فريق المبيعات بمتابعة طلبك.')
            .addFields(
                { name: 'خطوات الشراء', value: '1. اختر الرتب أو التصاريح.\n2. حدد المنتج والهدايا المتاحة.\n3. راجع الفاتورة وأكد الطلب.\n4. أكمل التحويل حسب التعليمات.' },
                { name: 'تنبيه', value: 'لا ترسل بيانات الدفع أو التحويل إلا وفق التعليمات الظاهرة داخل التذكرة.' }
            )
            .setFooter({ text: 'AL-NADHIM • PURCHASE CENTER' });
        // Mention the sales role only. Do not ping the legacy, individually configured staff member or the ticket opener.
        await channel.send({ content: `<@&${CONFIG.SALES_ROLE_ID}>`, allowedMentions: { roles: [CONFIG.SALES_ROLE_ID], users: [] }, embeds: [welcome] });
        await channel.send({ embeds: [buildMainStoreEmbed(guild)], components: [buildCategoryButtons('any'), buildTicketCloseRow()] });
        startInactivityTimer(channel.id, user.id);
    } else {
        const embed = new EmbedBuilder()
            .setColor('#D69B45')
            .setTitle('⚠️ طلب تعويض | منتدى النظيم')
            .setDescription('تم استلام طلب التعويض. يرجى انتظار فريق المبيعات ومتابعة الطلب هنا.')
            .addFields(
                { name: 'صاحب الطلب', value: `<@${user.id}>`, inline: true },
                { name: 'تفاصيل المشكلة', value: compensationDetails?.reason || 'غير محدد', inline: false },
                { name: 'الدليل / رابط الإثبات', value: compensationDetails?.proof || 'لم يتم إرفاق رابط', inline: false }
            )
            .setFooter({ text: 'AL-NADHIM • COMPENSATION REQUEST' })
            .setTimestamp();
        await channel.send({ content: `<@&${CONFIG.SALES_ROLE_ID}>`, allowedMentions: { roles: [CONFIG.SALES_ROLE_ID], users: [] }, embeds: [embed], components: [buildTicketCloseRow()] });
    }
    return { channel, alreadyOpen: false };
}

function buildTicketCloseRow() {
    return new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('ticket_close').setLabel('إغلاق التذكرة').setEmoji('🔒').setStyle(ButtonStyle.Danger)
    );
}

function buildServicePanel() {
    const embed = new EmbedBuilder()
        .setColor(CONFIG.THEME.PRIMARY)
        .setTitle('✦ مركز خدمات متجر النظيم')
        .setDescription('مرحباً بك في مركز خدمات المتجر. اختر الخدمة المناسبة من الخيارات بالأسفل، وسيتم إنشاء تذكرة خاصة لمتابعة طلبك.')
        .addFields(
            { name: '🛒 شراء رتبة', value: 'استعراض الرتب والتصاريح والأسعار والهدايا المتاحة، ثم إكمال طلب الشراء مع فريق المبيعات.', inline: false },
            { name: '⚠️ طلب تعويض', value: 'تقديم طلب تعويض مع شرح المشكلة وإرفاق رابط الدليل أو الإثبات.', inline: false },
            { name: 'ملاحظات مهمة', value: '• افتح تذكرة واحدة فقط لكل طلب.\n• جهّز تفاصيل طلبك قبل البدء.\n• لا تغلق التذكرة قبل انتهاء المتابعة.' }
        )
        .setFooter({ text: 'AL-NADHIM FORUM • CUSTOMER SERVICE' });
    const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('service_open_purchase').setLabel('شراء رتبة').setEmoji('🛒').setStyle(ButtonStyle.Success),
        new ButtonBuilder().setCustomId('service_open_compensation').setLabel('طلب تعويض').setEmoji('⚠️').setStyle(ButtonStyle.Secondary)
    );
    return { embeds: [embed], components: [row] };
}

client.once('ready', async () => {
    console.log(`Logged in as ${client.user.tag} (PID: ${process.pid})`);
    console.log(`[STORE] Loaded ${pendingPurchases.size} active purchase records and ${purchaseHistory.length} history records.`);
    if (CONFIG.ADMIN_ROLE_IDS.length === 0) {
        console.warn('[STORE] No ADMIN_ROLE_IDS configured; management commands require Administrator or Manage Server permissions.');
    }

    const transferChannel = await client.channels.fetch(CONFIG.TRANSFER_CHANNEL_ID).catch(() => null);
    if (!transferChannel) {
        console.error(`[STORE] Transfer channel ${CONFIG.TRANSFER_CHANNEL_ID} is unavailable. Check the ID and bot permissions.`);
    }
    const logChannel = await client.channels.fetch(CONFIG.PURCHASE_LOG_CHANNEL_ID).catch(() => null);
    if (!logChannel) {
        console.warn(`[STORE] Purchase log channel ${CONFIG.PURCHASE_LOG_CHANNEL_ID} is unavailable.`);
    }

    for (const [channelId, purchase] of pendingPurchases.entries()) {
        startInactivityTimer(channelId, purchase.buyerId);
        const ch = await client.channels.fetch(channelId).catch(() => null);
        if (ch?.guild && !purchase.completedAt) {
            await allowUserToWriteInTransferChannel(ch.guild, purchase.buyerId);
        }
    }

    setInterval(pollTransferChannelForPendingOrders, CONFIG.POLL_INTERVAL_MS);
});

client.on('messageUpdate', async (_oldMessage, newMessage) => {
    await handleProBotMessage(newMessage);
});

client.on('messageCreate', async (message) => {
    if (!message.guild) return;

    if (!message.author.bot && message.channel.id === CONFIG.TRANSFER_CHANNEL_ID) {
        rememberTransferCommand(message);
    }


    if (message.channel.id === CONFIG.TRANSFER_CHANNEL_ID && isProBotMessage(message)) {
        await handleProBotMessage(message);
        return;
    }

    if (
        message.channel.id === CONFIG.TRANSFER_CHANNEL_ID &&
        message.author.bot &&
        !isProBotMessage(message) &&
        looksLikeProBotTransferResult(message)
    ) {
        console.warn(`[TRANSFER] Transfer-like message from unconfigured bot/app ID: author=${message.author.id}, application=${message.applicationId || 'none'}. Update PROBOT_ID if this is ProBot.`);
    }

    if (message.author.bot) return;
    if (!/^[.-]/.test(message.content)) return;
    const args = message.content.slice(1).trim().split(/ +/);
    const command = args.shift().toLowerCase();

    // أمر التسليم مخصص حصرياً لرتبة المبيعات.
    if (command === 'تسليم') {
        if (!isSalesStaff(message.member)) return message.reply({ content: 'هذا الأمر مخصص لرتبة مسؤولي المبيعات فقط.' });
    } else if (message.author.id !== CONFIG.BOT_OWNER_ID) {
        return message.reply({ content: 'هذا الأمر مخصص فقط لمالك البوت.' });
    }

    if (command === 'تذكرة_شراء') {
        await message.channel.send(buildServicePanel());
        return message.reply({ content: 'تم نشر لوحة خدمات المتجر بنجاح.' });
    }

    if (command === 'شراء' || command === 'تحويل') {
        if (!storeSettings.enabled && !isStoreAdmin(message.member)) return message.reply({ embeds: [new EmbedBuilder().setColor('#A87935').setTitle('المتجر متوقف مؤقتاً').setDescription('نعتذر، عمليات الشراء متوقفة حالياً. يرجى المحاولة لاحقاً.')] });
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
            components: [buildCategoryButtons(message.author.id), buildTicketCloseRow()]
        });
    }

    if (command === 'طلب') {
        const purchase = pendingPurchases.get(message.channel.id);
        if (!purchase) {
            return message.reply({ content: 'لا يوجد طلب في هذه التذكرة.' });
        }

        const permitsInfo = purchase.selectedPermits?.length
            ? getPermitLabelsByIds(purchase.selectedPermits).join('، ')
            : 'لا يوجد';
        const stateLabel = purchase.completedAt
            ? (purchase.failedRoles?.length ? 'مكتمل مع تعذر إضافة بعض الرتب' : 'مكتمل')
            : purchase.status === 'paid_needs_review'
                ? 'مدفوع ويحتاج مراجعة الإدارة'
                : purchase.status === 'processing'
                    ? 'جارٍ تنفيذ التسليم'
                    : 'بانتظار التحويل';

        await message.reply({
            embeds: [
                new EmbedBuilder()
                    .setColor(CONFIG.THEME.SECONDARY)
                    .setTitle('حالة الطلب')
                    .addFields(
                        { name: 'رقم الطلب', value: `\`${purchase.orderId || 'قديم'}\``, inline: true },
                        { name: 'الحالة', value: stateLabel, inline: true },
                        { name: 'المشتري', value: `<@${purchase.buyerId}>`, inline: true },
                        { name: 'المنتج', value: purchase.item.label, inline: true },
                        { name: 'المبلغ المطلوب بعد الضريبة', value: `\`${getAmountWithTax(purchase.item.amount).toLocaleString()}\``, inline: true },
                        { name: 'المبلغ المستلم', value: `\`${purchase.transferredAmountText || 'لم يتم الاستلام'}\``, inline: true },
                        { name: 'روم التحويل', value: `<#${CONFIG.TRANSFER_CHANNEL_ID}>`, inline: true },
                        { name: 'التصاريح المختارة', value: permitsInfo, inline: false }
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
        if (purchase.completedAt || purchase.status === 'paid_needs_review' || purchase.status === 'processing') {
            return message.reply({ content: 'لا يمكن إلغاء طلب تم استلام دفعه أو بدأ تسليمه. تواصل مع الإدارة.' });
        }
        const recentTransfer = recentTransferCommands.get(purchase.buyerId);
        if (recentTransfer && (!purchase.createdAt || recentTransfer.timestamp >= purchase.createdAt - 5000)) {
            return message.reply({ content: 'تم رصد أمر تحويل حديث لك. انتظر نتيجة برو بوت قبل إلغاء الطلب حتى لا تضيع عملية دفعك.' });
        }

        clearTicketTimer(message.channel.id);
        pendingPurchases.delete(message.channel.id);
        savePurchases(pendingPurchases);
        await lockUserFromTransferChannel(message.guild, purchase.buyerId);

        await message.reply({ content: `تم إلغاء طلب **${purchase.item.label}** وإغلاق الإرسال عنك في روم التحويل.` });
    }

    if (command === 'فحص') {
        if (!isStoreAdmin(message.member)) {
            return message.reply({ content: 'هذا الأمر مخصص للإدارة فقط.' });
        }

        await pollTransferChannelForPendingOrders();

        const active = Array.from(pendingPurchases.entries());
        if (active.length === 0) {
            return message.reply({ content: 'لا توجد طلبات مسجلة حالياً.' });
        }

        const lines = active.slice(0, 20).map(([channelId, purchase]) => {
            const stateLabel = purchase.completedAt
                ? (purchase.failedRoles?.length ? 'مكتمل مع أخطاء رتب' : 'مكتمل')
                : purchase.status === 'paid_needs_review'
                    ? 'مدفوع ويحتاج مراجعة'
                    : 'بانتظار التحويل';
            return `• <#${channelId}> — <@${purchase.buyerId}> — **${purchase.item.label}** — ${stateLabel} — \`${purchase.orderId || 'قديم'}\``;
        });

        await message.reply({
            embeds: [
                new EmbedBuilder()
                    .setColor(CONFIG.THEME.SECONDARY)
                    .setTitle(`الطلبات المسجلة (${active.length})`)
                    .setDescription(lines.join('\n'))
                    .setFooter({ text: active.length > 20 ? 'تم عرض أول 20 طلباً فقط' : 'سجل الطلبات الحالي' })
            ]
        });
    }

    if (command === 'تسليم') {

        const targetChannelId = args[0] || message.channel.id;
        const purchase = pendingPurchases.get(targetChannelId);
        if (!purchase) {
            return message.reply({ content: `لا يوجد طلب مسجل للتذكرة \`${targetChannelId}\`.` });
        }
        if (purchase.completedAt) {
            return message.reply({ content: 'هذا الطلب مسجل كمكتمل بالفعل. استخدم أمر إعادة التسليم لمعالجة الرتب التي تعذر إضافتها.' });
        }

        const delivered = await fulfillPurchase(
            message.guild,
            targetChannelId,
            purchase,
            `${getAmountWithTax(purchase.item.amount).toLocaleString()} Credits`,
            `يدوي عبر ${message.author.tag}`
        );
        if (delivered) {
            await message.reply({ content: `تم تنفيذ التسليم اليدوي للطلب \`${purchase.orderId || targetChannelId}\`.` });
        } else {
            await message.reply({ content: 'تعذر إكمال التسليم. راجع سجل تشغيل البوت.' });
        }
    }

    if (command === 'إعادة_تسليم' || command === 'اعادة_تسليم') {
        if (!isStoreAdmin(message.member)) {
            return message.reply({ content: 'هذا الأمر مخصص للإدارة فقط.' });
        }

        const targetChannelId = args[0] || message.channel.id;
        const purchase = pendingPurchases.get(targetChannelId);
        if (!purchase || !purchase.completedAt || !Array.isArray(purchase.failedRoles) || purchase.failedRoles.length === 0) {
            return message.reply({ content: 'لا توجد رتب فاشلة تحتاج إلى إعادة تسليم لهذا الطلب.' });
        }

        const member = await message.guild.members.fetch(purchase.buyerId).catch(() => null);
        if (!member) {
            return message.reply({ content: 'تعذر العثور على المشتري داخل السيرفر.' });
        }

        const stillFailed = [];
        const newlyGranted = [];
        for (const roleId of purchase.failedRoles) {
            try {
                await member.roles.add(roleId);
                newlyGranted.push(roleId);
            } catch (err) {
                console.error(`Retry role delivery failed for ${roleId}:`, err);
                stillFailed.push(roleId);
            }
        }

        purchase.failedRoles = stillFailed;
        purchase.grantedRoleIds = Array.from(new Set([...(purchase.grantedRoleIds || []), ...newlyGranted]));
        purchase.status = stillFailed.length ? 'completed_with_role_errors' : 'completed';
        pendingPurchases.set(targetChannelId, purchase);
        savePurchases(pendingPurchases);

        const historyRecord = purchaseHistory.find((record) => record.orderId === purchase.orderId);
        if (historyRecord) {
            historyRecord.failedRoles = stillFailed;
            historyRecord.grantedRoleIds = purchase.grantedRoleIds;
            historyRecord.status = purchase.status;
            savePurchaseHistory();
        }

        await message.reply({
            content: `تمت إعادة محاولة إضافة ${newlyGranted.length} رتبة. ${stillFailed.length ? `ما زال يتعذر إضافة: ${stillFailed.map((id) => `<@&${id}>`).join('، ')}` : 'اكتملت جميع الرتب بنجاح.'}`
        });
    }

    if (command === 'مشترياتي') {
        const records = purchaseHistory
            .filter((record) => record.buyerId === message.author.id)
            .slice(-10)
            .reverse();

        if (records.length === 0) {
            return message.reply({ content: 'لا توجد عمليات شراء مكتملة مسجلة لك حتى الآن.' });
        }

        const lines = records.map((record) => {
            const date = new Date(record.completedAt).toLocaleDateString('ar-SA');
            return `• **${record.itemLabel}** — \`${record.transferredAmountText}\` — ${date} — \`${record.orderId}\``;
        });

        return message.reply({
            embeds: [
                new EmbedBuilder()
                    .setColor(CONFIG.THEME.SECONDARY)
                    .setTitle('آخر مشترياتك')
                    .setDescription(lines.join('\n'))
            ]
        });
    }

    if (command === 'احصائيات' || command === 'إحصائيات') {
        if (!isStoreAdmin(message.member)) {
            return message.reply({ content: 'هذا الأمر مخصص للإدارة فقط.' });
        }

        const guildRecords = purchaseHistory.filter((record) => record.guildId === message.guild.id);
        const totalRevenue = guildRecords.reduce((sum, record) => sum + (Number(record.netAmount) || 0), 0);
        const uniqueBuyers = new Set(guildRecords.map((record) => record.buyerId)).size;
        const failedDeliveries = guildRecords.filter((record) => record.failedRoles?.length).length;
        const recent = guildRecords.filter((record) => Date.now() - record.completedAt <= 30 * 24 * 60 * 60 * 1000);

        return message.reply({
            embeds: [
                new EmbedBuilder()
                    .setColor(CONFIG.THEME.SECONDARY)
                    .setTitle('إحصائيات المتجر')
                    .addFields(
                        { name: 'إجمالي عمليات الشراء', value: `\`${guildRecords.length}\``, inline: true },
                        { name: 'عمليات آخر 30 يوم', value: `\`${recent.length}\``, inline: true },
                        { name: 'عدد المشترين', value: `\`${uniqueBuyers}\``, inline: true },
                        { name: 'إجمالي المبيعات الصافي', value: `\`${totalRevenue.toLocaleString()}\` Credits`, inline: true },
                        { name: 'عمليات تحتاج مراجعة رتب', value: `\`${failedDeliveries}\``, inline: true }
                    )
                    .setFooter({ text: 'الإحصائيات مبنية على سجل المشتريات المحفوظ محلياً' })
            ]
        });
    }

    if (['مساعدة', 'اوامر', 'أوامر'].includes(command)) {
        const help = new EmbedBuilder()
            .setColor('#B8A27A')
            .setAuthor({ name: `${message.guild.name} • STORE SYSTEM`, iconURL: message.guild.iconURL({ dynamic: true }) || undefined })
            .setTitle('دليل أوامر متجر النظيم')
            .setDescription('نظام إدارة وشراء موحّد. استخدم الأمر كما هو موضح، والأوامر الإدارية لا تعمل إلا مع الصلاحية المعتمدة.')
            .addFields(
                { name: '🛒 أوامر الأعضاء', value: '`.تذكرة_شراء` — فتح تذكرة شراء (للمالك فقط).\n`-شراء` — فتح واجهة المتجر واختيار المنتج.\n`-طلب` — عرض تفاصيل الطلب الحالي وحالة الدفع.\n`-إلغاء` — إلغاء طلب غير مدفوع.\n`-مشترياتي` — عرض آخر 10 مشتريات مسجلة.\n`-اوامر` — عرض هذا الدليل.', inline: false },
                { name: '🧾 متابعة الطلبات • الإدارة', value: '`-فحص` — مراجعة الطلبات المفتوحة وحالاتها.\n`-تسليم [ID التذكرة]` — تنفيذ تسليم يدوي (لرتبة المبيعات فقط).\n`-إعادة_تسليم [ID التذكرة]` — إعادة محاولة منح الرتب التي فشل تسليمها.\n`-احصائيات` — ملخص المبيعات والمشترين والعمليات.', inline: false },
                { name: '⚙️ إدارة المتجر • الإدارة', value: '`-المنتجات` — عرض المنتجات والأسعار الحالية ومعرّفاتها.\n`-تعديل_سعر [معرّف المنتج] [السعر الصافي]` — تحديث سعر منتج وحفظه.\n`-حالة_المتجر` — معرفة حالة استقبال الطلبات.\n`-حالة_المتجر تشغيل` — فتح استقبال الطلبات.\n`-حالة_المتجر إيقاف` — إيقاف الشراء مؤقتاً مع إبقاء الطلبات القائمة.', inline: false },
                { name: '📌 أمثلة الاستخدام', value: '```text\n-تعديل_سعر rank_malik 130000000\n-تعديل_سعر perm_wraps 15000000\n-حالة_المتجر إيقاف\n-حالة_المتجر تشغيل\n-تسليم 123456789012345678\n```', inline: false },
                { name: 'ملاحظات مهمة', value: 'السعر في أمر التعديل هو المبلغ الصافي قبل ضريبة برو بوت. يحسب النظام مبلغ التحويل المطلوب تلقائياً. لا تغيّر معرّفات المنتجات أو الرتب من ملفات البيانات يدوياً.', inline: false }
            )
            .setFooter({ text: 'AL-NADHIM • OFFICIAL STORE SYSTEM' })
            .setTimestamp();
        return message.reply({ embeds: [help] });
    }

    if (command === 'المنتجات') {
        if (!isStoreAdmin(message.member)) return message.reply({ content: 'هذا الأمر مخصص للإدارة فقط.' });
        const fields = [
            { name: 'الرتب', value: ITEMS.ranks.map((x) => `**${x.label}**\nالمعرّف: \`${x.value}\` • الصافي: \`${x.amount.toLocaleString()}\` • مع الضريبة: \`${getAmountWithTax(x.amount).toLocaleString()}\``).join('\n\n') || 'لا توجد منتجات.' },
            { name: 'التصاريح', value: ITEMS.permits.map((x) => `**${x.label}**\nالمعرّف: \`${x.value}\` • الصافي: \`${x.amount.toLocaleString()}\` • مع الضريبة: \`${getAmountWithTax(x.amount).toLocaleString()}\``).join('\n\n') || 'لا توجد منتجات.' }
        ];
        return message.reply({ embeds: [new EmbedBuilder().setColor('#B8A27A').setTitle('كتالوج المتجر').setDescription(`حالة المتجر: **${storeSettings.enabled ? 'يستقبل الطلبات' : 'متوقف مؤقتاً'}**`).addFields(fields).setFooter({ text: 'تُستخدم الأسعار الصافية ويُحسب مبلغ الضريبة تلقائياً.' })] });
    }

    if (command === 'تعديل_سعر') {
        if (!isStoreAdmin(message.member)) return message.reply({ content: 'هذا الأمر مخصص للإدارة فقط.' });
        const [productKey, rawAmount] = args;
        const amount = Number(String(rawAmount || '').replace(/,/g, ''));
        const item = ALL_ITEMS.find((x) => x.value === productKey);
        if (!item || !Number.isSafeInteger(amount) || amount < 1 || amount > 2_000_000_000) {
            return message.reply({ content: 'الاستخدام الصحيح: `-تعديل_سعر [معرّف المنتج] [السعر الصافي]`\nمثال: `-تعديل_سعر rank_malik 130000000`\nاستخدم `-المنتجات` لمعرفة معرّفات المنتجات.' });
        }
        item.amount = amount;
        item.priceText = amount >= 1_000_000 ? `${(amount / 1_000_000).toLocaleString('en-US')}m` : amount.toLocaleString('en-US');
        const catalog = Object.fromEntries(ALL_ITEMS.map((x) => [x.value, { amount: x.amount, priceText: x.priceText }]));
        if (!writeJsonFile(CATALOG_FILE, catalog)) return message.reply({ content: 'تعذر حفظ السعر. لم يتم تأكيد التعديل.' });
        return message.reply({ embeds: [new EmbedBuilder().setColor('#3A9D75').setTitle('تم تحديث سعر المنتج').setDescription(`المنتج: **${item.label}**\nالسعر الصافي: \`${amount.toLocaleString()}\`\nالمبلغ المطلوب مع ضريبة 5%: \`${getAmountWithTax(amount).toLocaleString()}\``).setFooter({ text: `Product: ${item.value}` }).setTimestamp()] });
    }

    if (command === 'حالة_المتجر') {
        if (!isStoreAdmin(message.member)) return message.reply({ content: 'هذا الأمر مخصص للإدارة فقط.' });
        const mode = (args[0] || '').toLowerCase();
        if (['تشغيل', 'فتح', 'on'].includes(mode)) storeSettings.enabled = true;
        else if (['إيقاف', 'ايقاف', 'اغلاق', 'إغلاق', 'off'].includes(mode)) storeSettings.enabled = false;
        else return message.reply({ embeds: [new EmbedBuilder().setColor('#B8A27A').setTitle('حالة المتجر').setDescription(`الحالة الحالية: **${storeSettings.enabled ? 'يستقبل الطلبات' : 'متوقف مؤقتاً'}**\n\nللتغيير استخدم ` + '`-حالة_المتجر تشغيل`' + ' أو ' + '`-حالة_المتجر إيقاف`' + '.')] });
        if (!writeJsonFile(SETTINGS_FILE, storeSettings)) return message.reply({ content: 'تعذر حفظ حالة المتجر.' });
        return message.reply({ embeds: [new EmbedBuilder().setColor(storeSettings.enabled ? '#3A9D75' : '#A87935').setTitle(storeSettings.enabled ? 'تم فتح المتجر' : 'تم إيقاف المتجر مؤقتاً').setDescription(storeSettings.enabled ? 'يمكن للأعضاء بدء طلبات شراء جديدة.' : 'تم إيقاف الطلبات الجديدة، ولن تتأثر الطلبات القائمة.').setTimestamp()] });
    }

});

client.on('interactionCreate', async (interaction) => {
    if (interaction.isButton() && interaction.customId.startsWith('purchase_rating_')) {
        const parts = interaction.customId.split('_');
        const rating = Number(parts[3]);
        const orderId = parts.slice(4).join('_');
        if (!Number.isInteger(rating) || rating < 1 || rating > 5) return interaction.reply({ content: 'تعذر تسجيل التقييم.', ephemeral: true });
        const duplicate = purchaseRatings.find((entry) => entry.orderId === orderId && entry.userId === interaction.user.id);
        if (duplicate) return interaction.reply({ content: 'سبق أن قيّمت عملية الشراء هذه، شكراً لك.', ephemeral: true });
        purchaseRatings.push({ orderId, userId: interaction.user.id, rating, createdAt: Date.now() });
        writeJsonFile(RATINGS_FILE, purchaseRatings);
        return interaction.update({ content: `شكراً لك! تم تسجيل تقييمك: ${'⭐'.repeat(rating)}`, embeds: [], components: [] });
    }
    if (!interaction.guild) return;
    try {
        if (interaction.isModalSubmit() && interaction.customId === 'compensation_request_modal') {
            const reason = interaction.fields.getTextInputValue('comp_reason').trim();
            const proof = interaction.fields.getTextInputValue('comp_proof').trim();
            const result = await createServiceTicket(interaction.guild, interaction.user, 'compensation', { reason, proof });
            return interaction.reply({ content: result.alreadyOpen ? `لديك تذكرة تعويض مفتوحة بالفعل: ${result.channel}` : `تم إنشاء طلب التعويض بنجاح: ${result.channel}`, ephemeral: true });
        }

        if (interaction.isButton()) {
            const parts = interaction.customId.split('_');
            const action = parts[0];
            const authorId = parts[parts.length - 1];

            if (interaction.customId === 'service_open_purchase') {
                const result = await createServiceTicket(interaction.guild, interaction.user, 'purchase');
                return interaction.reply({ content: result.alreadyOpen ? `لديك تذكرة مفتوحة بالفعل: ${result.channel}` : `تم فتح تذكرة الشراء: ${result.channel}`, ephemeral: true });
            }
            if (interaction.customId === 'service_open_compensation') {
                const modal = new ModalBuilder().setCustomId('compensation_request_modal').setTitle('تقديم طلب تعويض');
                const reason = new TextInputBuilder().setCustomId('comp_reason').setLabel('اشرح سبب طلب التعويض').setStyle(TextInputStyle.Paragraph).setMinLength(10).setMaxLength(1000).setRequired(true).setPlaceholder('اكتب تفاصيل المشكلة بوضوح...');
                const proof = new TextInputBuilder().setCustomId('comp_proof').setLabel('رابط الدليل أو الإثبات (اختياري)').setStyle(TextInputStyle.Short).setMaxLength(500).setRequired(false).setPlaceholder('ضع رابط صورة أو فيديو إن وجد');
                modal.addComponents(new ActionRowBuilder().addComponents(reason), new ActionRowBuilder().addComponents(proof));
                return interaction.showModal(modal);
            }
            if (interaction.customId === 'ticket_close') {
                const ownerId = interaction.channel.topic?.split(':')[1];
                if (interaction.user.id !== ownerId && !isSalesStaff(interaction.member) && !isStoreAdmin(interaction.member)) {
                    return interaction.reply({ content: 'لا تملك صلاحية إغلاق هذه التذكرة.', ephemeral: true });
                }
                await interaction.reply({ content: 'سيتم إغلاق التذكرة خلال 5 ثوانٍ.' });
                setTimeout(() => interaction.channel.delete('Ticket closed by authorized user').catch(console.error), 5000);
                return;
            }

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
                    components: [buildCategoryButtons(interaction.user.id), buildTicketCloseRow()]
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
                    .setColor(CONFIG.THEME.PRIMARY)
                    .setTitle(category === 'ranks' ? '👑 الرتب والبكجات المتاحة' : '🎟️ التصاريح المتاحة')
                    .setDescription('اختر منتجاً من القائمة. ستظهر لك صفحة مراجعة تتضمن السعر والهدايا قبل تأكيد الطلب.\n\n' +
                        selectedList.map((item, idx) => {
                            const taxed = getAmountWithTax(item.amount).toLocaleString('en-US');
                            const extra = item.perkSummary ? `\n   🎁 ${item.perkSummary}` : '';
                            return `**${String(idx + 1).padStart(2, '0')} | ${item.label}**\nالسعر: **${item.priceText}**  ·  بعد الضريبة: **${taxed}**${extra}`;
                        }).join('\n\n'))
                    .setFooter({ text: 'اختر من القائمة بالأسفل للمتابعة' });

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
                    components: [menuRow, navRow, buildTicketCloseRow()]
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
                const fallbackItem = ALL_ITEMS.find((item) => item.value === itemValue);

                const item = staged?.item || fallbackItem;
                const selectedPermits = staged?.selectedPermits || (fallbackItem?.autoPermits || []);
                if (!item) {
                    return interaction.reply({ content: 'تعذر العثور على المنتج المحدد. أعد فتح قائمة الشراء.', ephemeral: true });
                }

                const existingInChannel = pendingPurchases.get(interaction.channel.id);
                if (existingInChannel) {
                    return interaction.reply({ content: 'يوجد طلب مسجل في هذه التذكرة. استخدم `-طلب` لمراجعة حالته، وافتح تذكرة جديدة لأي عملية شراء أخرى.', ephemeral: true });
                }

                const otherChannelId = hasActivePurchaseInOtherChannel(interaction.user.id, interaction.channel.id);
                if (otherChannelId) {
                    return interaction.reply({ content: `لديك طلب شراء قائم بالفعل في <#${otherChannelId}>.`, ephemeral: true });
                }

                if (item.chooseCount > 0 && selectedPermits.length !== item.chooseCount) {
                    return interaction.reply({ content: `يجب اختيار ${item.chooseCount} تصاريح بالضبط قبل تأكيد الطلب.`, ephemeral: true });
                }

                pendingConfirmations.delete(confirmKey);
                const orderId = createOrderId();

                await allowUserToWriteInTransferChannel(interaction.guild, interaction.user.id);

                await interaction.update({
                    content: null,
                    embeds: [buildInvoiceEmbed(item, selectedPermits, orderId)],
                    components: []
                });

                ticketOwners.set(interaction.channel.id, interaction.user.id);
                startInactivityTimer(interaction.channel.id, interaction.user.id);

                pendingPurchases.set(interaction.channel.id, {
                    orderId,
                    buyerId: interaction.user.id,
                    item,
                    selectedPermits,
                    status: 'pending_payment',
                    createdAt: Date.now()
                });
                savePurchases(pendingPurchases);

                await interaction.channel.send({
                    content: `رقم الطلب: \`${orderId}\`\n${formatTransferCommand(item.amount)}`
                }).catch(console.error);
            }
        }

        if (interaction.isStringSelectMenu()) {
            const parts = interaction.customId.split('_');
            const prefix = parts[0];
            const authorId = parts[parts.length - 1];

            if (authorId !== 'any' && interaction.user.id !== authorId) {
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
        if (interaction.isRepliable() && !interaction.replied && !interaction.deferred) {
            await interaction.reply({
                content: 'حدث خطأ أثناء تنفيذ العملية. حاول مرة أخرى أو تواصل مع الإدارة.',
                ephemeral: true
            }).catch(() => {});
        }
    }
});

client.on('error', (err) => console.error('Discord client error:', err));
process.on('unhandledRejection', (err) => console.error('Unhandled promise rejection:', err));

client.login(CONFIG.TOKEN);
