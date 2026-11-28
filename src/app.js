import { LIMITS, uid, track, session, clip, clamp, endTime, snapTime, splitClip, encodeWav, validateProject } from './model.js';
import { AudioEngine, makeDemo } from './audio.js';
const $ = (s) => document.querySelector(s), engine = new AudioEngine();
const esc = (s) => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let state = session(), selected = null, selectedTrack = state.tracks[0].id, armed = null, cursor = 0, px = 48, snap = true, loop = false, dirty = false, busy = false, recording = null, recordPending = false, undo = [], redo = [], replaceAction = null;
const db = (v) => v === 0 ? '−∞' : (20 * Math.log10(v)).toFixed(1).replace('-', '−');
const format = (t) => `${String(Math.floor(t / 60)).padStart(2, '0')}:${(t % 60).toFixed(3).padStart(6, '0')}`;
const notice = (message) => { $('#notice').textContent = message; };
function touch() { dirty = true; $('#save-state').textContent = 'LOCAL SESSION · UNSAVED CHANGES'; }
function checkpoint() { undo.push(JSON.stringify(state)); if (undo.length > 60)
    undo.shift(); redo = []; touch(); }
function stopped() { engine.stop(); cursor = clamp(engine.anchor, 0, LIMITS.duration); $('#play').innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5 20 12 8 19Z" fill="currentColor"/></svg>'; $('#play').setAttribute('aria-label', 'Play'); $('#transport-status').textContent = 'STOPPED'; }
function edit(fn) { if (busy || recording || recordPending)
    return; stopped(); checkpoint(); fn(); render(); }
function sourceDuration(c) { return engine.sources.get(c.sourceId)?.duration || c.duration + c.offset; }
function selectedClip() { return state.clips.find(c => c.id === selected); }
function demo() { makeDemo(engine); state = session(); state.name = 'Evening furniture'; state.tracks = ['Soft rhythm', 'Low end', 'Felt notes', 'Room tone'].map((name, i) => track(name, i)); const [a, b, c, d] = state.tracks; state.tracks[2].pan = -0.18; state.tracks[3].pan = 0.25; state.tracks[3].gain = .65; state.clips = [clip('demo-rhythm', a.id, 'Soft rhythm · take 01', 10), { ...clip('demo-rhythm', a.id, 'Soft rhythm · take 02', 10, 10), offset: 10 }, clip('demo-bass', b.id, 'Low end', 20), clip('demo-keys', c.id, 'Felt notes · A', 8.75, 1.25), { ...clip('demo-keys', c.id, 'Felt notes · B', 7.5, 11.25), offset: 10 }, clip('demo-air', d.id, 'Room tone', 20)]; selected = state.clips[2].id; selectedTrack = b.id; dirty = false; render(); }
function render() {
    $('#session-name').value = state.name;
    $('#bpm').value = String(state.bpm);
    $('#master').value = String(state.master);
    $('#master-value').innerHTML = `${db(state.master)} <small>dB</small>`;
    $('#counts').textContent = `${state.tracks.length} tracks · ${state.clips.length} clips`;
    $('#undo').disabled = !undo.length || busy;
    $('#redo').disabled = !redo.length || busy;
    for (const x of ['split', 'duplicate', 'delete'])
        $('#' + x).disabled = !selectedClip() || busy;
    const seconds = Math.min(LIMITS.duration + 2, Math.max(24, Math.ceil((endTime(state) + 2) / 5) * 5));
    $('#timeline').style.width = `${225 + seconds * px}px`;
    $('#timeline').style.setProperty('--beat', `${px * 60 / state.bpm}px`);
    $('#ruler').setAttribute('aria-valuemax', String(seconds));
    $('#ruler').innerHTML = Array.from({ length: Math.ceil(seconds / 2) }, (_, i) => `<div class="tick" style="left:${i * 2 * px}px">${String(i * 2).padStart(2, '0')}<span>s</span></div>`).join('');
    $('#lanes').innerHTML = state.tracks.map((t, i) => `<div class="lane" data-track="${t.id}" style="--color:${t.color}"><div class="track-head ${selectedTrack === t.id ? 'selected' : ''}"><div class="track-top"><span class="track-num">${String(i + 1).padStart(2, '0')}</span><button class="track-name" data-action="select-track" data-id="${t.id}" title="Select ${esc(t.name)}">${esc(t.name)}</button></div><div class="track-bottom"><button data-action="arm" data-id="${t.id}" class="${armed === t.id ? 'armed' : ''}" aria-label="Arm ${esc(t.name)} for recording" aria-pressed="${armed === t.id}">●</button><button data-action="mute" data-id="${t.id}" aria-label="Mute ${esc(t.name)}" aria-pressed="${t.mute}">M</button><button data-action="solo" data-id="${t.id}" aria-label="Solo ${esc(t.name)}" aria-pressed="${t.solo}">S</button><small>${armed === t.id ? 'MIC · ARMED' : 'AUDIO · STEREO OUT'}</small></div></div><div class="lane-body" data-track="${t.id}">${state.clips.filter(c => c.trackId === t.id).map(c => `<button class="clip ${selected === c.id ? 'selected' : ''}" data-clip="${c.id}" style="left:${c.start * px}px;width:${Math.max(10, c.duration * px)}px" aria-label="Clip ${esc(c.name)} at ${c.start.toFixed(2)} seconds"><span class="clip-title">${esc(c.name)}</span><canvas data-wave="${c.id}"></canvas><span class="handle left" data-trim="left"></span><span class="handle right" data-trim="right"></span></button>`).join('')}</div></div>`).join('');
    $('#mixer-channels').innerHTML = state.tracks.map((t, i) => `<div class="channel" style="--color:${t.color}"><div class="channel-title"><span>${esc(t.name)}</span><small>${String(i + 1).padStart(2, '0')}</small></div><label>GAIN <span>${db(t.gain)} dB</span><input type="range" min="0" max="1.5" step="0.01" value="${t.gain}" data-mix="gain" data-id="${t.id}" aria-label="${esc(t.name)} gain"></label><label class="pan">PAN <span>${t.pan === 0 ? 'C' : Math.abs(Math.round(t.pan * 100)) + (t.pan < 0 ? ' L' : ' R')}</span><input type="range" min="-1" max="1" step="0.01" value="${t.pan}" data-mix="pan" data-id="${t.id}" aria-label="${esc(t.name)} pan"></label></div>`).join('');
    renderInspector();
    drawWaves();
    updatePosition();
}
function renderInspector() {
    const c = selectedClip();
    if (!c) {
        $('#inspector').innerHTML = '<div class="empty-inspector">Give an idea<br>some space.<small>Select a clip to edit its position, source trim, gain, and fades.</small></div>';
        $('#selection-summary').textContent = 'Select a clip to shape it.';
        return;
    }
    const t = state.tracks.find(t => t.id === c.trackId);
    $('#selection-summary').textContent = `${c.name} · ${c.duration.toFixed(2)} s · ${t.name}`;
    $('#inspector').innerHTML = `<div class="clip-chip" style="--color:${t.color}"><i></i>${esc(t.name)}</div><p class="source-meta">${(engine.sources.get(c.sourceId)?.sampleRate / 1000).toFixed(1)} kHz source · ${sourceDuration(c).toFixed(2)} s</p><form id="clip-form"><div class="fields"><label class="wide">CLIP NAME<input id="clip-name" maxlength="100" value="${esc(c.name)}" required></label><label>POSITION · S<input id="clip-start" type="number" step="any" min="0" max="${LIMITS.duration - c.duration}" value="${c.start}" required></label><label>LENGTH · S<input id="clip-duration" type="number" step="any" min="0.01" max="${sourceDuration(c)}" value="${c.duration}" required></label><label>SOURCE IN · S<input id="clip-offset" type="number" step="any" min="0" max="${sourceDuration(c)}" value="${c.offset}" required></label><label>CLIP GAIN<input id="clip-gain" type="number" step="any" min="0" max="2" value="${c.gain}" required></label><label>FADE IN · S<input id="clip-in" type="number" step="any" min="0" max="${c.duration / 2}" value="${c.fadeIn}" required></label><label>FADE OUT · S<input id="clip-out" type="number" step="any" min="0" max="${c.duration / 2}" value="${c.fadeOut}" required></label><label class="wide">MOVE TO TRACK<select id="clip-track">${state.tracks.map(t => `<option value="${t.id}" ${t.id === c.trackId ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}</select></label></div><button id="apply" type="submit">Apply clip changes</button></form>`;
    $('#clip-form').onsubmit = e => { e.preventDefault(); const values = { name: $('#clip-name').value.trim(), start: Number($('#clip-start').value), duration: Number($('#clip-duration').value), offset: Number($('#clip-offset').value), gain: Number($('#clip-gain').value), fadeIn: Number($('#clip-in').value), fadeOut: Number($('#clip-out').value), trackId: $('#clip-track').value }; if (!values.name || values.offset + values.duration > sourceDuration(c) + .005 || values.start + values.duration > LIMITS.duration || values.fadeIn > values.duration / 2 || values.fadeOut > values.duration / 2) {
        notice('Trim and fades must fit inside the source and clip.');
        return;
    } edit(() => { Object.assign(c, values); selectedTrack = c.trackId; }); notice('Clip updated. Your source audio is unchanged.'); };
}
function drawWaves() { document.querySelectorAll('[data-wave]').forEach(canvas => { const c = state.clips.find(c => c.id === canvas.dataset.wave), buffer = engine.sources.get(c.sourceId); if (!buffer)
    return; const w = Math.max(8, Math.min(2400, Math.round(c.duration * px))), h = 40; canvas.width = w; canvas.height = h; const ctx = canvas.getContext('2d'), data = buffer.getChannelData(0); ctx.strokeStyle = state.tracks.find(t => t.id === c.trackId).color; ctx.globalAlpha = .8; ctx.lineWidth = 1; ctx.beginPath(); for (let x = 0; x < w; x += 2) {
    const at = Math.floor((c.offset + x / w * c.duration) * buffer.sampleRate), step = Math.max(1, Math.floor(c.duration * buffer.sampleRate / w));
    let peak = 0;
    for (let j = at; j < Math.min(data.length, at + step); j += Math.max(1, Math.floor(step / 12)))
        peak = Math.max(peak, Math.abs(data[j]));
    const amp = Math.max(.6, Math.min(18, peak * 42));
    ctx.moveTo(x, h / 2 - amp);
    ctx.lineTo(x, h / 2 + amp);
} ctx.stroke(); }); }
function updatePosition() { const time = engine.playing ? engine.position() : cursor; $('#time').textContent = format(time); $('#playhead').style.left = `${225 + time * px}px`; $('#ruler').setAttribute('aria-valuenow', time.toFixed(2)); }
async function play() { if (busy || recording || recordPending)
    return; if (engine.playing) {
    stopped();
    updatePosition();
    return;
} if (!state.clips.length) {
    notice('Import audio or record a take first.');
    return;
} try {
    if (cursor >= endTime(state))
        cursor = 0;
    await engine.play(state, cursor);
    if (!engine.playing)
        return;
    $('#play').innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h4v14H7zM15 5h4v14h-4z" fill="currentColor"/></svg>';
    $('#play').setAttribute('aria-label', 'Pause');
    $('#transport-status').textContent = 'PLAYING';
}
catch (e) {
    notice('Playback unavailable: ' + e.message);
} }
function seek(time) { if (recording || recordPending || busy)
    return; stopped(); cursor = clamp(time, 0, LIMITS.duration); engine.anchor = cursor; updatePosition(); }
function split() { const c = selectedClip(); if (!c)
    return; const at = engine.playing ? engine.position() : cursor; if (state.clips.length >= LIMITS.clips) {
    notice('This prototype supports up to 120 clips.');
    return;
} if (at <= c.start + .01 || at >= c.start + c.duration - .01) {
    notice('Place the playhead inside the selected clip to split it.');
    return;
} edit(() => { const next = splitClip(state, c.id, at); selected = next.id; }); notice('Clip split. Both pieces keep the original source.'); }
function duplicate() { const c = selectedClip(); if (!c)
    return; if (state.clips.length >= LIMITS.clips || c.start + c.duration * 2 > LIMITS.duration) {
    notice('The duplicate would exceed the session limit.');
    return;
} edit(() => { const next = { ...c, id: uid(), start: c.start + c.duration }; state.clips.push(next); selected = next.id; }); notice('Clip duplicated after the original.'); }
function remove() { if (!selectedClip())
    return; edit(() => { state.clips = state.clips.filter(c => c.id !== selected); selected = null; }); notice('Clip removed. Undo to restore it.'); }
function history(direction) { if (recording || recordPending || busy)
    return; const from = direction === 'undo' ? undo : redo, to = direction === 'undo' ? redo : undo; if (!from.length)
    return; stopped(); to.push(JSON.stringify(state)); state = JSON.parse(from.pop()); if (!state.clips.some(c => c.id === selected))
    selected = null; if (!state.tracks.some(t => t.id === selectedTrack))
    selectedTrack = state.tracks[0].id; if (!state.tracks.some(t => t.id === armed))
    armed = null; touch(); render(); notice(direction === 'undo' ? 'Change undone.' : 'Change restored.'); }
function download(bytes, name, type) { const url = URL.createObjectURL(new Blob([bytes], { type })), a = document.createElement('a'); a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 60000); }
const filename = () => state.name.replace(/[^a-z0-9 _-]/gi, '').trim() || 'Trackstead';
const base64 = (bytes) => { let binary = ''; const array = new Uint8Array(bytes); for (let i = 0; i < array.length; i += 32768)
    binary += String.fromCharCode(...array.subarray(i, i + 32768)); return btoa(binary); };
async function save() { if (busy || recording || recordPending)
    return; busy = true; notice('Packing audio and edits into your project…'); try {
    const sources = [...new Set(state.clips.map(c => c.sourceId))].map(id => { const b = engine.sources.get(id); return { id, wav: base64(encodeWav(Array.from({ length: b.numberOfChannels }, (_, i) => b.getChannelData(i)), b.sampleRate)) }; });
    const data = JSON.stringify({ ...state, sources });
    if (data.length > LIMITS.projectBytes)
        throw Error('Project is too large to save (80 MB limit).');
    download(data, filename() + '.trackstead', 'application/json');
    dirty = false;
    $('#save-state').textContent = 'LOCAL SESSION · PROJECT EXPORTED';
    notice('Project downloaded with embedded audio. Keep the file to reopen later.');
}
catch (e) {
    notice('Could not save: ' + e.message);
}
finally {
    busy = false;
} }
async function openProject(file) { if (!file)
    return; busy = true; notice('Opening project…'); try {
    if (file.size > LIMITS.projectBytes)
        throw Error('Project exceeds 80 MB.');
    const raw = validateProject(JSON.parse(await file.text())), sources = new Map();
    let totalSeconds = 0;
    for (const src of raw.sources) {
        const bytes = Uint8Array.from(atob(src.wav), c => c.charCodeAt(0));
        const b = await engine.decode(bytes.buffer);
        totalSeconds += b.duration * b.numberOfChannels;
        if (b.duration > LIMITS.sourceSeconds + .01 || totalSeconds > 960 || b.numberOfChannels > 2)
            throw Error('Audio exceeds prototype memory limits.');
        sources.set(src.id, b);
    }
    for (const c of raw.clips) {
        if (c.offset + c.duration > sources.get(c.sourceId).duration + .01)
            throw Error('Clip extends beyond its audio source.');
    }
    stopped();
    delete raw.sources;
    state = raw;
    engine.sources = sources;
    undo = [];
    redo = [];
    selected = state.clips[0]?.id || null;
    selectedTrack = state.tracks[0].id;
    cursor = 0;
    engine.anchor = 0;
    armed = null;
    dirty = false;
    render();
    $('#save-state').textContent = 'LOCAL SESSION · PROJECT OPENED';
    notice('Project opened, including its audio.');
}
catch (e) {
    notice('Could not open project: ' + e.message);
}
finally {
    busy = false;
    $('#project-file').value = '';
    render();
} }
function memorySeconds() { return [...engine.sources.values()].reduce((n, b) => n + b.duration * b.numberOfChannels, 0); }
async function importAudio(file) { if (!file)
    return; if (busy || recording || recordPending)
    return; stopped(); const insertionTime = cursor; busy = true; notice('Decoding ' + file.name + '…'); try {
    if (file.size > LIMITS.sourceBytes)
        throw Error('Use files smaller than 30 MB.');
    if (state.clips.length >= LIMITS.clips)
        throw Error('120 clip limit reached.');
    const b = await engine.decode(await file.arrayBuffer());
    if (b.duration < .01 || b.duration > LIMITS.sourceSeconds)
        throw Error('Use audio between 0.01 and 120 seconds.');
    if (b.numberOfChannels > 2)
        throw Error('Use mono or stereo audio.');
    if (memorySeconds() + b.duration * b.numberOfChannels > 960)
        throw Error('Session memory limit reached. Save and reopen to release unused sources.');
    if (insertionTime + b.duration > LIMITS.duration)
        throw Error('Audio would extend beyond the 5 minute session.');
    stopped();
    checkpoint();
    const id = uid();
    engine.sources.set(id, b);
    const c = clip(id, selectedTrack, file.name.slice(0, 100), b.duration, insertionTime);
    state.clips.push(c);
    selected = c.id;
    render();
    notice('Audio imported locally. No upload was made.');
}
catch (e) {
    notice('Could not import: ' + e.message);
}
finally {
    busy = false;
    $('#audio-file').value = '';
    render();
} }
function replace(title, fn) { if (recording || recordPending || busy)
    return; $('#replace-title').textContent = title; replaceAction = fn; $('#replace-dialog').showModal(); }
async function record() {
    if (recording) {
        stopRecord();
        return;
    }
    if (recordPending || busy)
        return;
    if (!armed) {
        notice('Arm a track with its ● button before recording.');
        return;
    }
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
        notice('Microphone recording requires a supported browser on localhost or HTTPS.');
        return;
    }
    if (state.clips.length >= LIMITS.clips || cursor > LIMITS.duration - .1 || memorySeconds() > 720) {
        notice('Session limit reached. Save and start a fresh session.');
        return;
    }
    stopped();
    recordPending = true;
    $('#record').disabled = true;
    notice('Waiting for microphone permission. Nothing is sent to a server.');
    let stream;
    try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
        const startedAt = cursor, target = armed;
        const recorder = new MediaRecorder(stream);
        const chunks = [];
        recording = { recorder, stream, startedAt, wall: performance.now(), timer: null };
        recorder.ondataavailable = e => { if (e.data.size)
            chunks.push(e.data); };
        recorder.onerror = () => { notice('Recording failed. Try another supported browser.'); stopRecord(); };
        recorder.onstop = async () => { stream.getTracks().forEach(t => t.stop()); busy = true; const previous = recording; recording = null; clearTimeout(previous?.timer ?? undefined); stopped(); cursor = startedAt; engine.anchor = cursor; $('#record').classList.remove('recording'); $('#record').setAttribute('aria-label', 'Record microphone'); notice('Preparing the recorded take…'); try {
            const decoded = await engine.decode(await new Blob(chunks, { type: recorder.mimeType }).arrayBuffer());
            const maxFrames = Math.floor(Math.min(LIMITS.sourceSeconds, LIMITS.duration - startedAt) * decoded.sampleRate);
            const b = engine.context().createBuffer(Math.min(2, decoded.numberOfChannels), Math.min(decoded.length, maxFrames), decoded.sampleRate);
            for (let channel = 0; channel < b.numberOfChannels; channel++)
                b.copyToChannel(decoded.getChannelData(channel).subarray(0, b.length), channel);
            if (b.duration < .05)
                throw Error('Take was too short.');
            checkpoint();
            const id = uid();
            engine.sources.set(id, b);
            const c = clip(id, target, 'Microphone · take ' + (state.clips.filter(x => x.trackId === target).length + 1), Math.min(b.duration, LIMITS.sourceSeconds, LIMITS.duration - startedAt), startedAt);
            state.clips.push(c);
            selected = c.id;
            selectedTrack = target;
            notice('Take captured locally. Save your project to keep it.');
        }
        catch (e) {
            notice('Could not keep recording: ' + e.message);
        }
        finally {
            busy = false;
            render();
        } };
        recorder.start();
        recording.timer = setTimeout(stopRecord, Math.min(LIMITS.sourceSeconds, LIMITS.duration - cursor) * 1000);
        $('#record').classList.add('recording');
        $('#record').setAttribute('aria-label', 'Stop recording');
        $('#transport-status').textContent = 'RECORDING';
        notice('Recording microphone only · press Stop to finish · no live monitoring');
    }
    catch (e) {
        stream?.getTracks().forEach(t => t.stop());
        clearTimeout(recording?.timer ?? undefined);
        recording = null;
        $('#record').classList.remove('recording');
        $('#record').setAttribute('aria-label', 'Record microphone');
        $('#transport-status').textContent = 'STOPPED';
        notice(e.name === 'NotAllowedError' ? 'Microphone permission was not granted. Import audio instead, or allow it in browser settings.' : 'Could not record: ' + e.message);
    }
    finally {
        recordPending = false;
        $('#record').disabled = false;
    }
}
function stopRecord() { if (recording?.recorder.state === 'recording') {
    clearTimeout(recording.timer ?? undefined);
    recording.recorder.stop();
    recording.stream.getTracks().forEach(t => t.stop());
} }
$('#play').onclick = play;
$('#stop').onclick = () => { if (recording) {
    stopRecord();
    return;
} stopped(); updatePosition(); };
$('#home').onclick = () => seek(0);
$('#record').onclick = record;
$('#split').onclick = split;
$('#duplicate').onclick = duplicate;
$('#delete').onclick = remove;
$('#undo').onclick = () => history('undo');
$('#redo').onclick = () => history('redo');
$('#save').onclick = save;
$('#export').onclick = async () => { if (busy || recording || recordPending)
    return; if (!state.clips.length) {
    notice('Add some audio before exporting.');
    return;
} busy = true; stopped(); notice('Rendering your stereo WAV…'); try {
    const result = await engine.render(state);
    download(result.bytes, filename() + '.wav', 'audio/wav');
    notice(result.peak > 1 ? 'WAV exported. Clipping detected: lower the master and export again.' : 'Stereo WAV exported · 44.1 kHz / 16-bit.');
}
catch (e) {
    notice('Export failed: ' + e.message);
}
finally {
    busy = false;
} };
$('#new').onclick = () => replace('Start a fresh session?', () => { stopped(); state = session(); engine.sources.clear(); undo = []; redo = []; dirty = false; selected = null; selectedTrack = state.tracks[0].id; armed = null; cursor = 0; engine.anchor = 0; $('#save-state').textContent = 'LOCAL SESSION · NOT SAVED'; render(); notice('Fresh session. Import audio or arm the track to record.'); });
$('#open').onclick = () => replace('Open another project?', () => $('#project-file').click());
$('#cancel-replace').onclick = () => { $('#replace-dialog').close(); replaceAction = null; };
$('#confirm-replace').onclick = () => { const fn = replaceAction; replaceAction = null; $('#replace-dialog').close(); fn?.(); };
$('#replace-dialog').onclose = () => { replaceAction = null; };
$('#project-file').onchange = e => openProject(e.target.files[0]);
$('#import').onclick = () => { if (!busy && !recording && !recordPending)
    $('#audio-file').click(); };
$('#audio-file').onchange = e => importAudio(e.target.files[0]);
$('#add').onclick = () => { if (state.tracks.length >= LIMITS.tracks) {
    notice('This prototype supports up to 12 tracks.');
    return;
} edit(() => { const t = track('Audio ' + String(state.tracks.length + 1).padStart(2, '0'), state.tracks.length); state.tracks.push(t); selectedTrack = t.id; }); notice('Audio track added. Select it, then import or arm to record.'); };
$('#session-name').onchange = e => { const name = e.target.value.trim().slice(0, 100) || 'Untitled session'; edit(() => { state.name = name; }); };
$('#bpm').onchange = e => edit(() => { state.bpm = clamp(Number(e.target.value) || 96, 40, 240); notice('Tempo grid updated. Existing audio speed is unchanged.'); });
$('#master').onchange = e => { const value = Number(e.target.value); edit(() => { state.master = value; }); };
$('#master').oninput = e => { $('#master-value').innerHTML = `${db(Number(e.target.value))} <small>dB</small>`; };
$('#loop').onclick = () => { loop = !loop; $('#loop').setAttribute('aria-pressed', String(loop)); };
$('#snap').onclick = () => { snap = !snap; $('#snap').setAttribute('aria-pressed', String(snap)); };
$('#zoom').onchange = e => { px = Number(e.target.value); render(); };
$('#help').onclick = () => $('#help-dialog').showModal();
$('#close-help').onclick = () => $('#help-dialog').close();
$('#ruler').onclick = e => seek(snapTime((e.clientX - e.currentTarget.getBoundingClientRect().left) / px, state.bpm, snap));
$('#ruler').onkeydown = e => { if (['ArrowLeft', 'ArrowRight', 'Home'].includes(e.key)) {
    e.preventDefault();
    seek(e.key === 'Home' ? 0 : cursor + (e.key === 'ArrowLeft' ? -1 : 1) * 60 / state.bpm);
} };
$('#lanes').onclick = e => { const button = e.target.closest('[data-action]'); if (button) {
    if (recording || recordPending || busy)
        return;
    const t = state.tracks.find(t => t.id === button.dataset.id);
    if (button.dataset.action === 'select-track') {
        selectedTrack = t.id;
        render();
        return;
    }
    if (button.dataset.action === 'arm') {
        armed = armed === t.id ? null : t.id;
        selectedTrack = t.id;
        render();
        notice(armed ? 'Track armed. Record will request microphone permission.' : 'Track disarmed.');
        return;
    }
    edit(() => { t[button.dataset.action] = !t[button.dataset.action]; });
    return;
} const item = e.target.closest('[data-clip]'); if (item) {
    selected = item.dataset.clip;
    selectedTrack = selectedClip().trackId;
    render();
}
else {
    const lane = e.target.closest('.lane-body');
    if (lane) {
        selectedTrack = lane.dataset.track;
        seek(snapTime((e.clientX - lane.getBoundingClientRect().left) / px, state.bpm, snap));
        render();
    }
} };
$('#mixer-channels').onchange = e => { if (!e.target.dataset.mix)
    return; const t = state.tracks.find(t => t.id === e.target.dataset.id), value = Number(e.target.value); edit(() => { t[e.target.dataset.mix] = value; }); };
$('#mixer-channels').oninput = e => { if (!e.target.dataset.mix)
    return; const n = Number(e.target.value); e.target.previousElementSibling.textContent = e.target.dataset.mix === 'gain' ? db(n) + ' dB' : n === 0 ? 'C' : Math.abs(Math.round(n * 100)) + (n < 0 ? ' L' : ' R'); };
let drag = null;
$('#lanes').addEventListener('pointerdown', e => { const el = e.target.closest('[data-clip]'); if (!el || busy || recording || recordPending || e.button !== 0)
    return; const c = state.clips.find(c => c.id === el.dataset.clip); drag = { id: c.id, x: e.clientX, y: e.clientY, original: { ...c }, mode: e.target.dataset.trim || 'move', el, active: false }; el.setPointerCapture(e.pointerId); });
$('#lanes').addEventListener('pointermove', e => {
    if (!drag)
        return;
    const delta = (e.clientX - drag.x) / px;
    if (!drag.active && Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y) < 4)
        return;
    if (!drag.active) {
        stopped();
        checkpoint();
        drag.active = true;
    }
    const c = state.clips.find(c => c.id === drag.id), old = drag.original;
    selected = c.id;
    let change = snap ? snapTime(Math.abs(delta), state.bpm, true) * Math.sign(delta) : delta;
    if (drag.mode === 'move') {
        c.start = clamp(snapTime(old.start + delta, state.bpm, snap), 0, LIMITS.duration - c.duration);
        const lane = [...document.querySelectorAll('.lane')].find(l => { const r = l.getBoundingClientRect(); return e.clientY >= r.top && e.clientY < r.bottom; });
        if (lane)
            c.trackId = lane.dataset.track;
    }
    if (drag.mode === 'left') {
        change = clamp(change, Math.max(-old.offset, -old.start), old.duration - .01);
        c.start = old.start + change;
        c.offset = old.offset + change;
        c.duration = old.duration - change;
    }
    if (drag.mode === 'right')
        c.duration = clamp(old.duration + change, .01, Math.min(sourceDuration(c) - old.offset, LIMITS.duration - old.start));
    c.fadeIn = Math.min(c.fadeIn, c.duration / 2);
    c.fadeOut = Math.min(c.fadeOut, c.duration / 2);
    drag.el.style.left = c.start * px + 'px';
    drag.el.style.width = Math.max(10, c.duration * px) + 'px';
    drag.el.classList.add('selected');
});
function finishDrag() { if (!drag)
    return; const did = drag.active; drag = null; if (did) {
    selectedTrack = selectedClip().trackId;
    render();
    notice('Clip adjusted. Undo to restore the previous edit.');
} }
$('#lanes').addEventListener('pointerup', finishDrag);
$('#lanes').addEventListener('pointercancel', finishDrag);
document.addEventListener('keydown', e => { if (e.target.closest('input,select,textarea') || document.querySelector('dialog[open]'))
    return; const mod = e.ctrlKey || e.metaKey; if (mod && e.key.toLowerCase() === 'z') {
    e.preventDefault();
    history(e.shiftKey ? 'redo' : 'undo');
    return;
} if (e.code === 'Space') {
    e.preventDefault();
    if (recording)
        stopRecord();
    else
        play();
} if (e.key.toLowerCase() === 's' && !mod)
    split(); if (e.key.toLowerCase() === 'd' && !mod)
    duplicate(); if (['Delete', 'Backspace'].includes(e.key)) {
    e.preventDefault();
    remove();
} });
window.addEventListener('beforeunload', e => { if (dirty || recording || busy || recordPending) {
    e.preventDefault();
    e.returnValue = '';
} });
function frame() { if (recording) {
    $('#time').textContent = format(recording.startedAt + (performance.now() - recording.wall) / 1000);
}
else if (engine.playing) {
    if (engine.position() >= endTime(state)) {
        if (loop) {
            cursor = 0;
            engine.play(state, 0).catch(e => notice(e.message));
        }
        else {
            stopped();
            cursor = 0;
            engine.anchor = 0;
        }
    }
    updatePosition();
} requestAnimationFrame(frame); }
demo();
requestAnimationFrame(frame);
