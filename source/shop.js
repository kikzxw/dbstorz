const models=[["Inventaire", ["categories", "produits", "entrepots", "stocks"]], ["Bibliothèque", ["editeurs", "livres", "auteurs", "contributions", "exemplaires"]], ["Gestion de projets", ["projets", "phases", "taches", "etiquettes", "classement"]], ["Catalogue musical", ["artistes", "albums", "pistes", "playlists", "selections"]], ["Recettes", ["recettes", "ingredients", "composition"]], ["Boutique", ["collections", "articles", "variantes", "commandes", "lignes"]]]
const names=models.map(m=>m[0]),prices=[9,12,15,12,7,19],engines=['SQLite','MySQL','PostgreSQL']
let serial=0,user='',cart={}
const mark='<path fill-rule="evenodd" d="M12 5H43Q68 5 61 31Q56 55 31 55H1L8 22H24L20 41H33Q43 41 45 30Q48 19 39 19H9ZM69 5H99Q122 5 112 24L106 30Q119 51 92 55H58ZM82 17L80 25H94Q101 25 99 17ZM78 35L76 43H91Q99 43 96 35Z"/>'
document.querySelector('strong').innerHTML='<svg class=brand viewBox="0 0 116 60" fill="#ff303d" aria-hidden="true">'+mark+'</svg><span>DB STOR<b class="brand-z">Z</b></span>'
const symbols=[
'M12 36L50 15L88 36L50 57ZM12 36V76L50 96L88 76V36M50 57V96M31 26L69 47V63',
'M49 31Q35 17 10 22V80Q34 75 49 90Q65 75 90 80V22Q66 17 49 31V90M22 40L36 44M22 55L36 59M63 44L78 40M63 59L78 55',
'M39 14H61V36H39ZM11 66H33V88H11ZM67 66H89V88H67ZM50 36V51M22 66V51H78V66',
'M12 45V63M27 29V77M42 12V92M57 35V70M72 22V82M87 42V64',
'M28 66C1 65 3 26 29 28C38 5 65 5 72 28C98 24 99 66 72 66V89H28ZM28 73H72M44 60L41 49M57 60L60 49',
'M17 34H83L90 90H10ZM34 44V28A16 16 0 0 1 66 28V44'
]
function art(n){
const id='tile'+serial++,big=n===6
const grad=(key,colors)=>`<linearGradient id="${id+key}" x2="100%" y2="${key==='face'?90:0}%">${colors.split(' ').map((c,i,a)=>`<stop offset="${i/(a.length-1)}" stop-color="#${c}"/>`).join('')}</linearGradient>`
const diamond='M72 5Q52 -6 72 -17L228 -101Q250 -113 272 -101L428 -17Q448 -6 428 5L272 90Q250 102 228 90Z'
const layer=(y,i)=>`<g transform="translate(0 ${y})"><g class="slab s${i}">
<path fill="url(#${id}edge)" stroke="#ff3845" stroke-width="2" d="M62 -6V24Q62 31 73 37L228 121Q250 133 272 121L427 37Q438 31 438 24V-6Z"/>
<path d="M63 17Q63 23 74 29L228 112Q250 124 272 112L426 29Q437 23 437 17" stroke="#f21930" stroke-width="7" fill="none"/>
<path d="M64 16Q64 22 74 28L228 111Q250 123 272 111L426 28Q436 22 436 16" stroke="#ffb6b9" stroke-width="1.7" fill="none"/>
<path d="${diamond}" fill="url(#${id}face)" stroke="url(#${id}rim)" stroke-width="2.4"/>
<path d="${diamond}" transform="translate(25 0) scale(.9)" fill="none" stroke="#ff525e" opacity=".38"/>
<g transform="translate(99 22) skewY(29)" fill="#fffbeb"><rect width="22" height="4" rx="2"/><rect x="28" width="6" height="4" rx="2"/></g>
${i===2?(big?`<g fill="white" transform="translate(160 -40) skewX(-17) scale(1.65 1.03)">${mark}</g>`:`<path d="${symbols[n]}" transform="translate(180 -58) scale(1.4 1)" stroke="#fff" stroke-width="7" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`):''}
</g></g>`
return `<svg viewBox="0 0 500 390" aria-hidden="true"><defs>${grad('face','6a202d 231720 08090f 170b13 610910')}${grad('edge','4c0c14 15070c 07070b 301219 06070b 13070c 710f1d')}${grad('rim','ff2038 ffb1ab 81111a ff5863 fff1ef e91c31')}</defs>
<g class="stack">${layer(246,0)}${layer(182,1)}${layer(118,2)}</g></svg>`}
document.getElementById('hero')?.insertAdjacentHTML('beforeend',art(6))
if(location.hash==='#shop')location.replace('/shop')
let items=[],state={}
const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const money=v=>v.toLocaleString('fr-FR',{style:'currency',currency:'EUR'})
const photo=x=>x.image?'<img class=cover src="'+esc(x.image)+'" alt="">':art(x.id%6)
const find=id=>items.find(x=>x.id===Number(id))
function show(t,s,wide=false){modal.classList.toggle('wide',wide);heading.textContent=t;panel.innerHTML=s;msg.textContent='';if(!modal.open)modal.showModal();modal.scrollTop=0;heading.setAttribute('tabindex','-1');heading.focus({preventScroll:true});if(!matchMedia("(prefers-reduced-motion: reduce)").matches)panel.animate([{opacity:.25,transform:"translateY(7px)"},{opacity:1,transform:"none"}],{duration:210,easing:"ease-out"})}
const label=e=>({MD:'Markdown (.md)',DB:'SQLite (.db)',SQLite:'SQLite (.sql)',MySQL:'MySQL (.sql)',PostgreSQL:'PostgreSQL (.sql)'})[e]||e
let chosen=new URLSearchParams(location.search).get('format')||''
const chooseButton=id=>'<button type="button" class="red chooseFormat" onclick="product('+id+')" title="Choisir le format">Choisir</button>'
const lookupField=document.getElementById('lookup')
const normalizeSearch=value=>value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim()
if(lookupField){
 lookupField.value=new URLSearchParams(location.search).get('q')||''
 document.getElementById('resetSearch').onclick=()=>{chosen='';lookupField.value='';render();lookupField.focus()}
 document.getElementById('mobileFormat').onchange=e=>{chosen=e.target.value;render()}
}
let gridKey
function render(){
 if(!document.getElementById('memberName'))return
 for(let k in cart){let [id,e]=k.split(':');if(!find(id)?.live||!find(id).formats[e])delete cart[k]}
 count.textContent=Object.keys(cart).length
 const grid=document.getElementById('grid')
 if(!grid)return
 const filters=document.getElementById('filters'),matches=document.getElementById('matches')
 const q=normalizeSearch(lookupField.value).split(/\s+/)
 const visible=items.filter(x=>{
  const formats=Object.keys(x.formats)
  if(!x.live||!formats.length)return false
  const terms=normalizeSearch([x.name,...x.tables,...formats.map(label)].join(' '))
  return q.every(word=>terms.includes(word))
 })
 const options=[...new Set(visible.flatMap(x=>Object.keys(x.formats)))].sort()
 if(!options.includes(chosen))chosen=''
 const params=new URLSearchParams()
 if(chosen)params.set('format',chosen)
 if(lookupField.value.trim())params.set('q',lookupField.value.trim())
 const queryString=params.size?'?'+params:''
 if(location.search!==queryString)history.replaceState(null,'','/shop'+queryString)
 document.getElementById('resetSearch').hidden=!params.size
 const key=JSON.stringify([chosen,visible])
 if(gridKey===key)return
 gridKey=key

 const byFormat=e=>visible.filter(x=>!e||Object.hasOwn(x.formats,e))
 filters.parentElement.hidden=!options.length
 const mobile=document.getElementById('mobileFormat')
 mobile.replaceChildren(...['',...options].map(e=>new Option((e?label(e):'Tous les formats')+' ('+byFormat(e).length+')',e,false,e===chosen)))
 filters.replaceChildren(...(options.length?['',...options]:[]).map(e=>{
  const button=document.createElement('button')
  button.innerHTML=esc(e?label(e):'Tous les formats')+' <span>'+byFormat(e).length+'</span>'
  button.setAttribute('aria-pressed',String(e===chosen))
  button.onclick=()=>{chosen=e;render();filters.querySelector('[aria-pressed=true]')?.focus({preventScroll:true})}
  return button
 }))
 const results=byFormat(chosen)
 matches.textContent=results.length+' produit'+(results.length>1?'s':'')+(chosen?' · '+label(chosen):'')
 grid.innerHTML=results.map(x=>{
  const formats=Object.keys(x.formats)
  return `<article><div tabindex=0 role=button onclick="product(${x.id})" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();product(${x.id})}"><figure>${photo(x)}<span>+</span></figure><div class=row>${esc(x.name)}<div>${money(x.price)}</div></div><small>${formats.length===1?esc(label(formats[0]))+' uniquement':formats.length+' formats au choix'+(chosen?' · '+esc(label(chosen)):'')}</small></div>${chooseButton(x.id)}</article>`
 }).join('')||'<p>Aucun résultat. Essaie un autre nom ou efface les filtres.</p>'
}
function product(id){
 const x=find(id),formats=Object.keys(x.formats),single=formats.length===1
 const choice=single?'<p class="fixed">Format unique · '+esc(label(formats[0]))+'</p>':
 `<label>Format au choix<select id=engine>${formats.map(e=>'<option value="'+esc(e)+'" '+(chosen===e?'selected':'')+'>'+esc(label(e))+'</option>').join('')}</select></label>`
 show(x.name,photo(x)+`<h3>${money(x.price)}</h3><p>${esc(x.desc)}</p><p>${esc(x.tables.join(' · '))}</p>${choice}<button class=red id=addProduct>Ajouter au panier</button>`)
 const add=document.getElementById('addProduct'),engine=document.getElementById('engine')
 const key=()=>id+':'+(single?formats[0]:engine.value)
 const update=()=>add.textContent=cart[key()]?'Déjà au panier · Voir le panier':'Ajouter au panier'
 if(engine)engine.onchange=update
 update()
 add.onclick=()=>cart[key()]?basket():changeQty(key(),1)
}
async function memberCall(action,body){
 const res=await fetch('/member/'+action,body?{method:'POST',headers:{'Content-Type':'application/json','X-Store':'member'},body:JSON.stringify(body)}:{cache:'no-store'})
 const value=await res.json()
 if(!res.ok){
 if(res.status===401&&action!=='login'){setMember({});account();throw Error('Connecte-toi pour continuer.')}
 throw Error(value.message||'Service indisponible.')
 }
 return value
}
function setMember(data){
 user=data.username||''
 const slot=document.getElementById('adminSlot')
 slot.innerHTML=!user?'':data.role==='owner'?'<a class="manage" href="/admin">Admin</a>':['support','manager'].includes(data.role)?'<a class="manage" href="/admin">Gestion</a>':''
 cart=Object.fromEntries((data.cart||[]).map(k=>[k,1]))
 document.getElementById('memberName').textContent=user||'Mon compte'
 render()
}
let updatingCart=false
async function changeQty(k,d){
 if(updatingCart)return
 if(!user)return account(false,k)
 const controls=panel.querySelectorAll('button:enabled,select:enabled')
 try{
 updatingCart=true
 controls.forEach(c=>c.disabled=true)
 const result=await memberCall(d>0?'add':'remove',{item:k})
 if(!matchMedia('(prefers-reduced-motion: reduce)').matches)count.animate([{transform:'scale(1)'},{transform:'scale(1.45)'},{transform:'scale(1)'}],320)
 setMember({username:user,role:result.role,cart:result.cart});basket()
 }catch(e){msg.textContent=e.message}
 finally{updatingCart=false;controls.forEach(c=>c.disabled=false)}
}
function account(create=false,pending=''){
 if(user){
 show('Mon compte','<p id=who></p><a href="/commandes">Mes commandes et téléchargements →</a><button id=signout>Déconnexion</button>')
 who.textContent=user
 signout.onclick=async()=>{try{await memberCall('logout',{});setMember({});modal.close()}catch(e){msg.textContent=e.message}}
 return
 }
 show(create?'Créer un compte':'Connexion',`<p>${pending==='basket'?'Connecte-toi pour retrouver ton panier.':pending?'Connecte-toi pour ajouter ce modèle à ton panier.':'Connecte-toi avec ton compte DB STORZ.'}</p><form id=auth><label>Pseudo (3 à 24 lettres, chiffres ou _)<input autocomplete=username required pattern="[a-zA-Z0-9_]{3,24}" title="3 à 24 lettres sans accent, chiffres ou _" id=nick maxlength=24></label><label>Mot de passe<input autocomplete="${create?'new-password':'current-password'}" required type=password minlength=12 maxlength=128 placeholder="12 à 128 caractères" id=pw></label><button class=red>${create?'Créer mon compte':'Connexion'}</button></form><button id=swap>${create?'Déjà inscrit ? Connexion':'Créer un compte'}</button>`)
 document.getElementById('swap').onclick=()=>{
 const previous=nick.value
 account(!create,pending)
 nick.value=previous
 if(previous)pw.focus()
 }
 auth.onsubmit=async ev=>{
 ev.preventDefault()
 const button=ev.target.querySelector('button');button.disabled=true
 try{
 await memberCall(create?'register':'login',{username:nick.value,password:pw.value})
 const profile=await memberCall('me')
 if(!profile.username)throw Error('Session indisponible. Vérifie que les cookies sont autorisés.')
 setMember(profile)
 if(isActivation())return activateOwner(profile);if(pending==='basket')basket();else if(pending)await changeQty(pending,1);else modal.close()
 }catch(e){msg.textContent=e.message}finally{button.disabled=false}
 }
}
function basket(){
 if(!user)return account(false,'basket')
 const keys=Object.keys(cart)
 const rows=keys.map(k=>{
  const [id,e]=k.split(':'),x=find(id)
  return `<div class=cartLine><div><h3>${esc(x.name)}</h3><small>${esc(label(e))}</small></div><div>${money(x.price)}<br><button data-remove="${esc(k)}" aria-label="Retirer ${esc(x.name)} ${esc(label(e))}">Retirer</button></div></div>`
 }).join('')
 const cents=keys.reduce((sum,k)=>sum+Math.round(find(k.split(':')[0]).price*100),0)
 const back=lookupField?'<button class=continue onclick="modal.close()">Continuer ma sélection →</button>':'<a href="/shop">Explorer la boutique →</a>'
 show('Panier',rows+(keys.length?`<h3 class=row>Total <span>${money(cents/100)}</span></h3><button class="red" type="button" onclick="location.assign('/paid')">Payer par crypto</button>`:'<p>Ton panier est vide.</p>')+back)
 for(const button of panel.querySelectorAll('[data-remove]'))button.onclick=()=>changeQty(button.dataset.remove,-1)
}
async function api(action,body){
 let r=await fetch('/api?action='+action,action?{method:'POST',headers:{'X-Store':'admin'},body:body instanceof Blob?body:JSON.stringify(body)}:{cache:'no-store'})
 if(!r.ok)throw Error(({403:'Accès refusé ou session expirée. Rouvre Admin.',409:'Catalogue modifié ailleurs. Rouvre Admin pour actualiser.',400:'Vérifie les champs et les fichiers de données (25 Mo maximum).'})[r.status]||'Service indisponible. Réessaie.')
 return r.json()
}
async function load(){state=await api('');if(state.data)items=state.data;render()}
function dashboard(note=''){modal.close();if(window.openProducts)window.openProducts(note)}
function listProducts(q){listing.innerHTML=items.filter(x=>x.name.toLowerCase().includes(q.toLowerCase())).map(x=>`<div class=line>${photo(x)}<div>${esc(x.name)}<small>${x.live?'En ligne':'Brouillon'} · ${Object.keys(x.formats).join(' / ')}</small></div>${money(x.price)}<div class="productActions"><button onclick="edit(${x.id})">Modifier ↗</button><button onclick="withdraw(${x.id})">${x.live?'Retirer':'Supprimer'}</button></div></div>`).join('')||'<p>Aucun produit.</p>'}
async function save(next,note){let r=await api('save',{items:next,version:state.version});state.version=r.version;items=next;render();dashboard(note)}
function withdraw(id){
 const x=find(id)
 if(!x)return
 show(x.live?'Retirer ce produit ?':'Supprimer ce brouillon ?',`<h3>${esc(x.name)}</h3>
 ${x.live?'<p>La mise hors ligne conserve la fiche en brouillon. Tu pourras la republier depuis Modifier.</p><button class=red id=hideProduct>Mettre hors ligne</button>':''}
 <p>La suppression efface la fiche du catalogue. Les anciennes commandes restent accessibles.</p>
 <button id=deleteProduct>Supprimer la fiche</button> <button onclick="modal.close()">Annuler</button>`)
 async function apply(remove){
  const buttons=panel.querySelectorAll('button')
  buttons.forEach(b=>b.disabled=true)
  try{
   await save(remove?items.filter(y=>y.id!==id):items.map(y=>y.id===id?{...y,live:false}:y),remove?'Fiche supprimée.':'Produit mis hors ligne.')
  }catch(e){msg.textContent=e.message;buttons.forEach(b=>b.disabled=false)}
 }
 if(x.live)document.getElementById('hideProduct').onclick=()=>apply(false)
 document.getElementById('deleteProduct').onclick=()=>{
  show('Suppression définitive',`<p>Supprimer la fiche « ${esc(x.name)} » du catalogue ? Cette action est irréversible.</p><button class=red id=confirmDelete>Confirmer la suppression</button><button onclick="modal.close()">Annuler</button>`)
  document.getElementById('confirmDelete').onclick=()=>apply(true)
 }
}
function edit(id){
 const x=find(id)||{id:Date.now(),name:'',price:'',tables:[],desc:'',image:'',formats:{},live:false}
 let image=x.image,blob
 show(id===undefined?'Nouveau produit':'Modifier le produit',`<button onclick="dashboard()">← Catalogue</button><form id=editor><div class=fields><div>
 <label>Nom du produit<input required maxlength=70 name=titleField value="${esc(x.name)}"></label>
 <label>Prix en euros<input required type=number min=0 step=.01 max=999999 name=cost value="${x.price}"></label>
 <label>Description<textarea required rows=4 maxlength=1500 name=details>${esc(x.desc)}</textarea></label>
 <label>Tables ou champs séparés par des virgules<textarea required rows=3 maxlength=1500 name=tablesField>${esc(x.tables.join(', '))}</textarea></label>
 <label>Visibilité<select name=visibility><option value=draft>Brouillon</option><option value=live ${x.live?'selected':''}>En ligne</option></select></label>
 </div><div><figure id=preview>${photo(x)}</figure><div class=row><h3 id=previewName></h3><b id=previewPrice></b></div>
 <label>Image du produit · JPG, PNG ou WebP<input type=file accept="image/jpeg,image/png,image/webp" id=picture></label><button type=button id=resetPic>Image par défaut</button>
 <h3>Fichiers et formats</h3><p>25 Mo maximum par fichier. Avec un seul format, le client reçoit directement ce fichier. Avec plusieurs formats, il choisit la version. Chaque format publié crée automatiquement un filtre dans la boutique. Utilise uniquement des modèles vides.</p>
 <div id=existing>${Object.keys(x.formats).map(e=>`<label class=file><input type=checkbox checked value="${e}"> ${label(e)}</label>`).join('')}</div>
 ${Object.keys(x.formats).length?'<p>Décoche un format pour le retirer.</p>':''}
 <label class=upload>+ Ajouter des fichiers<input type=file multiple id=uploads></label>
 <div id=pending></div></div></div>
 <div class=row><button class=red id=commit>Enregistrer</button>${id===undefined?'':'<button type=button id=removeItem>Retirer</button>'}</div></form>`,true)
 const f=editor,submit=commit,queue=new Map()
 uploads.onchange=()=>{
 for(let file of uploads.files){
 let ext=file.name.split('.').pop().toUpperCase()
 if(!file.name.includes('.')||!/^[A-Z0-9][A-Z0-9_-]{0,23}$/.test(ext)||!file.size||file.size>25000000||/^(XLS[XBM]?|EXE|BAT|CMD|COM|SCR|DLL|MSI|PS1|SH|VBS|JS|HTML?|SVG|LNK|APP|JAR|APK|PHP|PY|TOUT)$/.test(ext)){msg.textContent='Extension de données ou taille incorrecte pour '+file.name;continue}
 let row=document.createElement('div');row.className='file'
 row.innerHTML='<small>'+esc(file.name)+'</small><select aria-label="Format du fichier">'+(ext==='SQL'?['SQL',...engines]:[ext]).map(e=>'<option value="'+e+'">'+label(e)+'</option>').join('')+'</select><button type=button>Retirer</button>'
 row.querySelector('button').onclick=()=>{queue.delete(row);row.remove()}
 pending.append(row);queue.set(row,file)
 }
 uploads.value=''
 }

 f.oninput=()=>{previewName.textContent=f.titleField.value||'Aperçu';previewPrice.textContent=money(Number(f.cost.value))};f.oninput()
 resetPic.onclick=()=>{image='';blob=null;picture.value='';preview.innerHTML=art(x.id%6)}
 picture.onchange=async()=>{let file=picture.files[0];if(!file)return
 submit.disabled=true
 try{if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>10000000)throw Error()
 let im=await createImageBitmap(file),c=document.createElement('canvas'),s=Math.min(1,1200/Math.max(im.width,im.height));c.width=im.width*s;c.height=im.height*s;c.getContext('2d').drawImage(im,0,0,c.width,c.height);im.close();blob=await new Promise(r=>c.toBlob(r,'image/jpeg',.88));preview.innerHTML='<img src="'+URL.createObjectURL(blob)+'">';msg.textContent=''
 }catch{msg.textContent='Image non valide. Choisis une image de moins de 10 Mo.';picture.value=''}finally{submit.disabled=false}}
 if(id!==undefined)removeItem.onclick=()=>withdraw(id)
 f.onsubmit=async ev=>{ev.preventDefault();submit.disabled=true;submit.textContent='Enregistrement…'
 try{const formats={},tables=f.tablesField.value.split(',').map(t=>t.trim()).filter(Boolean)
 if(!tables.length||!f.titleField.value.trim())throw Error('Indique le nom et les champs.')
 for(let box of existing.querySelectorAll('input:checked'))formats[box.value]=x.formats[box.value]
 const files=new Map()
 for(let [row,file] of queue){let e=row.querySelector('select').value;if(files.has(e))throw Error('Un seul fichier par format. Regroupe les fichiers '+e+' dans une archive ZIP.');files.set(e,file)}
 for(let [e,file] of files)formats[e]=(await api('bin',file)).url
 if(!Object.keys(formats).length)throw Error('Ajoute au moins un fichier de données.')
 if(blob)image=(await api('jpg',blob)).url
 const obj={id:x.id,name:f.titleField.value.trim(),price:Number(f.cost.value),desc:f.details.value.trim(),tables,image,formats,live:f.visibility.value==='live'}
 await save(id===undefined?[obj,...items]:items.map(y=>y.id===id?obj:y),'Produit enregistré.')
 }catch(e){msg.textContent=e.message}finally{submit.disabled=false;submit.textContent='Enregistrer'}}
}

