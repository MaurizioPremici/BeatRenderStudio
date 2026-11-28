'use strict';
const fs=require('node:fs'),path=require('node:path');
function importFolders(file){
 let data={};try{const raw=JSON.parse(fs.readFileSync(file,'utf8'));for(const key of ['music','images','video','last'])if(typeof raw[key]==='string'&&path.isAbsolute(raw[key]))data[key]=raw[key]}catch{}
 function existing(dir){try{return fs.statSync(dir).isDirectory()}catch{return false}}
 function get(kind){return [data[kind],data.last].find(existing)}
 function remember(kind,selected){if(!['music','images','video'].includes(kind)||typeof selected!=='string'||!path.isAbsolute(selected))return;const dir=path.dirname(selected);if(!existing(dir))return;data[kind]=data.last=dir;try{fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,JSON.stringify(data,null,2),{mode:0o600})}catch{}}
 return {get,remember};
}
module.exports={importFolders};
