const yearLabel = document.querySelector('#yearLabel');
const historyFiles = document.querySelector('#historyFiles');
const importButton = document.querySelector('#importButton');
const importStatus = document.querySelector('#importStatus');
const prevYear = document.querySelector('#prevYear');
const nextYear = document.querySelector('#nextYear');
const importedRecords = [];
let year = 2024;

prevYear.addEventListener('click', () => moveYear(-1));
nextYear.addEventListener('click', () => moveYear(1));
historyFiles.addEventListener('change', importHistoryFiles);
importButton.addEventListener('click', () => historyFiles.click());

function moveYear(direction) {
  const years = [...new Set(importedRecords.map(record => record.date.getUTCFullYear()))].sort((a, b) => a - b);
  const index = years.indexOf(year);
  const next = years[index + direction];
  if (next !== undefined) setYear(next);
}

function setYear(value) {
  year = value;
  yearLabel.textContent = String(year);
  document.querySelector('.eyebrow-year').textContent = String(year);
  document.querySelector('.hero-sub').textContent = `把 ${year} 年，收藏成一段只屬於你的聲音記憶。`;
  document.querySelector('.record-label b').textContent = String(year).slice(-2);
  document.querySelector('#overviewYear').textContent = String(year);
  const years = [...new Set(importedRecords.map(record => record.date.getUTCFullYear()))].sort((a, b) => a - b);
  prevYear.disabled = years.indexOf(year) <= 0;
  nextYear.disabled = years.indexOf(year) === -1 || years.indexOf(year) >= years.length - 1;
  renderYear();
}

async function importHistoryFiles(event) {
  const files = [...(event.target.files || [])];
  if (!files.length) return;
  importStatus.textContent = '正在本機讀取檔案…資料不會離開這台裝置。';
  try {
    const parsedFiles = [];
    for (const file of files) {
      if (/\.zip$/i.test(file.name)) {
        parsedFiles.push(...await readSpotifyZip(file));
      } else if (/\.json$/i.test(file.name)) {
        try { parsedFiles.push(JSON.parse(await file.text())); }
        catch { throw new Error(`JSON 格式無法讀取：${file.name}。請重新下載 Spotify Extended Streaming History 匯出檔。`); }
      } else {
        throw new Error(`不支援這種檔案：${file.name}。請選擇 Spotify Extended Streaming History ZIP 或 JSON。`);
      }
    }
    const rows = parsedFiles.flatMap(file => collectEntries(file));
    const records = rows.map(normalizeRecord).filter(Boolean);
    if (!records.length) throw new Error('找不到可辨識的歌曲紀錄，請選擇 Spotify Extended Streaming History JSON 檔。');
    importedRecords.splice(0, importedRecords.length, ...records);
    const years = [...new Set(importedRecords.map(record => record.date.getUTCFullYear()))].sort((a, b) => a - b);
    setYear(years[years.length - 1]);
    const timestamps = records.map(record => record.date.getTime());
    const coverageStart = new Date(Math.min(...timestamps));
    const coverageEnd = new Date(Math.max(...timestamps));
    importStatus.textContent = `已在本機讀取 ${files.length} 個檔案、${records.length.toLocaleString()} 筆播放紀錄（${formatUTCDate(coverageStart)} 至 ${formatUTCDate(coverageEnd)}）。資料未上傳，關閉或重新整理頁面後即清除。`;
  } catch (error) {
    importStatus.textContent = error instanceof SyntaxError
      ? '無法讀取這個檔案。請選擇 Spotify Extended Streaming History ZIP 或 JSON。'
      : error.message;
  } finally {
    historyFiles.value = '';
  }
}

