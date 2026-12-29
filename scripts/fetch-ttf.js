const {execSync}=require('child_process');const fs=require('fs');
if(fs.existsSync('www/data/ttf/clips')){console.log('ttf data present');process.exit(0);}
execSync('git clone --depth 1 https://github.com/cihataykas/talktofit-3d-exercises.git /tmp/ttf-build',{stdio:'inherit'});
fs.mkdirSync('www/data/ttf',{recursive:true});
for(const d of ['clips','rigs','skins','equipment'])fs.cpSync('/tmp/ttf-build/data/'+d,'www/data/ttf/'+d,{recursive:true});
fs.copyFileSync('/tmp/ttf-build/LICENSE','www/data/TALKTOFIT-LICENSE.txt');
fs.rmSync('www/media',{recursive:true,force:true});
console.log('ttf data fetched');
