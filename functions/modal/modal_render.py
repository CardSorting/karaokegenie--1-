import modal
import sys
import os
import subprocess
import requests
from requests.adapters import HTTPAdapter
from requests.packages.urllib3.util.retry import Retry
import json
import time
from typing import List, Dict

# Image definition with system dependencies and ffmpeg
image = (
    modal.Image.debian_slim()
    .apt_install("ffmpeg", "wget", "curl")
    .pip_install("requests", "fastapi", "uvicorn")
)

app = modal.App("dreambees-renderer", image=image)

@app.function(
    gpu="T4",
    timeout=1800, # 30 minutes
    memory=16384, # 16GB RAM for OOM safety
    container_idle_timeout=60
)
async def video_renderer(data: Dict):
    """
    Internal Async Function to Render Video
    """
    job_id = data.get("job_id", "unknown")
    callback_url = data.get("callback_url")
    webhook_secret = data.get("webhook_secret")
    
    print(f"[{job_id}] Starting render task...")
    
    # 1. Setup verify temporary directory
    work_dir = f"/tmp/render_{job_id}"
    if os.path.exists(work_dir):
        import shutil
        shutil.rmtree(work_dir)
    os.makedirs(work_dir)

    session = create_retry_session()
    start_time = time.time()

    try:
        # 2. Download Audio
        audio_url = data.get("audio_url")
        audio_path = os.path.join(work_dir, "audio.mp3")
        print(f"[{job_id}] Downloading audio...")
        download_file(session, audio_url, audio_path)

        # 3. Get Duration
        duration = get_media_duration(audio_path)
        
        # 4. Generate Subtitles
        lyrics = data.get("lyrics", [])
        srt_path = os.path.join(work_dir, "lyrics.srt")
        generate_srt(lyrics, duration, srt_path)

        # 5. Download Images
        scenes = data.get("scenes", [])
        sorted_scenes = sorted(scenes, key=lambda x: x['time'])
        
        url_map = {}
        for i, scene in enumerate(sorted_scenes):
            url = scene['imageUrl']
            if url not in url_map:
                try:
                    head = session.head(url, allow_redirects=True, timeout=10)
                    content_type = head.headers.get('content-type', '')
                    if 'png' in content_type: ext = 'png'
                    elif 'jpeg' in content_type or 'jpg' in content_type: ext = 'jpg'
                    elif 'webp' in content_type: ext = 'webp'
                    else: ext = url.split('?')[0].split('.')[-1]
                except:
                   ext = url.split('?')[0].split('.')[-1]
                
                if len(ext) > 4 or not ext: ext = "png" 

                local_path = os.path.join(work_dir, f"image_{i}.{ext}")
                download_file(session, url, local_path)
                url_map[url] = local_path
        
        # 6. Concat File
        concat_path = os.path.join(work_dir, "inputs.txt")
        create_concat_file(sorted_scenes, url_map, duration, concat_path)

        # 7. Render
        output_path = os.path.join(work_dir, "output.mp4")
        width = 1920 if data.get('resolution') == '1080p' else 1280
        height = 1080 if data.get('resolution') == '1080p' else 720
        
        print(f"[{job_id}] Running FFmpeg...")
        run_ffmpeg(concat_path, audio_path, srt_path, output_path, width, height)

        # 8. Upload Result
        output_url = data.get("output_url")
        if output_url:
            print(f"[{job_id}] Uploading result...")
            with open(output_path, 'rb') as f:
                session.put(output_url, data=f, headers={'Content-Type': 'video/mp4'})
        
        total_duration = time.time() - start_time
        
        # 9. Callback Success
        if callback_url:
            print(f"[{job_id}] Sending callback success...")
            session.post(callback_url, json={
                "jobId": job_id,
                "status": "success",
                "videoUrl": output_url, # Technically the PUT url, but backend knows the GET url
                "duration": total_duration,
                "secret": webhook_secret
            })

    except Exception as e:
        print(f"[{job_id}] Error: {e}")
        # Callback Failure
        if callback_url:
             session.post(callback_url, json={
                "jobId": job_id,
                "status": "failed",
                "error": str(e),
                "secret": webhook_secret
            })
        raise e # Re-raise to show in modal logs
        
    finally:
        # Cleanup
        if os.path.exists(work_dir):
            import shutil
            shutil.rmtree(work_dir)

@app.function(
    timeout=60
)
@modal.web_endpoint(method="POST")
def render_video(data: Dict):
    """
    Webhook Entrance - Spawns Async Task
    """
    print(f"Received render request: {data.get('job_id')}")
    # Fire and forget spawn
    video_renderer.spawn(data)
    return {"status": "started", "job_id": data.get("job_id")}

# --- Helpers ---

