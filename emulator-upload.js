"use strict";
(async()=>{
 const {createClient}=await import('https://esm.sh/@supabase/supabase-js@2.58.0');
 const db=createClient('https://hsxdyxdazsdmpucyhqly.supabase.co','sb_publishable_yQ3hOiJcjOu7vDC7vhpEig_osFljQTS');
 const form=document.getElementById('emu-owner');
 if(!form)return;
 const button=document.getElementById('emu-upload');
 const status=document.getElementById('emu-status');
 form.hidden=true;
 const message=document.createElement('p');
 message.id='emu-owner-auth-status';message.setAttribute('role','status');
 const actions=form.querySelector('.emu-owner-actions');
 if(actions)actions.prepend(message);else form.append(message);
 button.disabled=true;
 async function verifyOwner(){
  button.disabled=true;form.hidden=true;
  message.textContent='Checking Owner access…';
  const {data:{user},error:authError}=await db.auth.getUser();
  if(authError||!user){message.textContent='Sign in to your Owner account to upload games.';return false}
  const {data:owner,error:ownerError}=await db.from('site_owners').select('user_id').eq('user_id',user.id).maybeSingle();
  if(ownerError){message.textContent='Unable to verify Owner access: '+ownerError.message;return false}
  if(!owner){message.textContent='This account does not have Owner upload permissions.';return false}
  form.hidden=false;
  message.textContent='Owner verified. Choose a game file to upload.';
  button.disabled=false;return true
 }
 await verifyOwner();
 db.auth.onAuthStateChange(()=>{setTimeout(verifyOwner,0)});
 button.addEventListener('click',async()=>{
  const title=document.getElementById('emu-title-input').value.trim();
  const rom=document.getElementById('emu-owner-file').files[0];
  const consoleId=document.getElementById('emu-upload-console').value;
  const allowed={nes:['nes','zip'],snes:['sfc','smc','zip'],gb:['gb','zip'],gba:['gba','zip'],gbc:['gbc','zip'],n64:['n64','z64','v64','zip'],segaMD:['md','gen','bin','zip'],nds:['nds','zip'],psx:['chd','pbp','iso','zip'],psp:['iso','cso','chd','pbp','zip']};
  const extension=rom?.name.split('.').pop().toLowerCase();
  if(!title){status.textContent='Enter a game title first.';return}
  if(title.length>100){status.textContent='Game title must be 100 characters or fewer.';return}
  if(!rom){status.textContent='Choose a game file from your computer.';return}
  if(!allowed[consoleId]?.includes(extension)){status.textContent='File .'+(extension||'unknown')+' is not supported for the selected console. Choose the matching console or a supported ROM file.';return}
  const maxUploadBytes=50*1024*1024; // Free-plan server limit; increase only after upgrading Supabase and bucket limits.
  if(rom.size>maxUploadBytes){status.textContent='Cloud uploads are currently limited to 50 MB by the Supabase Free plan. A Pro upgrade and storage settings change are required for 1 GB uploads. You can play larger PS1 files locally instead.';return}
  button.disabled=true;status.textContent='Uploading game…';
  const path=crypto.randomUUID()+'.'+extension;
  try{
   // Send the browser File directly: avoids CDN bundlers choosing a Node-only upload adapter.
   const {data:{session},error:sessionError}=await db.auth.getSession();
   if(sessionError||!session?.access_token)throw new Error('Owner session expired. Please sign in again.');
   const uploadResponse=await fetch('https://hsxdyxdazsdmpucyhqly.supabase.co/storage/v1/object/emulator-games/'+encodeURIComponent(path),{
    method:'POST',headers:{'Authorization':'Bearer '+session.access_token,'apikey':'sb_publishable_yQ3hOiJcjOu7vDC7vhpEig_osFljQTS','Content-Type':'application/octet-stream','cache-control':'3600','x-upsert':'false'},body:rom
   });
   if(!uploadResponse.ok){
    const details=await uploadResponse.json().catch(()=>({}));
    throw new Error(details.message||details.error||('Storage upload rejected (HTTP '+uploadResponse.status+')'));
   }
   const saved=await db.from('emulator_games').insert({title,console:consoleId,storage_path:path,published:true});
   if(saved.error){await db.storage.from('emulator-games').remove([path]);throw saved.error}
   status.textContent='Game uploaded. Refreshing the console cases…';
   await window.ctoonReloadGameCases?.();
   document.getElementById('emu-title-input').value='';
   document.getElementById('emu-owner-file').value='';
  }catch(e){status.textContent='Upload failed: '+e.message}finally{button.disabled=false}
 });
})();