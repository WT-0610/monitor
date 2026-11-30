"""Download verified Windows installers from the project's release repository."""
import hashlib
import os
import re
import subprocess
import tempfile
from pathlib import Path

import requests

REPO = "WT-0610/monitor"
INSTALLER = "OrangeMonitor-Setup.exe"
TAG = re.compile(r"v(\d+)\.(\d+)\.(\d+)")
MAX_SIZE = 300 * 1024 * 1024


def check_client_update(current):
    response = requests.get(f"https://api.github.com/repos/{REPO}/releases", timeout=15)
    response.raise_for_status()
    version = TAG.fullmatch(current)
    if not version:
        return None
    candidates = []
    for release in response.json():
        tag = release.get("tag_name", "")
        match = TAG.fullmatch(tag)
        if not match or release.get("draft") or release.get("prerelease"):
            continue
        number = tuple(map(int, match.groups()))
        if number <= tuple(map(int, version.groups())):
            continue
        for asset in release.get("assets", ()):
            expected_url = f"https://github.com/{REPO}/releases/download/{tag}/{INSTALLER}"
            digest = asset.get("digest") or ""
            size = asset.get("size", 0)
            if (asset.get("name") == INSTALLER and asset.get("browser_download_url") == expected_url
                    and re.fullmatch(r"sha256:[0-9a-f]{64}", digest) and 0 < size <= MAX_SIZE):
                candidates.append((number, {"tag": tag, "size": size, "digest": digest[7:],
                                            "url": expected_url, "notes": (release.get("body") or "")[:1500]}))
    return max(candidates, key=lambda item: item[0])[1] if candidates else None


def launch_client_update(current, tag):
    asset = check_client_update(current)
    if not asset or asset["tag"] != tag:
        raise ValueError("更新版本已变化，请重新检查")
    directory = Path(tempfile.mkdtemp(prefix="orange-monitor-update-"))
    path = directory / INSTALLER
    digest = hashlib.sha256()
    written = 0
    try:
        with requests.get(asset["url"], stream=True, timeout=(15, 60)) as response:
            response.raise_for_status()
            with path.open("xb") as output:
                for chunk in response.iter_content(1024 * 1024):
                    written += len(chunk)
                    if written > asset["size"]:
                        raise ValueError("安装包大小与发布记录不符")
                    digest.update(chunk)
                    output.write(chunk)
        if written != asset["size"] or digest.hexdigest() != asset["digest"]:
            raise ValueError("安装包校验失败")
        subprocess.Popen([str(path)], cwd=directory, env={**os.environ, "PYINSTALLER_RESET_ENVIRONMENT": "1"})
    except Exception:
        path.unlink(missing_ok=True)
        directory.rmdir()
        raise