def create_retry_session(retries=3, backoff_factor=1, status_forcelist=(500, 502, 504)):
    session = requests.Session()
    retry = Retry(
        total=retries,
        read=retries,
        connect=retries,
        backoff_factor=backoff_factor,
        status_forcelist=status_forcelist,
    )
    adapter = HTTPAdapter(max_retries=retry)
    session.mount('http://', adapter)
    session.mount('https://', adapter)
    return session

def download_file(session, url, path):
    r = session.get(url, stream=True)
    r.raise_for_status()
    with open(path, 'wb') as f:
        for chunk in r.iter_content(chunk_size=8192):
            f.write(chunk)

def get_media_duration(path):
    cmd = [
        "ffprobe", "-v", "error", "-show_entries", "format=duration", 
        "-of", "default=noprint_wrappers=1:nokey=1", path
    ]
    result = subprocess.run(cmd, capture_output=True, text=True)
    try:
        return float(result.stdout.strip())
    except ValueError:
        return 0.0

def generate_srt(lyrics, duration, output_path):
    with open(output_path, 'w', encoding='utf-8') as f:
        if not lyrics:
            return
            
        for i, line in enumerate(lyrics):
            start = line.get('time', 0)
            text = line.get('text', '')
            
            # Determine end time
            if i < len(lyrics) - 1:
                end = lyrics[i+1]['time']
            else:
                end = duration
            
            # Clamp to prevent overlap bugs or negative duration
            if end <= start: end = start + 2.0
            
            f.write(f"{i+1}\n")
            f.write(f"{format_timestamp(start)} --> {format_timestamp(end)}\n")
            f.write(f"{text}\n\n")

def format_timestamp(seconds):
    # HH:MM:SS,mmm
    ms = int((seconds % 1) * 1000)
    s = int(seconds)
    m = s // 60
    h = m // 60
    s = s % 60
    m = m % 60
    return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"

def create_concat_file(scenes, url_map, total_duration, output_path):
    with open(output_path, 'w') as f:
        for i, scene in enumerate(scenes):
            img_path = url_map.get(scene['imageUrl'])
            if not img_path: continue
            
            # Calculate duration
            start = scene['time']
            if i < len(scenes) - 1:
                end = scenes[i+1]['time']
            else:
                end = total_duration
            
            duration = max(0.1, end - start)
            
            # Escape path for ffmpeg safe 0
            safe_path = img_path.replace("'", "'\\''")
            f.write(f"file '{safe_path}'\n")
            f.write(f"duration {duration}\n")
        
        # Repeat last frame fix
        if scenes:
             last = scenes[-1]
             path = url_map.get(last['imageUrl'])
             if path:
                 safe_path = path.replace("'", "'\\''")
                 f.write(f"file '{safe_path}'\n")

def run_ffmpeg(concat_path, audio_path, srt_path, output_path, width, height):
    # Construct complex filter for subtitles + scaling
    
    # Ensure srt path is absolute
    srt_abs = os.path.abspath(srt_path)
    # subtitle filter string: subtitles='/tmp/render/lyrics.srt':force_style='...'
    # Escape colons for ffmpeg filter syntax
    srt_escaped = srt_abs.replace(":", "\\:") 
    
    filters = (
        f"scale={width}:{height}:force_original_aspect_ratio=decrease,"
        f"pad={width}:{height}:(ow-iw)/2:(oh-ih)/2,"
        f"subtitles='{srt_escaped}':force_style='Fontsize=24,PrimaryColour=&H00FFFFFF,BorderStyle=1'"
    )

    # Base command structure
    cmd_base = [
        "-y",
        "-f", "concat", "-safe", "0", "-i", concat_path,
        "-i", audio_path,
        "-vf", filters,
        # Audio settings are static
        "-c:a", "aac", "-b:a", "192k",
        "-shortest",
        "-movflags", "+faststart",
        output_path
    ]

    # Try NVENC first (GPU)
    cmd_gpu = ["ffmpeg"] + cmd_base[:8] + [
        "-c:v", "h264_nvenc", "-preset", "p4", "-cq", "23"
    ] + cmd_base[8:]

    # CPU Fallback
    cmd_cpu = ["ffmpeg"] + cmd_base[:8] + [
        "-c:v", "libx264", "-preset", "medium", "-crf", "23"
    ] + cmd_base[8:]

    print("Running FFmpeg (NVENC)...")
    try:
        # Check command construction integrity by printing
        # print(" ".join(cmd_gpu)) 
        subprocess.run(cmd_gpu, check=True)
    except subprocess.CalledProcessError:
        print("NVENC failed or not available, falling back to libx264 (CPU)...")
        subprocess.run(cmd_cpu, check=True)