function isActivation(){return /^\/activation\/?$/.test(location.pathname)}
function activateOwner(profile){
 if(!profile.username)return account()
 if(profile.role==='owner')return location.replace('/admin')
 show('Activation unique',`<p>Tu vas associer les droits de propriétaire au compte <b>${esc(profile.username)}</b>. Vérifie ce pseudo avant de confirmer.</p><form id="bindOwner"><label>Code administrateur actuel<input type="password" autocomplete="off" required minlength="20" maxlength="128" id="activationKey"></label><button class="red">Activer mon compte</button></form><button id="switchAccount">Changer de compte</button>`)
 document.getElementById('switchAccount').onclick=async()=>{try{await memberCall('logout',{});setMember({});account()}catch(e){msg.textContent=e.message}}
 document.getElementById('bindOwner').onsubmit=async ev=>{
 ev.preventDefault()
 const button=ev.target.querySelector('button');button.disabled=true
 try{
 await memberCall('activate',{username:profile.username,pass:document.getElementById('activationKey').value})
 location.replace('/')
 }catch(e){msg.textContent=e.message;button.disabled=false}
 }
}
if(document.getElementById('memberName')){
 load().then(async()=>{
 const profile=await memberCall('me')
 setMember(profile)
 if(location.hash==='#test'&&find(990001)?.live)product(990001)
 else if(isActivation())activateOwner(profile)
 else if(location.hash==='#connexion'){history.replaceState(null,'','/');if(!user)account()}
 }).catch(()=>{show('Service indisponible','<p>Actualise la page.</p>')})
 window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
 window.addEventListener('focus',()=>{if(user&&!modal.open)memberCall('me').then(setMember).catch(()=>setMember({}))})
}
