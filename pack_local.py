"""Rebuild double-click support after updating people/."""
import base64
import json
from pathlib import Path

root = Path(__file__).resolve().parent
out = root / 'local'
out.mkdir(exist_ok=True)
for folder in sorted((root / 'people').glob('Business_*')):
    assets = {}
    for path in sorted(folder.iterdir()):
        if path.suffix not in ('.fbx', '.png', '.jpg'):
            continue
        data = base64.b64encode(path.read_bytes()).decode()
        if path.suffix != '.fbx':
            mime = 'png' if path.suffix == '.png' else 'jpeg'
            data = f'data:image/{mime};base64,' + data
        assets[path.name] = data
    (out / (folder.name + '.js')).write_text(
        f'window.localPeople["{folder.name}"] = {json.dumps(assets)};\n')
