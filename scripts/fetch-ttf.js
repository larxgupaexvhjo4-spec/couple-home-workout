const {execSync}=require('child_process');const fs=require('fs');const path=require('path');
if(fs.existsSync('www/data/ttf/clips')){console.log('ttf data present');process.exit(0);}
execSync('git clone --depth 1 https://github.com/cihataykas/talktofit-3d-exercises.git /tmp/ttf-build',{stdio:'inherit'});
// Overlay reviewed/corrected motion definitions (682 exercises reviewed 2026-12-29)
const setsDir='scripts/ttf-motions/sets';
for(const f of fs.readdirSync(setsDir))fs.copyFileSync(path.join(setsDir,f),'/tmp/ttf-build/motions/sets/'+f);
// Raise frame rate 30 -> 60 fps
const buildPy='/tmp/ttf-build/motions/build.py';
fs.writeFileSync(buildPy,fs.readFileSync(buildPy,'utf8').replace('FPS, DATA = 30','FPS, DATA = 60'));
execSync('python3 -m pip install --quiet numpy numba || python3 -m pip install --quiet --break-system-packages numpy numba',{stdio:'inherit'});
const sets=fs.readdirSync(setsDir).filter(f=>f.endsWith('.py')).map(f=>'set:'+f.replace('.py',''));
for(const s of sets){console.log('building',s);execSync('python3 motions/build.py '+s,{cwd:'/tmp/ttf-build',stdio:'inherit'});}
fs.mkdirSync('www/data/ttf',{recursive:true});
for(const d of ['clips','rigs','skins','equipment'])fs.cpSync('/tmp/ttf-build/data/'+d,'www/data/ttf/'+d,{recursive:true});
fs.copyFileSync('/tmp/ttf-build/LICENSE','www/data/TALKTOFIT-LICENSE.txt');
fs.rmSync('www/media',{recursive:true,force:true});
console.log('ttf data fetched, corrected motions rebuilt at 60fps');
