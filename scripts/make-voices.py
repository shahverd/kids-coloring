"""All spoken lines of the app with Gemini TTS. Texts: scripts/voice-lines.json (add new or changed lines there).
Results land in voice-out/ on the voice-samples branch; listen or transcribe them before copying over src/,
because the built-in check can miss shifted pieces.

Runs in GitHub Actions (.github/workflows/voices.yml, secret GEMINI_API_KEY). To spare the request quota,
many lines go into one request with long pauses between them; the audio is cut at the longest silences and
every piece is transcribed again to check that it holds the right line.
"""
import array, base64, difflib, io, json, os, re, subprocess, time, urllib.request, urllib.error, wave

API = 'https://generativelanguage.googleapis.com/v1beta/'
MODEL, VOICE = 'gemini-3.8-flash-tts', 'Puck'
STYLE = 'cheerful, playful and warm, natural everyday Tehrani Persian, not reading aloud, like a little child, high pitch'
EARS = ['gemini-flash-latest', 'gemini-3.8-flash', 'gemini-3.5-flash']   # for checking the pieces
OUT, BATCH = 'voice-out', 17
log = []

def call(model, body):
    for attempt in range(5):
        req = urllib.request.Request(f'{API}models/{model}:generateContent', json.dumps(body).encode(),
                                     {'x-goog-api-key': os.environ['GEMINI_API_KEY'], 'Content-Type': 'application/json'})
        try:
            with urllib.request.urlopen(req, timeout=600) as r:
                return json.load(r)['candidates'][0]['content']['parts'][0]
        except urllib.error.HTTPError as e:
            msg = e.read().decode(errors='replace')[:900]
            if e.code not in (429, 500, 503) or attempt == 4 or 'PerDay' in msg:
                raise RuntimeError(f'{e.code}: {msg}')
            time.sleep(65)

def speak(texts):
    part = {'text': ' <long pause> <long pause> '.join(texts), 'speech_metadata': {'style': STYLE}}
    r = call(MODEL, {'contents': [{'role': 'user', 'parts': [part]}], 'generationConfig': {
        'responseModalities': ['AUDIO'], 'speechConfig': {'voiceConfig': {'voice': VOICE}}}})
    with wave.open(io.BytesIO(base64.b64decode(r['inlineData']['data']))) as w:
        return w.getframerate(), array.array('h', w.readframes(w.getnframes()))

def cut(rate, pcm, n):
    """Split at the n-1 longest silences."""
    hop = rate // 100
    loud = [max(map(abs, pcm[i:i + hop])) for i in range(0, len(pcm), hop)]
    limit = max(loud) * .025
    voiced = [i for i, v in enumerate(loud) if v > limit]
    gaps = sorted(((b - a, a, b) for a, b in zip(voiced, voiced[1:]) if b - a > 25), reverse=True)[:n - 1]
    if len(gaps) < n - 1:
        raise RuntimeError('not enough pauses')
    edges = [voiced[0]] + [x for _, a, b in sorted(gaps, key=lambda g: g[1]) for x in (a + 1, b)] + [voiced[-1] + 1]
    return [pcm[max(0, a - 8) * hop:(b + 15) * hop] for a, b in zip(edges[::2], edges[1::2])]

def wav_bytes(rate, pcm):
    buf = io.BytesIO()
    with wave.open(buf, 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(rate); w.writeframes(pcm.tobytes())
    return buf.getvalue()

def hear(rate, pieces):
    parts = [{'inline_data': {'mime_type': 'audio/wav', 'data': base64.b64encode(wav_bytes(rate, p)).decode()}} for p in pieces]
    parts.append({'text': f'Transcribe each of these {len(pieces)} Persian clips. Reply with a JSON array of {len(pieces)} strings, in order.'})
    for model in EARS:
        try:
            r = call(model, {'contents': [{'parts': parts}], 'generationConfig': {'responseMimeType': 'application/json'}})
            return json.loads(r['text'])
        except Exception as e:
            log.append(f'check with {model} failed: {str(e)[:200]}')
    return None

plain = lambda s: re.sub(r'[^\u0621-\u063a\u0641-\u064a\u067e\u0686\u0698\u06a9\u06af\u06cc]', '', s.replace('ي', 'ی').replace('ك', 'ک'))

def make(items, depth=0):
    rate, pcm = speak([t for _, t in items])
    try:
        pieces = cut(rate, pcm, len(items))
        heard = hear(rate, pieces)
        if heard is None:
            raise SystemExit('cannot check the pieces; nothing saved')
        scores = [difflib.SequenceMatcher(None, plain(t), plain(h)).ratio() for (_, t), h in zip(items, heard)]
        if len(heard) != len(items) or min(scores) < .6:
            raise RuntimeError('wrong pieces: ' + json.dumps([[t, h] for (_, t), h, s in zip(items, heard, scores) if s < .6], ensure_ascii=False))
    except RuntimeError as e:
        log.append(str(e)[:400])
        if depth == 2 or len(items) == 1:
            return
        half = len(items) // 2
        make(items[:half], depth + 1); make(items[half:], depth + 1)
        return
    for (path, _), piece, score in zip(items, pieces, scores):
        out = f'{OUT}/{path}'
        os.makedirs(os.path.dirname(out), exist_ok=True)
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'wav', '-i', 'pipe:0', '-af', 'loudnorm=I=-16:TP=-1.5',
                        '-ar', '24000', '-ac', '1', '-b:a', '48k', out], input=wav_bytes(rate, piece), check=True)
        log.append(f'ok {score:.2f} {path}')

os.makedirs(OUT, exist_ok=True)
lines = json.load(open('scripts/voice-lines.json'))
todo = [(p, t) for p, t in lines.items() if not os.path.exists(f'{OUT}/{p}')]
try:
    for i in range(0, len(todo), BATCH):
        make(todo[i:i + BATCH])
        time.sleep(25)
except (Exception, SystemExit) as e:
    log.append(f'STOPPED {e}')
done = sum(os.path.exists(f'{OUT}/{p}') for p in lines)
open(f'{OUT}/report.txt', 'w').write('\n'.join(log + [f'{done}/{len(lines)}']) + '\n')
