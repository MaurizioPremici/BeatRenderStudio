'use strict';
const MCPLyrics=(()=>{
 const names=new Set(['get_lyrics_schema','get_lyrics','get_lyrics_engine','start_lyrics_transcription','edit_lyrics','set_lyrics_document','import_lyrics_text','lyrics_history','export_lyrics_text']);
 async function call(name,args,api,startJob){
  const rev=()=>api.revision();
  switch(name){
   case 'get_lyrics_schema':return LyricsCore.schema();
   case 'get_lyrics':return {revision:rev(),...LyricsUI.page(args)};
   case 'get_lyrics_engine':return window.nativeMedia.lyricsStatus();
   case 'start_lyrics_transcription':return startJob('lyrics_transcription',args,api,ctx=>LyricsUI.transcribe(args,ctx),()=>LyricsUI.cancel());
   case 'edit_lyrics':api.requireRevision(args);return {...LyricsUI.edit(args.operations),revision:rev()};
   case 'set_lyrics_document':api.requireRevision(args);return {...LyricsUI.replace(JSON.parse(args.documentJson),args.replaceExisting),revision:rev()};
   case 'import_lyrics_text':api.requireRevision(args);return {...LyricsUI.importText(args.format,args.text,args.replaceExisting),revision:rev()};
   case 'lyrics_history':api.requireRevision(args);return {...LyricsUI.history(args.action),revision:rev()};
   case 'export_lyrics_text':{const format=args.format??'srt',text=LyricsUI.exportText(format);if(text.length>500000)throw Error('Text export too large for MCP; use get_lyrics pages or Save JSON in the GUI');return {format,text}}
   default:throw Error('Unknown lyrics operation')
  }
 }
 return {has:name=>names.has(name),call,signature:()=>LyricsUI.signature()}
})();
