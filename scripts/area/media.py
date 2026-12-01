# 지역 일러스트 지도와 분위기 사진을 Gemini로 만든다 (유료 호출)
# 사용: python scripts/area/media.py map|scene [지역 ...]
#   map  : map-layouts.json 배치도를 먼저 그리고, 그 배치 그대로 그림지도로 바꾼다(위치·이름이 지어내지지 않게)
#   scene: scenes.json 장면. 이름 있는 명소는 만들지 않는다(실제 사진만 쓴다)
import base64, io, json, os, sys, urllib.error, urllib.request
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, '..', '..')
OUT = os.path.join(ROOT, 'public', 'img', 'area')
MODEL = 'gemini-nano-banana-2.1'
COLORS = ['#8a6427', '#1f3a5f', '#8c2f2f']
FONT = 'C:/Windows/Fonts/malgunbd.ttf'


def key():
    for line in open(os.path.join(ROOT, '.env'), encoding='utf8'):
        if line.startswith('GEMINI_API_KEY='):
            return line.split('=', 1)[1].strip()
    raise SystemExit('GEMINI_API_KEY 없음')


def generate(prompt, ratio, ref=None):
    parts = [{'text': prompt}]
    if ref:
        parts.append({'inlineData': {'mimeType': 'image/png', 'data': base64.b64encode(ref).decode()}})
    body = {'contents': [{'parts': parts}], 'generationConfig': {'responseModalities': ['IMAGE'], 'imageConfig': {'aspectRatio': ratio, 'imageSize': '2K'}}}
    req = urllib.request.Request(f'https://generativelanguage.googleapis.com/v1beta/models/{MODEL}:generateContent',
                                 json.dumps(body).encode(), {'Content-Type': 'application/json', 'x-goog-api-key': key()})
    try:
        d = json.load(urllib.request.urlopen(req, timeout=240))
    except urllib.error.HTTPError as e:
        raise RuntimeError(f'{e.code} {e.read().decode()[:300]}')
    for p in d['candidates'][0].get('content', {}).get('parts', []):
        if 'inlineData' in p and not p.get('thought'):
            return Image.open(io.BytesIO(base64.b64decode(p['inlineData']['data']))).convert('RGB')
    raise RuntimeError('이미지 없음 ' + json.dumps(d)[:200])


def layout(m):
    im = Image.new('RGB', (1200, 800), '#f7f1e4')
    g = ImageDraw.Draw(im)
    f, big = ImageFont.truetype(FONT, 26), ImageFont.truetype(FONT, 50)
    for poly in m.get('sea', []):
        g.polygon([tuple(p) for p in poly], fill='#cfe3ec')
    for poly in m.get('land', []):
        g.polygon([tuple(p) for p in poly], fill='#f7f1e4')
    for i, day in enumerate(m['routes']):
        pts = [tuple(m['places'][n]) for n in day]
        if len(pts) > 1:
            g.line(pts, fill=COLORS[i % 3], width=4)
    n = 0
    for i, day in enumerate(m['routes']):
        for name in day:
            n += 1
            x, y = m['places'][name]
            g.ellipse((x - 17, y - 17, x + 17, y + 17), fill=COLORS[i % 3])
            g.text((x, y), str(n), font=ImageFont.truetype(FONT, 20), fill='white', anchor='mm')
            box = g.textbbox((x, y + 24), name, font=f, anchor='ma')
            g.rectangle((box[0] - 8, box[1] - 4, box[2] + 8, box[3] + 4), fill='#fffaf0')
            g.text((x, y + 24), name, font=f, fill='#222', anchor='ma')
    g.text((50, 40), m['title'], font=big, fill='#222')
    g.text((1150, 50), 'N', font=f, fill='#222', anchor='mm')
    buf = io.BytesIO()
    im.save(buf, 'PNG')
    return buf.getvalue()


MAP_PROMPT = '''첨부한 배치도를 여행 잡지에 실리는 손그림 수채화 지도로 다시 그려 주세요.
반드시 지킬 것: 번호와 장소 이름의 위치·순서를 배치도 그대로 유지. 한글은 배치도에 있는 글자만, 한 글자도 바꾸지 말고 또렷하게. 이름은 동선·그림과 겹치지 않게 밝은 바탕 위에 쓸 것. 색깔 동선은 같은 번호끼리 점선으로 이어 그대로 유지(새 동선을 만들지 말 것). 배치도에 없는 지명·설명문·부제·범례·장식 문구, '바다' 같은 글자, 가게 간판 글자는 넣지 말 것. 나침반은 오른쪽 위에 작게.
각 장소 번호 바로 위에 그 장소를 알아볼 수 있는 작은 그림을 하나씩: {art}.
배경은 {bg}. 옅은 종이색 땅, 가느다란 길과 강, 차분한 색. 귀여운 얼굴·반짝이·네온색은 쓰지 말 것. 가로 3:2.'''

SCENE_PROMPT = '''A candid documentary travel photograph, shot on a full-frame camera with a 35mm lens at f/4, available light only: {scene}
Looks like an unposed real photo: natural color, realistic skin, fabric and surface texture, slight grain, ordinary imperfections, uneven light. Not a render, not HDR, no glow, no oversaturated colors, no bokeh balls, no cinematic teal-orange grading. No readable text, signs, logos, or watermarks. No faces toward the camera. No famous landmark.'''


def save(im, name, w):
    im.thumbnail((w, w))
    os.makedirs(OUT, exist_ok=True)
    p = os.path.join(OUT, name)
    im.save(p, quality=84, optimize=True, progressive=True)
    print('ok', name, im.size, os.path.getsize(p) // 1024, 'KB')


def main():
    kind, only = sys.argv[1], sys.argv[2:]
    data = json.load(open(os.path.join(HERE, {'map': 'map-layouts.json', 'scene': 'scenes.json'}[kind]), encoding='utf8'))
    for slug, m in data.items():
        if only and slug not in only:
            continue
        try:
            if kind == 'map':
                save(generate(MAP_PROMPT.format(art=m['art'], bg=m['bg']), '3:2', layout(m)), f'{slug}-map.jpg', 1600)
            else:
                save(generate(SCENE_PROMPT.format(scene=m['scene']), '3:2'), f'{slug}-scene.jpg', 1400)
        except Exception as e:
            print('실패', slug, e)


main()
