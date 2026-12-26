"""Records the voice sprites in public/voices from src/audio/voiceCast.json.

Needs VOICEVOX CORE (0.17+, Python wheel), its ONNX Runtime, the Open JTalk dictionary and the VOICEVOX
voice models (github.com/VOICEVOX/voicevox_vvm), plus ffmpeg. Not part of the build: the sprites are committed.
  python3 tools/voices/generate.py --vvm DIR --onnxruntime LIB --dict DIR
Each character becomes one MP3 (public/voices/<id>.mp3) with its lines back to back, and
public/voices/sprites.json gives each line's start and length in seconds.
"""
import argparse, glob, io, json, os, subprocess, tempfile, wave
import numpy as np
from voicevox_core.blocking import Onnxruntime, OpenJtalk, Synthesizer, VoiceModelFile

ap = argparse.ArgumentParser()
ap.add_argument('--vvm', required=True); ap.add_argument('--onnxruntime', required=True); ap.add_argument('--dict', required=True)
ap.add_argument('--out', default='public/voices')
a = ap.parse_args()
spec = json.load(open('src/audio/voiceCast.json', encoding='utf-8'))
T = spec['texts']
CALLS = ['pon', 'chi', 'kan', 'riichi', 'tsumo', 'ron']
RATE = 24000
GAP = 0.35   # silence between lines in a sprite: room for MP3 lead-in that some browsers don't strip
PAD = 0.08   # each slice starts a little early and ends a little late, inside that silence

def lines_for(c):
    """(line id, style id, text, speed, pitch, intonation) for one character."""
    m = c['moods']; out = []
    for k in CALLS:
        out.append((f'{k}', m['normal'], T[k], 1.0, 0.0, 1.0))
        out.append((f'{k}~2', m['normal'], T[k], 1.08, 0.03, 1.25))          # a second take, so repeats don't sound canned
        if 'tense' in m and k in ('pon', 'chi', 'kan', 'riichi'): out.append((f'{k}-tense', m['tense'], T[k], 1.12, 0.0, 1.1))
        if 'up' in m: out.append((f'{k}-up', m['up'], T[k], 1.05, 0.02, 1.4))
        if k in ('tsumo', 'ron') and 'up' in m: out.append((f'{k}-huge', m['up'], c.get('huge', {}).get(k, T[k].replace('！', '！！')), 0.95, 0.03, 1.7))
    if 'down' in m:
        out.append(('ouch', m['down'], T['ouch'], 1.0, 0.0, 1.0))
        out.append(('nooo', m['down'], T['nooo'], 0.92, 0.0, 1.3))
    if c.get('timid') and 'tense' in m: out.append(('eek', m['tense'], T['eek'], 1.1, 0.04, 1.2))
    return out

models = {}
for f in glob.glob(os.path.join(a.vvm, '*.vvm')):
    with VoiceModelFile.open(f) as vm:
        for ch in vm.metas:
            for s in ch.styles: models[s.id] = f
syn = Synthesizer(Onnxruntime.load_once(filename=a.onnxruntime), OpenJtalk(a.dict), cpu_num_threads=2)
os.makedirs(a.out, exist_ok=True)
sprites = {}
for cid, c in spec['cast'].items():
    lines = lines_for(c)
    pcm = io.BytesIO(); index = {}; t = GAP
    pcm.write(b'\x00\x00' * int(GAP * RATE))
    for lid, style, text, speed, pitch, inton in lines:
        with VoiceModelFile.open(models[style]) as vm:
            if not syn.is_loaded_voice_model(vm.id): syn.load_voice_model(vm)
        q = syn.create_audio_query(text, style)
        q.speed_scale, q.pitch_scale, q.intonation_scale = speed, pitch, inton
        q.output_sampling_rate, q.output_stereo = RATE, False
        q.pre_phoneme_length, q.post_phoneme_length = 0.02, 0.06
        w = wave.open(io.BytesIO(syn.synthesis(q, style)))
        x = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float64)
        x *= 26000 / max(1.0, np.abs(x).max())          # every line at the same peak, so none is much quieter
        frames = x.astype(np.int16).tobytes(); dur = w.getnframes() / RATE
        index[lid] = [round(max(0.0, t - PAD), 3), round(dur + 2 * PAD, 3)]
        pcm.write(frames + b'\x00\x00' * int(GAP * RATE)); t += dur + GAP
    with tempfile.NamedTemporaryFile(suffix='.raw') as raw:
        raw.write(pcm.getvalue()); raw.flush()
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-f', 's16le', '-ar', str(RATE), '-ac', '1', '-i', raw.name,
                        '-b:a', '48k', os.path.join(a.out, f'{cid}.mp3')], check=True)
    sprites[cid] = index
    print(cid, len(lines), 'lines', round(t, 1), 's')
json.dump(sprites, open(os.path.join(a.out, 'sprites.json'), 'w'), indent=0)
