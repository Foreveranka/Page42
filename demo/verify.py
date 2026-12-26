"""Check the finished video, English caption timing and decoded narration locally."""
from array import array
from pathlib import Path
from subprocess import check_output, run
import json
import re

folder = Path(__file__).resolve().parent
movie = folder / 'DEMO.mp4'
info = json.loads(check_output(['ffprobe', '-v', 'error', '-of', 'json',
                                '-show_streams', '-show_format', movie]))
video, audio, subs = info['streams']
assert float(info['format']['duration']) == 90
assert (video['width'], video['height'], video['codec_name']) == (1920, 1080, 'h264')
assert video['r_frame_rate'] == '25/1' and int(video['nb_frames']) == 2250
assert (audio['codec_name'], subs['codec_name']) == ('aac', 'mov_text')
assert all(s['tags']['language'] == 'eng' for s in [audio, subs])
run(['ffmpeg', '-v', 'error', '-xerror', '-i', movie, '-map', '0:v', '-map', '0:a',
     '-f', 'null', '-'], check=True)

def normalized(text):
    return ' '.join(text.split())

external = (folder/'SUBTITLES.srt').read_text().strip()
embedded = check_output(['ffmpeg','-v','error','-i',movie,'-map','0:s:0','-f','srt','-']).decode()
assert normalized(external) == normalized(embedded)
samples = array('h', check_output(['ffmpeg','-v','error','-i',movie,'-map','0:a:0',
                                  '-ar','16000','-ac','1','-f','s16le','-']))
assert len(samples) >= 89.9 * 16000
def sample_index(t):
    h, m, s, f = map(int, re.split('[:,]', t))
    return ((h*3600 + m*60 + s) * 1000 + f)*16

lines = []
last_end = 0
for n, block in enumerate(external.split('\n\n'), 1):
    num, times, text = block.split('\n',2)
    start, end = map(sample_index, times.split(' --> '))
    assert int(num) == n and last_end <= start < end <= 90*16000
    assert max(map(abs,samples[start:end])) > 1000, f'Silent caption {n}'
    last_end = end
    lines.append(text)
assert normalized(' '.join(lines)) == normalized((folder/'VOICEOVER.txt').read_text())
print(f'PASS · 90 s · 1920×1080 · 2250 frames · {len(lines)} English captions with audio · transcript matches')
