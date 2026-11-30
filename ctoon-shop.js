import {createClient} from 'https://esm.sh/@supabase/supabase-js@2.58.0';
import {ctoonImageUrl} from './ctoon-image-url.js';
const db=createClient('https://hsxdyxdazsdmpucyhqly.supabase.co','sb_publishable_yQ3hOiJcjOu7vDC7vhpEig_osFljQTS');
// Freeze animated PNG/GIF/WebP artwork into a single still frame for the Shop.
function freezeShopArtwork(img){
 img.crossOrigin='anonymous';
 img.addEventListener('load',()=>{
  if(img.dataset.frozen==='yes'||!img.naturalWidth||!img.naturalHeight)return;
  try{
   const canvas=document.createElement('canvas');
   canvas.width=img.naturalWidth;canvas.height=img.naturalHeight;
   canvas.getContext('2d').drawImage(img,0,0);
   const still=canvas.toDataURL('image/png');
   img.dataset.frozen='yes';img.src=still;
  }catch(error){console.warn('Could not freeze CToon artwork',error)}
 });
}
const grid=document.getElementById('ctoon-shop-grid');
let generation=0;
async function refresh(){
 const n=++generation;if(!grid)return;
 const catalog=[];let error=null;for(let offset=0;;offset+=500){const page=await db.from('ctoon_catalog').select('id,name,rarity,price_coins,image_path,series,is_for_sale').eq('is_fusion',false).order('name').order('id').range(offset,offset+499);if(page.error){error=page.error;break}catalog.push(...(page.data||[]));if((page.data||[]).length<500)break}
 if(n!==generation)return;
 if(error){grid.textContent='Unable to load CToons: '+error.message;return}
 if(!catalog?.length){grid.textContent='No CToons have been created yet.';return}
 const {data:{user}}=await db.auth.getUser();
 let owned=new Map(),balance=null,ownershipKnown=false;
 if(user){
  const wallet=await db.from('coin_wallets').select('balance').eq('user_id',user.id).maybeSingle();
  ownershipKnown=true;for(let offset=0;;offset+=500){const page=await db.from('player_ctoons').select('ctoon_id,quantity').eq('user_id',user.id).order('ctoon_id').range(offset,offset+499);if(page.error){ownershipKnown=false;break}for(const x of page.data||[])owned.set(String(x.ctoon_id),(owned.get(String(x.ctoon_id))||0)+(Number(x.quantity)||0));if((page.data||[]).length<500)break;}
  if(!wallet.error)balance=Number(wallet.data?.balance??0);
 }
 if(n!==generation)return;
 const fragment=document.createDocumentFragment();
 const collator=new Intl.Collator(undefined,{numeric:true,sensitivity:'base'});catalog.sort((a,b)=>collator.compare(a.series||'Uncategorized',b.series||'Uncategorized')||collator.compare(a.name,b.name));let previous=null;
 for(const item of catalog){const group=item.series||'Uncategorized';if(group!==previous){const heading=document.createElement('h2');heading.textContent=group;heading.style.cssText='grid-column:1/-1;width:100%;flex-basis:100%;margin:18px 0 4px;color:#f5d77b;font-size:1.3rem';fragment.append(heading);previous=group}
  const card=document.createElement('article');card.className='ctoon-shop-card';
  const art=document.createElement('div');art.className='ctoon-shop-art';
  const badge=document.createElement('span');badge.className='ctoon-shop-owned';const qty=owned.get(String(item.id))||0;
  badge.textContent=!user?'Sign in':!ownershipKnown?'Status unavailable':qty>0?'OWNED ×'+qty:'UNOWNED';badge.classList.toggle('is-owned',ownershipKnown&&qty>0);badge.style.background=ownershipKnown&&qty>0?'#18733c':'#45454e';badge.style.color='white';
  const image=document.createElement('img');freezeShopArtwork(image);image.src=ctoonImageUrl(item.image_path)||'ctooniverse-logo.png';image.alt=item.name+' CToon artwork';image.loading='lazy';image.addEventListener('error',()=>{image.src='ctooniverse-logo.png'},{once:true});art.append(badge,image);
  const details=document.createElement('div');details.className='ctoon-shop-details';
  const title=document.createElement('div');title.className='ctoon-shop-name';
  const nameText=document.createElement('span');nameText.className='ctoon-shop-name-text';nameText.textContent=item.name;nameText.title=item.name;title.append(nameText);
  const rarity=document.createElement('span');rarity.className='ctoon-shop-rarity';rarity.title=item.rarity||'Common';rarity.textContent=(item.rarity||'Common').charAt(0).toUpperCase();title.append(rarity);
  const series=document.createElement('p');series.className='collection-series';series.textContent=item.series||'CTooniverse';series.title=series.textContent;
  const purchase=document.createElement('div');purchase.className='ctoon-shop-purchase';
  const price=document.createElement('span');price.className='ctoon-shop-price';price.textContent=Number(item.price_coins||0).toLocaleString()+' coins';
  const button=document.createElement('button');button.type='button';button.className='ctoon-shop-buy';button.textContent=!item.is_for_sale?'Sold Out':user?'Buy':'Sign in';button.disabled=!item.is_for_sale;button.classList.toggle('is-sold-out',!item.is_for_sale);button.setAttribute('aria-label',!item.is_for_sale?item.name+' sold out':user?'Buy '+item.name:'Sign in to buy '+item.name);
  const status=document.createElement('p');status.className='ctoon-shop-status';status.setAttribute('role','status');
  status.textContent=!item.is_for_sale?'Currently unavailable for purchase':!user?'Sign in to purchase':balance===null?'Sign in to check balance':'Balance: '+balance.toLocaleString()+' coins';
  if(item.is_for_sale)button.addEventListener('click',async()=>{
   if(button.disabled)return;
   button.disabled=true;button.textContent='Processing…';status.textContent='Checking availability and processing purchase…';
   try{
    const {data:{user:buyer},error:authError}=await db.auth.getUser();
    if(authError||!buyer){status.textContent='Please sign in to purchase.';return}
    // The checkout RPC must validate current price and sale status server-side.
    const {data,error}=await db.rpc('purchase_ctoon',{p_ctoon_id:item.id});
    if(error)throw error;
    status.textContent='Purchase successful! Remaining balance: '+Number(data.balance).toLocaleString()+' coins.';
    window.dispatchEvent(new Event('ctoon-profile-updated'));
    setTimeout(refresh,900);
   }catch(e){status.textContent='Purchase unsuccessful: '+(e?.message||'Unknown error')}
   finally{button.disabled=false;button.textContent='Buy'}
  });
  purchase.append(price,button);details.append(title,series,purchase,status);card.append(art,details);fragment.append(card);
 }
 grid.replaceChildren(fragment);
}
db.auth.onAuthStateChange(()=>setTimeout(refresh,0));
window.addEventListener('pageshow',refresh);
window.addEventListener('ctoon-profile-updated',refresh);
refresh();
