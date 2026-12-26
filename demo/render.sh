#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
ffmpeg -hide_banner -loglevel error -y \
  -f concat -safe 1 -i demo/.work/capture.ffconcat \
  -i demo/.work/voice.wav -i demo/.work/SUBTITLES.srt \
  -map 0:v:0 -map 1:a:0 -map 2:s:0 \
  -vf 'fps=25,tpad=stop_mode=clone:stop_duration=1,trim=duration=90,fade=t=out:st=89.64:d=0.36,scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p' \
  -c:v libx264 -preset veryfast -crf 15 -pix_fmt yuv420p -colorspace bt709 \
  -color_trc bt709 -color_primaries bt709 -c:a aac -b:a 160k -ar 48000 \
  -c:s mov_text -disposition:s:0 default -metadata:s:s:0 language=eng \
  -metadata:s:a:0 language=eng -metadata title='Page42 | Checking a pinned Stellar Testnet sample' \
  -movflags +faststart -t 90 demo/.work/walkthrough.mp4
ffprobe -v error -show_entries format=duration,size:stream=codec_name,width,height,duration,nb_frames:stream_tags=language demo/.work/walkthrough.mp4