async function readSpotifyZip(file) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const minOffset = Math.max(0, bytes.length - 65557);
  let eocd = -1;
  for (let offset = bytes.length - 22; offset >= minOffset; offset--) {
    if (view.getUint32(offset, true) === 0x06054b50) { eocd = offset; break; }
  }
  if (eocd < 0) throw new Error('ZIP 檔格式無法辨識。');
  const count = view.getUint16(eocd + 10, true);
  let cursor = view.getUint32(eocd + 16, true);
  const jsonFiles = [];
  let expandedBytes = 0;
  for (let index = 0; index < count; index++) {
    if (view.getUint32(cursor, true) !== 0x02014b50) throw new Error('ZIP 內的檔案目錄格式有誤。');
    const flags = view.getUint16(cursor + 8, true);
    const method = view.getUint16(cursor + 10, true);
    const compressedSize = view.getUint32(cursor + 20, true);
    const uncompressedSize = view.getUint32(cursor + 24, true);
    const nameLength = view.getUint16(cursor + 28, true);
    const extraLength = view.getUint16(cursor + 30, true);
    const commentLength = view.getUint16(cursor + 32, true);
    const localOffset = view.getUint32(cursor + 42, true);
    const name = new TextDecoder().decode(bytes.subarray(cursor + 46, cursor + 46 + nameLength));
    cursor += 46 + nameLength + extraLength + commentLength;
    const lowerName = name.toLowerCase();
    if (!lowerName.endsWith('.json') || lowerName.includes('video')) continue;
    if (flags & 1) throw new Error('ZIP 內含加密檔案，無法在本機網頁讀取。');
    expandedBytes += uncompressedSize;
    if (expandedBytes > 150 * 1024 * 1024) throw new Error('ZIP 解壓後超過 150 MB，為保護裝置暫不匯入。');
    if (view.getUint32(localOffset, true) !== 0x04034b50) throw new Error('ZIP 內的檔案資料格式有誤。');
    const localNameLength = view.getUint16(localOffset + 26, true);
    const localExtraLength = view.getUint16(localOffset + 28, true);
    const dataOffset = localOffset + 30 + localNameLength + localExtraLength;
    const compressed = bytes.subarray(dataOffset, dataOffset + compressedSize);
    let content;
    if (method === 0) content = compressed;
    else if (method === 8) {
      if (typeof DecompressionStream === 'undefined') {
        throw new Error('目前瀏覽器無法解壓縮 ZIP。請改用最新版 Chrome 或 Edge，或先解壓 ZIP 後選擇其中的音訊 JSON 檔。');
      }
      try {
        const stream = new Blob([compressed]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
        content = new Uint8Array(await new Response(stream).arrayBuffer());
      } catch {
        throw new Error(`ZIP 內檔案解壓失敗：${name}。請重新下載匯出檔，或先解壓後匯入音訊 JSON。`);
      }
    } else throw new Error(`瀏覽器不支援 ZIP 壓縮方式 ${method}。請先解壓 ZIP，再匯入其中的音訊 JSON 檔。`);
    try { jsonFiles.push(JSON.parse(new TextDecoder().decode(content))); }
    catch { throw new Error(`ZIP 內的 JSON 格式有誤：${name}`); }
  }
  if (!jsonFiles.length) throw new Error('ZIP 中找不到可讀取的 JSON 聆聽紀錄。');
  return jsonFiles;
}

function collectEntries(value, rows = []) {
  if (Array.isArray(value)) {
    for (const item of value) collectEntries(item, rows);
    return rows;
  }
  if (!value || typeof value !== 'object') return rows;
  const hasTrack = firstValue(value, 'master_metadata_track_name', 'track_name', 'trackName', 'track');
  const hasArtist = firstValue(value, 'master_metadata_album_artist_name', 'artist_name', 'artistName', 'artist', 'artists');
  const hasDate = firstValue(value, 'ts', 'endTime', 'played_at', 'timestamp', 'date');
  if (hasTrack && hasArtist && hasDate) {
    rows.push(value);
    return rows;
  }
  for (const child of Object.values(value)) collectEntries(child, rows);
  return rows;
}

function firstValue(object, ...keys) {
  for (const key of keys) if (object[key] !== undefined && object[key] !== null && object[key] !== '') return object[key];
  return null;
}

function normalizeRecord(row) {
  const rawDate = firstValue(row, 'ts', 'endTime', 'played_at', 'timestamp', 'date');
  let date;
  if (typeof rawDate === 'number') date = new Date(rawDate < 1e12 ? rawDate * 1000 : rawDate);
  else if (typeof rawDate === 'string' && /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(rawDate)) date = new Date(`${rawDate.replace(' ', 'T')}Z`);
  else date = new Date(rawDate);
  if (!Number.isFinite(date.getTime())) return null;

  let artist = firstValue(row, 'master_metadata_album_artist_name', 'artist_name', 'artistName', 'artist', 'artists');
  if (Array.isArray(artist)) artist = artist.map(item => typeof item === 'string' ? item : item?.name).filter(Boolean).join(', ');
  else if (artist && typeof artist === 'object') artist = artist.name || artist.artist_name;
  const track = firstValue(row, 'master_metadata_track_name', 'track_name', 'trackName', 'track');
  const title = typeof track === 'object' ? (track?.name || track?.title) : track;
  if (!artist || !title) return null;

  const rawMs = firstValue(row, 'ms_played', 'msPlayed', 'duration_ms', 'durationMs');
  const ms = rawMs === null ? Number(row.duration) * 1000 : Number(rawMs);
  if (!Number.isFinite(ms) || ms <= 0) return null;
  return { date, artist: String(artist), track: String(title), ms };
}

