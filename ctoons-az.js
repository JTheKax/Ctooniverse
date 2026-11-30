"use strict";
(() => {
  const results=document.getElementById("ctoons-directory-results");
  const alphabet=document.getElementById("ctoons-alphabet");
  const search=document.getElementById("ctoons-search");
  const subseries=document.getElementById("ctoons-subseries");
  const clearFilters=document.getElementById("ctoons-clear-filters");
  const count=document.getElementById("ctoons-result-count");
  if(!results||!alphabet||!search||!subseries||!clearFilters||!count)return;
  const letters="ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
  const collator=new Intl.Collator(undefined,{numeric:true,sensitivity:"base"});
  // Fusion characters have their own gallery, never a regular CToons subseries.
  const isFusionSeries=name=>/^ctoon\s*fusions?$/i.test(String(name||"").trim());
  let all=[];
  let owned=new Map(),ownershipStatus='loading',ownershipSequence=0;
  const ownershipFilter=document.createElement('select');ownershipFilter.setAttribute('aria-label','CToon ownership');for(const [label,value] of [['All CToons','all'],['Owned','owned'],['Unowned','unowned'],['Duplicates','duplicates']])ownershipFilter.add(new Option(label,value));subseries.after(ownershipFilter);ownershipFilter.disabled=true;ownershipFilter.addEventListener('change',render);
  async function refreshOwnership(db){const seq=++ownershipSequence;ownershipStatus='loading';owned=new Map();ownershipFilter.disabled=true;ownershipFilter.value='all';render();try{const {data:{user},error}=await db.auth.getUser();if(error&&error.name!=='AuthSessionMissingError')throw error;if(seq!==ownershipSequence)return;if(!user){ownershipStatus='guest';render();return}const map=new Map();for(let offset=0;;offset+=500){const {data,error}=await db.from('player_ctoons').select('ctoon_id,quantity').eq('user_id',user.id).order('ctoon_id').range(offset,offset+499);if(error)throw error;if(seq!==ownershipSequence)return;for(const row of data||[])map.set(String(row.ctoon_id),(map.get(String(row.ctoon_id))||0)+(Number(row.quantity)||0));if((data||[]).length<500)break}owned=map;ownershipStatus='ready';ownershipFilter.disabled=false;}catch(e){if(seq!==ownershipSequence)return;ownershipStatus='error'}render();}
  import('https://esm.sh/@supabase/supabase-js@2.58.0').then(({createClient})=>{const db=createClient('https://hsxdyxdazsdmpucyhqly.supabase.co','sb_publishable_yQ3hOiJcjOu7vDC7vhpEig_osFljQTS');db.auth.onAuthStateChange(()=>setTimeout(()=>refreshOwnership(db),0));window.addEventListener('pageshow',()=>refreshOwnership(db));window.addEventListener('ctoon-profile-updated',()=>refreshOwnership(db));refreshOwnership(db)}).catch(()=>{ownershipStatus='error';render()});
  let availableSubseries=[];
  const clear=node=>node.replaceChildren();
  const el=(tag,cls,text)=>{
    const node=document.createElement(tag);
    if(cls)node.className=cls;
    if(text!=null)node.textContent=String(text);
    return node;
  };
  const initial=name=>{
    const first=String(name||"").trim().charAt(0).toUpperCase();
    return /^[A-Z]$/.test(first)?first:"#";
  };
  function card(item) {
    const article=el("article","ctoons-directory-card");
    const art=el("div","ctoons-directory-art");
    const artPath=typeof item.image_path==="string" ? item.image_path.trim() : "";
    const file=artPath.replace(/^\/?(?:public\/)?images\/ctoons\//i,"");
    const imageUrl=/^https:\/\//i.test(artPath)?artPath:/^[a-z0-9][a-z0-9._-]*\.(png|jpe?g|webp)$/i.test(file)&&!file.includes("..")?"https://raw.githubusercontent.com/JTheKax/CTooniverse/main/public/images/ctoons/"+encodeURIComponent(file):artPath;
    const safePath=artPath && (
      artPath.startsWith("https://") || artPath.startsWith("http://") ||
      (!artPath.includes(":") && !artPath.startsWith("//") && !artPath.split("/").includes(".."))
    );
    if(safePath){
      const image=el("img");
      image.crossOrigin="anonymous";
      image.addEventListener("load",()=>{
        if(image.dataset.frozen==="yes"||!image.naturalWidth||!image.naturalHeight)return;
        try{const canvas=document.createElement("canvas");canvas.width=image.naturalWidth;canvas.height=image.naturalHeight;canvas.getContext("2d").drawImage(image,0,0);image.dataset.frozen="yes";image.src=canvas.toDataURL("image/png");}
        catch(error){console.warn("Unable to freeze CToon artwork",error);}
      });
      image.src=imageUrl;
      image.alt=item.name+" artwork";
      image.decoding="async";
      image.loading="lazy";
      image.addEventListener("error",()=>{art.replaceChildren(el("span","ctoons-placeholder","✦"));},{once:true});
      art.append(image);
    }else art.append(el("span","ctoons-placeholder","✦"));
    const body=el("div","ctoons-directory-card-body");
    body.append(el("h3","",item.name));
    if(item.series)body.append(el("small","",item.series));
    if(item.rarity)body.append(el("span","ctoons-rarity",item.rarity));
    const qty=owned.get(String(item.id))||0;const badge=el('span','ctoons-ownership',ownershipStatus==='ready'?(qty>0?'OWNED ×'+qty:'UNOWNED'):ownershipStatus==='guest'?'Sign in':ownershipStatus==='error'?'Status unavailable':'Checking ownership…');badge.style.cssText='display:block;text-align:center;padding:7px 4px;border-radius:8px;font-weight:700;color:white;background:'+(ownershipStatus==='ready'&&qty>0?'#18733c':'#45454e');body.append(badge);
    article.append(art,body);return article;
  }
  function message(title,detail) {
    clear(results);
    const box=el("div","ctoons-empty");
    box.append(el("h2","",title),el("p","",detail));
    results.append(box);
    if(title==="The collection is empty" || title.endsWith(" — coming soon")){
      const showcase=el("div","ctoons-empty-showcase");
      showcase.append(el("h3","","New display windows — ready for future CToons"));
      const grid=el("div","ctoons-empty-showcase-grid");
      for(let i=0;i<4;i++){
        const window=el("div","ctoons-empty-window");
        const pane=el("div","");pane.setAttribute("aria-label","Empty CToon display");pane.append(el("span","","◇"));
        window.append(pane,el("small","","Empty Slot"));
        grid.append(window);
      }
      showcase.append(grid);results.append(showcase);
    }
  }
  function populateSubseries(){
    const previous=subseries.value;
    const names=new Set(availableSubseries.map(item=>item.name).filter(name=>!isFusionSeries(name)));
    for(const item of all)if(item.series&&!isFusionSeries(item.series))names.add(item.series);
    subseries.replaceChildren(new Option("All Subseries",""));
    for(const name of [...names].sort(collator.compare))subseries.append(new Option(name,name));
    subseries.value=names.has(previous)?previous:"";
  }
  function render(){
    const q=search.value.trim().toLocaleLowerCase();
    const chosen=subseries.value;
    const filtered=all.filter(item=>
      (!chosen||item.series===chosen) &&
      (ownershipFilter.value==='all'||(ownershipFilter.value==='owned'?(owned.get(String(item.id))||0)>0:ownershipFilter.value==='duplicates'?(owned.get(String(item.id))||0)>1:!(owned.get(String(item.id))||0))) &&
      (item.name+" "+(item.series||"")).toLocaleLowerCase().includes(q)
    );
    count.textContent=filtered.length+" CToon"+(filtered.length===1?"":"s")+(q||chosen?" found":"");
    clear(alphabet);clear(results);
    // One continuous A-Z grid, without separate letter sections.
    if(filtered.length){
      const grid=el("div","ctoons-letter-grid");
      let previous=null;for(const item of filtered){const group=item.series||'Uncategorized';if(group!==previous){const heading=document.createElement('h2');heading.textContent=group;heading.style.cssText='grid-column:1/-1;width:100%;flex-basis:100%;margin:18px 0 4px;color:#f5d77b;font-size:1.3rem';grid.append(heading);previous=group}grid.append(card(item));}
      results.append(grid);
    }
    if(!filtered.length){
      if(chosen&&!q&&availableSubseries.some(item=>item.name===chosen))
        message(chosen+" — coming soon","This subseries is ready for its first CToons.");
      else message(q||chosen?"No matches":"The collection is empty",
        q||chosen?"Try another name or subseries.":"CToons will appear here when new items are added.");
    }
  }
  search.addEventListener("input",render);
  subseries.addEventListener("change",render);
  clearFilters.addEventListener("click",()=>{search.value="";subseries.value="";ownershipFilter.value="all";render();search.focus();});
  async function load() {
    const api="https://hsxdyxdazsdmpucyhqly.supabase.co/rest/v1/";
    const seriesEndpoint=api+"ctoon_series?select=name&order=name.asc";
    const key="sb_publishable_yQ3hOiJcjOu7vDC7vhpEig_osFljQTS";
    try{
      const headers={apikey:key,Authorization:"Bearer "+key};
      // PostgREST responses can be capped at 1,000 rows. Load every page in a
      // stable order so the A–Z display does not silently omit newer CToons.
      const fetchCatalog=async()=>{
        const collected=[];
        const pageSize=500;
        for(let offset=0;;offset+=pageSize){
          const endpoint=api+"ctoon_catalog?select=id,name,series,rarity,image_path&is_fusion=eq.false&order=name.asc,id.asc&limit="+pageSize+"&offset="+offset;
          const response=await fetch(endpoint,{headers,cache:"no-store"});
          if(!response.ok)throw new Error("Catalog HTTP "+response.status);
          const page=await response.json();
          if(!Array.isArray(page))throw new Error("Unexpected catalog response");
          collected.push(...page);
          if(page.length<pageSize)return collected;
        }
      };
      const [rows,seriesResponse]=await Promise.all([
        fetchCatalog(),
        fetch(seriesEndpoint,{headers,cache:"no-store"}).catch(()=>null)
      ]);
      if(seriesResponse && seriesResponse.ok){
        const seriesRows=await seriesResponse.json();
        if(Array.isArray(seriesRows)){
          availableSubseries=seriesRows.filter(item=>typeof item.name==="string" && item.name.trim() && !isFusionSeries(item.name))
            .map(item=>({name:item.name.trim()}));
        }
      }
      all=rows.filter(row=>row && typeof row.name==="string" && row.name.trim())
        .map(row=>({id:row.id,name:row.name.trim(),series:typeof row.series==="string"?row.series:"",rarity:typeof row.rarity==="string"?row.rarity:"",image_path:typeof row.image_path==="string"?row.image_path:""}))
        .sort((a,b)=>collator.compare(a.series||'Uncategorized',b.series||'Uncategorized')||collator.compare(a.name,b.name));
      populateSubseries();
      render();
    }catch(error){
      count.textContent="Catalog unavailable";
      clear(alphabet);message("Unable to load CToons","The collection could not be loaded right now. Please refresh this page.");
      console.warn("CToons A–Z:",error);
    }
  }
  load();
})();