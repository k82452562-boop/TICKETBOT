const {
  Client, GatewayIntentBits, EmbedBuilder, ActionRowBuilder, ButtonBuilder,
  ButtonStyle, ActivityType
} = require('discord.js');
const {
  joinVoiceChannel, createAudioPlayer, createAudioResource,
  AudioPlayerStatus, NoSubscriberBehavior, StreamType
} = require('@discordjs/voice');
const ytdl = require('youtube-dl-exec');
const ffmpegPath = require('ffmpeg-static');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const OWNER_ID = '391638472022163456';
const PREFIX = '-';
const POLL_MS = 60_000;
const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildVoiceStates,
    GatewayIntentBits.GuildMessages, GatewayIntentBits.MessageContent]
});

const states = new Map();
const panels = new Map();

function stateFor(guildId) {
  if (!states.has(guildId)) {
    const player = createAudioPlayer({ behaviors: { noSubscriber: NoSubscriberBehavior.Pause } });
    const state = {
    queue: [], current: null, player,
    connection: null, textChannel: null, panel: null,
    volume: 0.7, speed: 1, offset: 0, startedAt: 0,
    pausedAt: 0, paused: false, repeat: 'off', channelSource: null,
    seen: new Set(), poller: null, childYt: null, childFfmpeg: null
    };
    player.on(AudioPlayerStatus.Idle, () => {
      if (state.current) playNext(guildId).catch(console.error);
    });
    player.on('error', error => {
      console.error('Audio player:', error.message);
      if (state.current) playNext(guildId).catch(console.error);
    });
    states.set(guildId, state);
  }
  return states.get(guildId);
}
function ownerOnly(message) { return message.author.id === OWNER_ID; }
function isUrl(s) { try { const u = new URL(s); return ['http:','https:'].includes(u.protocol); } catch { return false; } }
function clean(s) { return String(s || '').replace(/[\u0000-\u001f]/g,'').slice(0,180); }
function fmt(sec) {
  if (!Number.isFinite(sec) || sec < 0) return 'مباشر / غير معروف';
  const n = Math.floor(sec), h = Math.floor(n/3600), m = Math.floor(n%3600/60), s=n%60;
  return h ? `${h}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}` : `${m}:${String(s).padStart(2,'0')}`;
}
function elapsed(st) {
  if (!st.current) return 0;
  return st.offset + (st.paused ? 0 : Math.max(0, (Date.now()-st.startedAt)/1000) * st.speed);
}
function makeEmbed(st) {
  const cur = st.current;
  const e = new EmbedBuilder().setColor(0x3186c8).setTitle('🎵 مشغل الموسيقى الخاص')
    .setDescription(cur ? `**[${clean(cur.title)}](${cur.url})**\n${cur.uploader ? `القناة: ${clean(cur.uploader)}\n` : ''}المدة: ${fmt(cur.duration)}\nالتقدم: ${fmt(elapsed(st))} / ${fmt(cur.duration)}` : 'لا يوجد مقطع يعمل حالياً.')
    .addFields(
      { name: 'الصوت', value: `${Math.round(st.volume*100)}%`, inline: true },
      { name: 'السرعة', value: `${st.speed.toFixed(2)}x`, inline: true },
      { name: 'التكرار', value: st.repeat === 'one' ? 'المقطع' : st.repeat === 'all' ? 'القائمة' : 'إيقاف', inline: true },
      { name: 'التالي', value: st.queue.length ? st.queue.slice(0,5).map((x,i)=>`${i+1}. ${clean(x.title)}`).join('\n').slice(0,1000) : 'القائمة فارغة', inline: false }
    ).setFooter({ text: `التحكم محصور بالمالك • ${OWNER_ID}` });
  return e;
}
function panelRows(st) {
  const row1 = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('music_prev').setEmoji('⏮️').setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId(st.paused ? 'music_resume':'music_pause').setEmoji(st.paused?'▶️':'⏸️').setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId('music_skip').setEmoji('⏭️').setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId('music_stop').setEmoji('⏹️').setStyle(ButtonStyle.Danger),
    new ButtonBuilder().setCustomId('music_repeat').setEmoji('🔁').setStyle(ButtonStyle.Secondary)
  );
  const row2 = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('music_vol_down').setLabel('الصوت −').setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId('music_vol_up').setLabel('الصوت +').setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId('music_speed_down').setLabel('السرعة −').setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId('music_speed_up').setLabel('السرعة +').setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId('music_queue').setLabel('القائمة').setStyle(ButtonStyle.Secondary)
  );
  return [row1,row2];
}
async function updatePanel(st) {
  if (!st.panel) return;
  await st.panel.edit({ embeds:[makeEmbed(st)], components:panelRows(st) }).catch(()=>{});
}
function stopProcesses(st) {
  for (const p of [st.childYt,st.childFfmpeg]) if (p && !p.killed) p.kill('SIGKILL');
  st.childYt=null; st.childFfmpeg=null;
}
function stopPlayback(st) {
  stopProcesses(st);
  st.player.stop(true);
  st.current=null; st.offset=0; st.paused=false; st.startedAt=0;
}
function normalizeChannelUrl(url) {
  const u = new URL(url);
  if (u.hostname.includes('youtube.com') && !u.pathname.endsWith('/videos')) u.pathname = u.pathname.replace(/\/$/,'') + '/videos';
  return u.toString();
}
async function getInfo(url) {
  const info = await ytdl(url, {
    dumpSingleJson: true, noWarnings: true, noCheckCertificates: true,
    skipDownload: true, noPlaylist: true, socketTimeout: 20
  });
  return { title: info.title || 'مقطع بدون عنوان', url: info.webpage_url || url,
    duration: Number(info.duration)||0, uploader: info.uploader || info.channel || '',
    thumbnail: info.thumbnail || null, id: info.id || url };
}
async function getChannelVideos(url) {
  const result = await ytdl(normalizeChannelUrl(url), {
    dumpSingleJson:true, flatPlaylist:true, playlistEnd:30, noWarnings:true,
    noCheckCertificates:true, skipDownload:true, socketTimeout:25
  });
  const entries = (result.entries || []).filter(x=>x && (x.url || x.id));
  return entries.map(x=>({
    title:x.title || 'فيديو بدون عنوان',
    url:x.url && String(x.url).startsWith('http') ? x.url : `https://www.youtube.com/watch?v=${x.id}`,
    duration:Number(x.duration)||0, uploader:x.uploader || result.uploader || '',
    id:x.id || x.url
  })).filter(x=>x.url);
}
function launchStream(st, item, seek=0) {
  stopProcesses(st);
  st.current=item;
  st.offset=Math.max(0,seek);
  st.startedAt=Date.now();
  st.paused=false;

  // youtube-dl-exec expects yt-dlp flags as an object, not an argv array.
  const flags = {
    noWarnings: true,
    noProgress: true,
    noPlaylist: true,
    format: 'bestaudio/best',
    output: '-',
    ...(seek > 0 ? { downloadSections: `*${Math.floor(seek)}-` } : {})
  };
  const yt = ytdl.exec(item.url, flags, {
    stdio: ['ignore', 'pipe', 'pipe']
  });

  const ffArgs = [
    '-hide_banner', '-loglevel', 'error',
    '-i', 'pipe:0'
  ];
  if (st.speed !== 1) ffArgs.push('-af', `atempo=${st.speed}`);
  ffArgs.push('-f', 's16le', '-ar', '48000', '-ac', '2', 'pipe:1');

  const ff = spawn(ffmpegPath, ffArgs, { stdio: ['pipe', 'pipe', 'pipe'] });
  st.childYt=yt;
  st.childFfmpeg=ff;

  yt.stdout.pipe(ff.stdin);
  const resource = createAudioResource(ff.stdout, {
    inputType: StreamType.Raw,
    inlineVolume: true
  });
  resource.volume.setVolume(st.volume);
  st.player.play(resource);

  let ytError = '';
  let ffError = '';
  yt.stderr.on('data', data => {
    ytError += data.toString();
    if (ytError.length > 5000) ytError = ytError.slice(-5000);
  });
  ff.stderr.on('data', data => {
    ffError += data.toString();
    if (ffError.length > 5000) ffError = ffError.slice(-5000);
  });

  yt.on('error', error => {
    console.error('yt-dlp spawn error:', error);
    st.textChannel?.send(`تعذر تشغيل YouTube: ${clean(error.message)}`).catch(()=>{});
  });
  yt.on('close', code => {
    if (code && st.current?.url === item.url) {
      console.error('yt-dlp exited:', code, ytError);
      st.textChannel?.send(`فشل استخراج صوت المقطع (yt-dlp، رمز ${code}).\n${clean(ytError || 'لا توجد تفاصيل من yt-dlp.')}`).catch(()=>{});
    }
  });
  ff.on('error', error => {
    console.error('ffmpeg spawn error:', error);
    st.textChannel?.send(`تعذر تشغيل FFmpeg: ${clean(error.message)}`).catch(()=>{});
  });
  ff.on('close', code => {
    if (code && st.current?.url === item.url) {
      console.error('ffmpeg exited:', code, ffError);
      if (ffError) st.textChannel?.send(`تعذر تحويل الصوت (FFmpeg، رمز ${code}).\n${clean(ffError)}`).catch(()=>{});
    }
  });
  updatePanel(st);
}
async function playNext(guildId) {
  const st=stateFor(guildId);
  if (st.repeat==='one' && st.current) return launchStream(st,st.current,0);
  if (st.repeat==='all' && st.current) st.queue.push(st.current);
  const next=st.queue.shift();
  if (!next) {
    st.current=null; stopProcesses(st); await updatePanel(st); return;
  }
  try { launchStream(st,next,0); } catch(e) {
    console.error(e); await st.textChannel?.send(`تعذر تشغيل المقطع: ${clean(e.message || String(e))}`).catch(()=>{});
    playNext(guildId);
  }
}
async function ensureVoice(message, st) {
  const vc=message.member?.voice?.channel;
  if (!vc) throw new Error('ادخل قناة صوتية أولاً.');
  if (st.connection && st.connection.joinConfig.channelId !== vc.id) {
    throw new Error('البوت متصل بقناة صوتية أخرى. استخدم -خروج أولاً.');
  }
  if (!st.connection) {
    st.connection=joinVoiceChannel({channelId:vc.id,guildId:message.guild.id,
      adapterCreator:message.guild.voiceAdapterCreator,selfDeaf:false});
    st.connection.subscribe(st.player);
  }
  st.textChannel=message.channel;
}
async function addSearch(st, query) {
  const results=await ytdl(query,{dumpSingleJson:true,noWarnings:true,skipDownload:true,
    flatPlaylist:true,playlistEnd:1,defaultSearch:'ytsearch1',socketTimeout:25});
  const item=results.entries?.[0] || results;
  if (!item || !(item.webpage_url || item.url || item.id)) throw new Error('ما لقيت نتيجة.');
  return {title:item.title||'مقطع بدون عنوان',
    url:item.webpage_url || item.url || `https://www.youtube.com/watch?v=${item.id}`,
    duration:Number(item.duration)||0,uploader:item.uploader||item.channel||'',id:item.id};
}
async function postPanel(channel, st) {
  const msg=await channel.send({embeds:[makeEmbed(st)],components:panelRows(st)});
  st.panel=msg;
  panels.set(msg.id,st);
}
function startChannelPolling(guildId, st) {
  if (st.poller) clearInterval(st.poller);
  st.poller=setInterval(async()=>{
    if (!st.channelSource) return;
    try {
      const videos=await getChannelVideos(st.channelSource);
      const fresh=videos.reverse().filter(v=>!st.seen.has(v.id));
      for (const v of fresh) { st.seen.add(v.id); st.queue.push(v); }
      if (st.seen.size>500) st.seen=new Set(Array.from(st.seen).slice(-250));
      if (!st.current && st.queue.length) playNext(guildId);
      await updatePanel(st);
    } catch(e) { console.error('Channel poll:',e.message); }
  },POLL_MS);
}
client.on('messageCreate',async message=>{
  if (message.author.bot || !message.guild || !message.content.startsWith(PREFIX)) return;
  if (!ownerOnly(message)) return;
  const raw=message.content.slice(PREFIX.length).trim();
  if (!raw) return;
  const [cmd,...parts]=raw.split(/\s+/); const arg=parts.join(' ').trim();
  const st=stateFor(message.guild.id);
  try {
    if (cmd==='ش') {
      if (!arg) return message.reply('استخدم: `-ش اسم أغنية` أو `-ش رابط يوتيوب` أو `-ش رابط قناة`');
      await ensureVoice(message,st);
      if (isUrl(arg) && /youtube\.com\/(@|channel\/|c\/|user\/)/i.test(arg)) {
        st.channelSource=arg; st.seen=new Set(); st.queue=[];
        const videos=await getChannelVideos(arg);
        for (const v of videos.reverse()) { if (!st.seen.has(v.id)) {st.seen.add(v.id);st.queue.push(v);} }
        if (!st.queue.length) throw new Error('ما حصلت فيديوهات في القناة.');
        if (st.current) stopPlayback(st);
        await playNext(message.guild.id);
        startChannelPolling(message.guild.id,st);
      } else {
        const item=isUrl(arg) ? await getInfo(arg) : await addSearch(st,arg);
        st.channelSource=null; if (st.poller) {clearInterval(st.poller);st.poller=null;}
        st.queue.push(item);
        if (!st.current) await playNext(message.guild.id);
      }
      if (!st.panel) await postPanel(message.channel,st); else await updatePanel(st);
      return;
    }
    if (cmd==='تخطي') { st.player.stop(); return; }
    if (cmd==='ايقاف') { stopPlayback(st); st.queue=[]; st.channelSource=null; if(st.poller)clearInterval(st.poller); st.poller=null; return updatePanel(st); }
    if (cmd==='خروج') { stopPlayback(st); st.queue=[]; st.connection?.destroy(); st.connection=null; if(st.poller)clearInterval(st.poller);st.poller=null;st.channelSource=null; return updatePanel(st); }
    if (cmd==='قائمة') return message.reply(st.queue.length ? st.queue.map((x,i)=>`${i+1}. ${x.title}`).join('\n').slice(0,1900) : 'القائمة فارغة.');
    if (cmd==='صوت') { const n=Number(arg); if(!Number.isFinite(n)||n<0||n>200) return message.reply('حدد الصوت من 0 إلى 200.'); st.volume=n/100; updatePanel(st); return message.reply(`تم ضبط الصوت إلى ${n}%.`); }
    if (cmd==='سرعة') { const n=Number(arg); if(!Number.isFinite(n)||n<0.5||n>2) return message.reply('السرعة المتاحة من 0.5 إلى 2.'); st.speed=n; if(st.current)launchStream(st,st.current,elapsed(st)); return updatePanel(st); }
    if (cmd==='تقديم' || cmd==='ترجيع') { const n=Math.max(0,Number(arg)||10); if(!st.current)return; const target=cmd==='تقديم'?elapsed(st)+n:Math.max(0,elapsed(st)-n); launchStream(st,st.current,target); return; }
    if (cmd==='استكمال') { if(st.paused){st.player.unpause();st.startedAt=Date.now();st.paused=false;return updatePanel(st);} }
    if (cmd==='مؤقت') { st.player.pause();st.paused=true;st.pausedAt=Date.now();return updatePanel(st); }
    if (cmd==='تكرار') { st.repeat=st.repeat==='off'?'one':st.repeat==='one'?'all':'off'; return updatePanel(st); }
    if (cmd==='لوحة') return postPanel(message.channel,st);
    if (cmd==='اوامر' || cmd==='أوامر') return message.reply('`-ش اسم/رابط` تشغيل • `-تخطي` • `-مؤقت` • `-استكمال` • `-تقديم 10` • `-ترجيع 10` • `-صوت 70` • `-سرعة 1.25` • `-تكرار` • `-قائمة` • `-ايقاف` • `-خروج` • `-لوحة`');
  } catch(e) { console.error(e); return message.reply(`تعذر تنفيذ الأمر: ${e.message}`).catch(()=>{}); }
});
client.on('interactionCreate',async interaction=>{
  if (!interaction.isButton()) return;
  if (interaction.user.id!==OWNER_ID) return interaction.reply({content:'هذا التحكم مخصص لمالك البوت فقط.',ephemeral:true});
  const st=Array.from(states.values()).find(x=>x.panel?.id===interaction.message.id);
  if (!st) return interaction.reply({content:'لوحة التحكم غير مرتبطة بجلسة حالية.',ephemeral:true});
  await interaction.deferUpdate().catch(()=>{});
  switch(interaction.customId) {
    case 'music_pause': st.player.pause();st.paused=true;break;
    case 'music_resume': st.player.unpause();st.paused=false;st.startedAt=Date.now();break;
    case 'music_skip': st.player.stop();break;
    case 'music_stop': stopPlayback(st);st.queue=[];st.channelSource=null;if(st.poller)clearInterval(st.poller);st.poller=null;break;
    case 'music_repeat': st.repeat=st.repeat==='off'?'one':st.repeat==='one'?'all':'off';break;
    case 'music_vol_down': st.volume=Math.max(0,st.volume-0.1);break;
    case 'music_vol_up': st.volume=Math.min(2,st.volume+0.1);break;
    case 'music_speed_down': st.speed=Math.max(0.5,+(st.speed-0.1).toFixed(2));if(st.current)launchStream(st,st.current,elapsed(st));break;
    case 'music_speed_up': st.speed=Math.min(2,+(st.speed+0.1).toFixed(2));if(st.current)launchStream(st,st.current,elapsed(st));break;
    case 'music_prev': if(st.current){st.queue.unshift(st.current);st.player.stop();}break;
    case 'music_queue': await interaction.followUp({content:st.queue.length?st.queue.slice(0,15).map((x,i)=>`${i+1}. ${x.title}`).join('\n'):'القائمة فارغة.',ephemeral:true}).catch(()=>{});break;
  }
  const resource=st.player.state.resource;
  if(resource?.volume) resource.volume.setVolume(st.volume);
  await updatePanel(st);
});
client.on('ready',()=>{console.log(`Music bot ready: ${client.user.tag}`);client.user.setActivity('بوت اغاني ريان العم',{type:ActivityType.Listening});});
client.on('error',console.error);
client.login(process.env.TOKEN);
