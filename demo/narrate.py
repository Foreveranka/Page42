"""Create the local English voice track and use measured timings for the captions."""
from pathlib import Path
from subprocess import check_output, run
from concurrent.futures import ThreadPoolExecutor
base=Path(__file__).resolve().parent
work=base/'.work'
work.mkdir(exist_ok=True)
cues=[
(.45,4.05,'Could a payment disappear\nwhile every total still matches?'),
(4.45,8.05,'Your reader recorded 1,535 payments.'),
(8.35,11.55,'The count and every asset total agree.'),
(11.9,15.45,'But here, two payments of two lumens\nwent to different recipients.'),
(15.8,19.7,'Our demo replaces one record\nwith a copy of the other.'),
(20.05,23.6,'In the Playground, look at the unique keys.'),
(24.05,27.8,'Run verification.\nOnly 1,533 records match.'),
(28.2,32.7,'Open the duplicate. We expected one copy\nof this operation and found two.'),
(33.05,35.6,'The other payment is missing.'),
(35.95,39.05,'Now drop an entire transaction.'),
(39.4,42.35,'Three payments vanish together.'),
(42.7,46.62,'Operation nine comes from a recorded\nStellar Testnet transaction.'),
(47.0,49.72,'Fix scenario restores the pinned demo.'),
(50.05,52.15,'The clean export passes.'),
(52.49,55.18,'The command line catches a different bug.'),
(55.44,58.15,'The corrected processor keeps every payment.'),
(58.58,62.15,'Now open Live.\nPick ten ledgers on Stellar Testnet.'),
(62.62,67.62,'With no login, Page42 reads the ledgers\nand compares their payments with Horizon.'),
(68.0,71.11,'It scanned 445 transactions.'),
(71.42,73.82,'All eighteen classic payments match.'),
(74.18,77.09,'Remove one transaction from a local copy.'),
(77.46,80.33,'The report flags the missing transaction'),
(80.38,82.28,'and its missing payment.'),
(82.65,85.82,'Restore the Horizon rows.\nAll eighteen match again.'),
(86.15,89.57,'Page42 checks Stellar payments,\noperation by operation.'),
]
def stamp(s):
    ms=round(1000*s)
    return f'00:{ms//60000:02}:{ms//1000%60:02},{ms%1000:03}'
def speak(i):
    start,end,text=cues[i]
    line=text.replace('\n',' ').replace('Page42','Page forty two').replace('1,535','fifteen hundred and thirty five').replace('1,533','fifteen hundred and thirty three').replace('445','four hundred and forty five').replace('open Live','open lyve').replace('Testnet','test net')
    name=work/f'line{i}.aiff'
    run(['say','-v','Samantha','-r','165','-o',name,line],check=True)
    duration=float(check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',name]))
    speed=max(.93,duration/(end-start))
    print(i,round(duration,2),round(speed,2),flush=True)
    return (name,start,start+duration/speed,text,speed)
with ThreadPoolExecutor(3) as pool:
    lines=list(pool.map(speak,range(len(cues))))
args=['ffmpeg','-loglevel','error','-y']
filters=[]
captions=[]
for i,(name,start,end,text,speed) in enumerate(lines):
    args.extend(['-i',name])
    filters.append(f'[{i}:a]aresample=48000,atempo={speed},adelay={round(start*1000)}:all=1[a{i}]')
    captions.append(f'{i+1}\n{stamp(start)} --> {stamp(end)}\n{text}\n')
filters.append(''.join(f'[a{i}]' for i in range(len(lines)))+f'amix=inputs={len(lines)}:normalize=0,loudnorm=I=-16:TP=-1.5:LRA=7,aresample=48000,apad=whole_len=4320000,atrim=end_sample=4320000[vo]')
run(args+['-filter_complex',';'.join(filters),'-map','[vo]',work/'voice.wav'],check=True)
(base/'VOICEOVER.txt').write_text('\n'.join(t.replace('\n',' ') for _,_,t in cues)+'\n')
(base/'SUBTITLES.srt').write_text('\n'.join(captions))