function renderYear() {
  const rows = importedRecords.filter(record => record.date.getUTCFullYear() === year);
  const artistMap = new Map();
  const trackMap = new Map();
  const months = Array(12).fill(0);
  const hours = Array(24).fill(0);
  const weekdays = Array(7).fill(0);
  let totalMs = 0;
  for (const record of rows) {
    totalMs += record.ms;
    months[record.date.getUTCMonth()] += record.ms;
    hours[record.date.getUTCHours()]++;
    weekdays[record.date.getUTCDay()]++;
    const artist = artistMap.get(record.artist) || { name: record.artist, ms: 0, plays: 0 };
    artist.ms += record.ms;
    artist.plays++;
    artistMap.set(record.artist, artist);
    const key = `${record.artist}\u0000${record.track}`;
    const track = trackMap.get(key) || { artist: record.artist, title: record.track, ms: 0, plays: 0 };
    track.ms += record.ms;
    track.plays++;
    trackMap.set(key, track);
  }
  const artists = [...artistMap.values()].sort((a, b) => b.ms - a.ms);
  const tracks = [...trackMap.values()].sort((a, b) => b.plays - a.plays || b.ms - a.ms);
  const totalMinutes = Math.round(totalMs / 60000);
  const favoriteArtist = artists[0];
  const frequentSongs = tracks.filter(track => track.plays > 10).length;

  document.querySelector('#minutesValue').innerHTML = `${totalMinutes.toLocaleString()}<span class="stat-unit">分鐘</span>`;
  document.querySelector('#artistsValue').innerHTML = `${artists.length.toLocaleString()}<span class="stat-unit">位</span>`;
  document.querySelector('#songsValue').innerHTML = `${tracks.length.toLocaleString()}<span class="stat-unit">首</span>`;
  document.querySelector('#minutesFoot').textContent = `相當於 ${(totalMinutes / 1440).toFixed(1)} 天`;
  document.querySelector('#artistsFoot').textContent = '依匯入紀錄統計';
  document.querySelector('#songsFoot').textContent = `${frequentSongs} 首歌播放超過 10 次`;
  document.querySelector('#chartTotal').innerHTML = `${totalMinutes.toLocaleString()} <small>分鐘</small>`;
  document.querySelector('#chartAverage').textContent = `平均 ${Math.round(totalMinutes / 12).toLocaleString()} 分鐘`;
  renderArtistSummary(favoriteArtist, artists);
  renderTracks(tracks);
  renderMonthlyChart(months);
  renderListeningMoment(hours, weekdays);
  document.querySelector('#chartInsight').innerHTML = favoriteArtist
    ? `<strong>${escapeHtml(monthName(months.indexOf(Math.max(...months)) + 1))}是你最常聽音樂的月份。</strong>共聽了 ${Math.round(Math.max(...months) / 60000).toLocaleString()} 分鐘。`
    : '<strong>這一年還沒有可顯示的音樂紀錄。</strong>';
}

function renderArtistSummary(favorite, artists) {
  const name = document.querySelector('#topArtistName');
  if (!favorite) {
    name.textContent = '尚無資料';
    document.querySelector('#topArtistMinutes').innerHTML = '0 <i>分鐘</i>';
    document.querySelector('#topArtistPlays').innerHTML = '0 <i>次</i>';
    document.querySelector('.ranking-card').innerHTML = '<div class="ranking-head"><span>TOP ARTISTS</span><span>聆聽時間 / 播放次數</span></div><p>所選年度沒有歌曲紀錄。</p>';
    return;
  }
  name.textContent = favorite.name;
  document.querySelector('#topArtistMinutes').innerHTML = `${Math.round(favorite.ms / 60000).toLocaleString()} <i>分鐘</i>`;
  document.querySelector('#topArtistPlays').innerHTML = `${favorite.plays.toLocaleString()} <i>次</i>`;
  const maxMinutes = favorite.ms || 1;
  const ranking = artists.slice(0, 10).map((artist, index) => `<div class="artist-row ${index === 0 ? 'featured' : ''}"><span class="rank">${String(index + 1).padStart(2, '0')}</span><div class="artist-meta"><strong>${escapeHtml(artist.name)}</strong><small>播放紀錄</small></div><div class="rank-bar"><i style="--w:${Math.max(2, artist.ms / maxMinutes * 100)}%"></i></div><span class="artist-stats"><b>${Math.round(artist.ms / 60000).toLocaleString()} <small>min</small></b><b>${artist.plays.toLocaleString()} <small>次</small></b></span></div>`).join('');
  document.querySelector('.ranking-card').innerHTML = `<div class="ranking-head"><span>TOP ARTISTS</span><span>聆聽時間 / 播放次數</span></div>${ranking}<div class="genre-note"><span class="genre-swatch"></span><span>年度藝人</span><strong>${artists.length.toLocaleString()} 位</strong><span class="genre-spark">✳</span></div>`;
}

