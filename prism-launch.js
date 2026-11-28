'use strict';
const prismLaunchButton=document.getElementById('openPrismLab');
if(prismLaunchButton)prismLaunchButton.addEventListener('click',async()=>{
 if(!window.nativeMedia?.openPrism){document.getElementById('status').textContent='PRISM Lab requires the updated desktop launcher';return}
 try{await window.nativeMedia.openPrism()}catch(e){document.getElementById('status').textContent='PRISM Lab: '+e.message}
});
