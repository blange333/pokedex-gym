#!/usr/bin/env python3
"""
Lightweight, zero-dependency YouTube English transcript fetcher.
Extracts `captionTracks` directly from the YouTube watch page (with XML/JSON3
parsing) and falls back to `yt-dlp` (if installed in PATH or /tmp/yt-dlp)
when direct timedtext requests are throttled or blocked.

Saves clean timestamped transcripts to:
  ~/lab/yt-tactics/transcripts/<video_id>.txt (or --out-dir)
"""

import argparse
import html
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.request
import xml.etree.ElementTree as ET

DEFAULT_OUT_DIR = os.path.expanduser("~/lab/yt-tactics/transcripts")
USER_AGENT = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
    "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36"
)


def extract_video_id(arg: str) -> str:
    arg = arg.strip()
    if re.fullmatch(r"[A-Za-z0-9_-]{11}", arg):
        return arg
    patterns = [
        r"(?:v=|/v/|youtu\.be/|/embed/|/live/|/shorts/)([A-Za-z0-9_-]{11})",
    ]
    for pat in patterns:
        m = re.search(pat, arg)
        if m:
            return m.group(1)
    raise ValueError(f"Could not extract YouTube video ID from: {arg}")


def fmt_ts(seconds: float) -> str:
    total = max(0, int(seconds))
    h, rem = divmod(total, 3600)
    m, s = divmod(rem, 60)
    if h > 0:
        return f"{h:02d}:{m:02d}:{s:02d}"
    return f"{m:02d}:{s:02d}"


def parse_vtt_ts(ts_str: str) -> float:
    parts = ts_str.strip().replace(",", ".").split(":")
    if len(parts) == 3:
        return int(parts[0]) * 3600 + int(parts[1]) * 60 + float(parts[2])
    if len(parts) == 2:
        return int(parts[0]) * 60 + float(parts[1])
    return 0.0


def clean_text(text: str) -> str:
    text = re.sub(r"<[^>]+>", " ", text)
    text = html.unescape(text)
    text = re.sub(r"\s+", " ", text).strip()
    return text


def fetch_watch_caption_tracks(video_id: str):
    url = f"https://www.youtube.com/watch?v={video_id}"
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": USER_AGENT,
            "Accept-Language": "en-US,en;q=0.9",
        },
    )
    with urllib.request.urlopen(req, timeout=20) as resp:
        body = resp.read().decode("utf-8", errors="replace")

    title = ""
    tm = re.search(r"<title>(.*?)</title>", body, re.DOTALL)
    if tm:
        title = html.unescape(tm.group(1)).replace(" - YouTube", "").strip()

    cm = re.search(r'"captionTracks":(\[.*?\])', body)
    if not cm:
        return title, []
    tracks = json.loads(cm.group(1))
    return title, tracks


def pick_en_track(tracks):
    if not tracks:
        return None
    # Prefer manual English tracks over ASR
    manual_en = [
        t for t in tracks
        if t.get("languageCode", "").startswith("en") and t.get("kind") != "asr"
    ]
    if manual_en:
        return manual_en[0]
    asr_en = [
        t for t in tracks
        if t.get("languageCode", "").startswith("en")
    ]
    if asr_en:
        return asr_en[0]
    return None


def parse_timedtext_xml(xml_str: str):
    if not xml_str.strip():
        return []
    root = ET.fromstring(xml_str)
    lines = []
    prev = ""
    for node in root.iter("text"):
        start = float(node.attrib.get("start", "0"))
        raw = "".join(node.itertext())
        txt = clean_text(raw)
        if not txt or txt == prev:
            continue
        prev = txt
        lines.append(f"[{fmt_ts(start)}] {txt}")
    return lines


def parse_vtt_file(path: str):
    with open(path, "r", encoding="utf-8", errors="replace") as f:
        content = f.read()

    lines = []
    prev = ""
    cur_ts = None
    buf = []

    def flush():
        nonlocal prev
        if cur_ts is None or not buf:
            return
        txt = clean_text(" ".join(buf))
        if not txt or txt == prev:
            return
        # Handle YouTube rolling captions where the new cue starts with previous line
        if prev and txt.startswith(prev):
            delta = txt[len(prev):].strip()
            if delta:
                lines.append(f"[{fmt_ts(cur_ts)}] {delta}")
            prev = txt
        else:
            lines.append(f"[{fmt_ts(cur_ts)}] {txt}")
            prev = txt

    for raw_line in content.splitlines():
        line = raw_line.strip()
        if not line:
            flush()
            cur_ts = None
            buf = []
            continue
        if line.startswith(("WEBVTT", "Kind:", "Language:", "NOTE")):
            continue
        m = re.match(r"^(\d{1,2}:)?\d{2}:\d{2}[.,]\d{3}\s+-->\s+", line)
        if m:
            flush()
            ts_part = line.split("-->")[0].strip()
            cur_ts = parse_vtt_ts(ts_part)
            buf = []
            continue
        if cur_ts is not None:
            buf.append(line)
    flush()
    return lines