function renderTracks(tracks) {
  const list = document.querySelector('.track-list');
  const rows = tracks.slice(0, 20).map((track, index) => `<div class="track-row"><span class="track-number">${String(index + 1).padStart(2, '0')}</span><div class="track-title"><span class="cover cover-${['one','two','three','four','five'][index % 5]}">${escapeHtml(track.title.slice(0, 1))}</span><strong>${escapeHtml(track.title)}</strong></div><span class="track-artist">${escapeHtml(track.artist)}</span><span class="track-plays">${track.plays.toLocaleString()} <small>次</small></span><span class="track-duration">${formatDuration(track.ms)}</span></div>`).join('');
  list.innerHTML = `<div class="track-head"><span>#</span><span>歌曲</span><span>藝人</span><span>播放次數</span><span>收聽時間</span></div>${rows || '<p class="empty-state">所選年度沒有歌曲紀錄。</p>'}`;
}

function renderMonthlyChart(months) {
  const max = Math.max(1, ...months);
  const hasData = months.some(value => value > 0);
  const maxMinutes = Math.ceil(max / 60000 / 500) * 500 || 500;
  const axisLabels = [...document.querySelectorAll('.y-labels span')];
  axisLabels.forEach((label, index) => {
    label.textContent = Math.round(maxMinutes * (1 - index / (axisLabels.length - 1))).toLocaleString();
  });
  const points = months.map((ms, index) => ({ x: index * (1000 / 11), y: 205 - ms / max * 165 }));
  document.querySelector('.chart-svg').setAttribute('aria-label', `${year} 年每月聆聽時間折線圖。${months.map((ms, index) => `${index + 1} 月 ${Math.round(ms / 60000).toLocaleString()} 分鐘`).join('、')}`);
  const line = `M${points.map(point => `${point.x.toFixed(1)},${point.y.toFixed(1)}`).join(' L')}`;
  document.querySelector('.chart-line').setAttribute('d', line);
  document.querySelector('.chart-area').setAttribute('d', `${line} L1000,240 L0,240 Z`);
  const peakIndex = hasData ? months.indexOf(max) : 0;
  const peak = points[peakIndex];
  const marker = document.querySelector('.chart-point');
  marker.style.display = hasData ? '' : 'none';
  marker.setAttribute('cx', peak.x.toFixed(1));
  marker.setAttribute('cy', peak.y.toFixed(1));
  const tooltip = document.querySelector('#chartTooltip');
  tooltip.hidden = !hasData;
  tooltip.style.left = `${Math.min(78, Math.max(2, peakIndex / 11 * 100))}%`;
  tooltip.querySelector('small').textContent = `${String(peakIndex + 1).padStart(2, '0')} / ${monthName(peakIndex + 1).toUpperCase()}`;
  tooltip.querySelector('strong').innerHTML = `${Math.round(max / 60000).toLocaleString()} <i>分鐘</i>`;
  tooltip.querySelector('span').textContent = '年度高峰 ✦';
}

function renderListeningMoment(hours, weekdays) {
  const hour = hours.indexOf(Math.max(...hours));
  const weekday = weekdays.indexOf(Math.max(...weekdays));
  const days = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
  document.querySelector('.quote-strip strong').textContent = `是${days[weekday]}的${hour} 點。`;
}

function formatDuration(ms) {
  const minutes = Math.round(ms / 60000);
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return hours ? `${hours} 小時 ${rest} 分` : `${rest} 分鐘`;
}

function formatUTCDate(date) {
  return date.toISOString().slice(0, 10);
}

function monthName(month) {
  return ['一月', '二月', '三月', '四月', '五月', '六月', '七月', '八月', '九月', '十月', '十一月', '十二月'][month - 1] || '';
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
}

document.querySelector('#shareBtn').addEventListener('click', async () => {
  const button = document.querySelector('#shareBtn');
  const original = button.innerHTML;
  try {
    await navigator.clipboard.writeText(window.location.href);
    button.innerHTML = '<span>✓</span> 已複製網頁連結';
    document.querySelector('#toast').textContent = '只複製網頁連結；你的聆聽紀錄不會一起分享。';
  } catch {
    document.querySelector('#toast').textContent = '可以從瀏覽器網址列複製網頁連結；匯入資料不會被分享。';
  }
  const toast = document.querySelector('#toast');
  toast.classList.add('show');
  window.setTimeout(() => { toast.classList.remove('show'); button.innerHTML = original; }, 2600);
});

document.querySelectorAll('.nav-links a').forEach(link => link.addEventListener('click', () => {
  document.querySelectorAll('.nav-links a').forEach(item => item.classList.remove('active'));
  link.classList.add('active');
}));