def find_yt_dlp():
    return shutil.which("yt-dlp") or (
        "/tmp/yt-dlp" if os.path.isfile("/tmp/yt-dlp") and os.access("/tmp/yt-dlp", os.X_OK) else None
    )


def fetch_via_ytdlp(video_id: str, ytdlp_bin: str):
    url = f"https://www.youtube.com/watch?v={video_id}"
    with tempfile.TemporaryDirectory(prefix="ytsub_") as tmpdir:
        out_tmpl = os.path.join(tmpdir, "%(id)s.%(ext)s")
        cmd = [
            ytdlp_bin,
            "--skip-download",
            "--ignore-no-formats",
            "--write-sub",
            "--write-auto-sub",
            "--sub-lang",
            "en,en-US,en-GB,en-orig",
            "--sub-format",
            "vtt",
            "--sleep-requests",
            "1",
            "-o",
            out_tmpl,
            url,
        ]
        proc = subprocess.run(cmd, capture_output=True, text=True, timeout=90)
        vtts = sorted(
            os.path.join(tmpdir, fn)
            for fn in os.listdir(tmpdir)
            if fn.endswith(".vtt")
        )
        if vtts:
            # Prefer non-auto or plain .en.vtt
            vtts.sort(key=lambda p: (0 if p.endswith(".en.vtt") else 1, len(p)))
            return parse_vtt_file(vtts[0]), proc.stderr + "\n" + proc.stdout
        return [], proc.stderr + "\n" + proc.stdout


def process_video(target: str, out_dir: str, ytdlp_bin: str | None):
    vid = extract_video_id(target)
    out_path = os.path.join(out_dir, f"{vid}.txt")
    title = ""
    lines = []
    method = "direct"
    last_err = ""

    # 1. Try direct watch page + captionTracks
    try:
        title, tracks = fetch_watch_caption_tracks(vid)
        track = pick_en_track(tracks)
        if track and track.get("baseUrl"):
            req = urllib.request.Request(
                track["baseUrl"],
                headers={"User-Agent": USER_AGENT},
            )
            with urllib.request.urlopen(req, timeout=20) as resp:
                xml_body = resp.read().decode("utf-8", errors="replace")
            lines = parse_timedtext_xml(xml_body)
            if not lines:
                last_err = "direct timedtext returned empty body"
        elif not tracks:
            last_err = "no captionTracks in watch page"
        else:
            last_err = "no English captionTrack found"
    except urllib.error.HTTPError as e:
        last_err = f"direct HTTP {e.code}"
    except Exception as e:
        last_err = f"direct error: {e}"

    # 2. Fallback to yt-dlp if needed
    if not lines and ytdlp_bin:
        method = "yt-dlp"
        try:
            lines, log_out = fetch_via_ytdlp(vid, ytdlp_bin)
            if not lines:
                m429 = re.search(r"HTTP Error 429[^\n]*", log_out)
                merr = re.search(r"ERROR:[^\n]*", log_out)
                if m429:
                    last_err = m429.group(0)
                elif merr:
                    last_err = merr.group(0)
                else:
                    last_err = "yt-dlp produced no VTT subtitles"
        except Exception as e:
            last_err = f"yt-dlp error: {e}"

    if not lines:
        return {"id": vid, "ok": False, "title": title, "error": last_err}

    os.makedirs(out_dir, exist_ok=True)
    with open(out_path, "w", encoding="utf-8") as f:
        f.write(f"# Video ID: {vid}\n")
        if title:
            f.write(f"# Title: {title}\n")
        f.write(f"# URL: https://www.youtube.com/watch?v={vid}\n")
        f.write(f"# Method: {method}\n")
        f.write(f"# Lines: {len(lines)}\n\n")
        f.write("\n".join(lines) + "\n")

    return {
        "id": vid,
        "ok": True,
        "title": title,
        "lines": len(lines),
        "path": out_path,
        "method": method,
    }


def main():
    ap = argparse.ArgumentParser(description="Fetch English YouTube transcripts.")
    ap.add_argument("videos", nargs="+", help="YouTube URLs or 11-char video IDs")
    ap.add_argument("--out-dir", default=DEFAULT_OUT_DIR, help="Output directory")
    ap.add_argument("--delay", type=float, default=1.5, help="Delay between videos (s)")
    args = ap.parse_args()

    ytdlp_bin = find_yt_dlp()
    ok_count = 0
    for idx, v in enumerate(args.videos):
        if idx > 0 and args.delay > 0:
            time.sleep(args.delay)
        res = process_video(v, args.out_dir, ytdlp_bin)
        if res["ok"]:
            ok_count += 1
            print(
                f"[OK] {res['id']} ({res['method']}, {res['lines']} lines) "
                f"-> {res['path']} | {res['title']}"
            )
        else:
            print(f"[FAIL] {res['id']} -> {res['error']} | {res['title']}")

    print(f"Summary: {ok_count}/{len(args.videos)} transcripts saved.")
    return 0 if ok_count > 0 else 1


if __name__ == "__main__":
    sys.exit(main())
