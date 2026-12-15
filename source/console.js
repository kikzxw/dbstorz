const $=id=>document.getElementById(id)
const titles={home:'Vue d’ensemble',members:'Utilisateurs',carts:'Paniers actifs',history:'Historique des paniers',orders:'Commandes',activity:'Journal d’activité',products:'Produits'}
const icons=['◫','◎','▱','↺','▤','≋','◇']
const roles={member:'Membre',support:'Support',manager:'Gestionnaire',owner:'Propriétaire'}
const events={owner_link:'Activation propriétaire',register:'Inscription',login:'Connexion',logout:'Déconnexion',add:'Ajout au panier',remove:'Sortie du panier',order:'Commande archivée',download:'Téléchargement',access:'Accès modifié',revoke:'Sessions fermées',catalog:'Catalogue modifié',admin_login:'Connexion admin',admin_logout:'Déconnexion admin'}
const when=v=>v?new Date(v.replace(' ','T')+'Z').toLocaleString('fr-FR',{dateStyle:'short',timeStyle:'short'}):'—'
let actor=null,view='home',selected=null,pageNo=0,searchTerm='',kind='',generation=0
function options(map,v){return Object.entries(map).map(([k,t])=>`<option value="${k}" ${k===v?'selected':''}>${t}</option>`).join('')}
function login(){location.replace('/')}
function navigate(next,id=null,filter=''){
 view=next;selected=id;searchTerm='';kind=filter;pageNo=0
 history.replaceState(null,'','#'+next+(id?'/'+id:''))
 return refreshPage()
}
const badge=x=>x.suspended?'<span class="pill off">Suspendu</span>':'<span class="pill">Actif</span>'
const personLink=x=>`<button class="link" onclick="navigate('activity',${x.member_id??x.id})">${esc(x.username)}</button>`
function describe(key){
 const [id,e]=key.split(':'),x=find(id)
 return esc((x?.name||'Produit n° '+id)+' · '+e)
}
function detail(x){
 if(['add','remove'].includes(x.event))return describe(x.detail)
 if(x.event==='access'){const [r,status]=x.detail.split(' · ');return 'Propriétaire → '+esc(roles[r]||r)+' · '+esc(status)}
 return esc(x.detail||'—')
}
function table(rows){
 if(!rows.length)return '<div class="box"><p>Aucun résultat pour cette sélection.</p></div>'
 let cols,body
 if(view==='members'){
 cols=['Compte','Rôle','État','Inscrit le','Dernière connexion','Panier','Commandes']
 body=x=>[personLink(x),roles[x.role],badge(x),when(x.created_at),when(x.last_login),x.cart,x.orders]
 }else if(view==='orders'){
 cols=['Membre','Date','Statut','Commande','Total','Détail / paiement']
 body=x=>{
 const lines=x.items?JSON.parse(x.items).map(i=>esc(i.name)+' · '+esc(i.format||i.key?.split(':')[1]||'')+' · '+money(i.cents/100)):JSON.parse(x.files).map(esc)
 const status={awaiting_payment:'Devis sans paiement soumis',pending:'Vérification automatique',paid:'Confirmée',rejected:'Refusée',expired:'Expirée · à vérifier',legacy:'Archive historique'}[x.status]||'Inconnu'
 const payment=x.status==='legacy'?'Archive sans paiement':esc(x.currency)+' · '+esc(x.payment_amount)+' · '+esc(x.destination)+(x.transaction_id?' · TX '+esc(x.transaction_id):' · Hash non soumis')+(x.status==='pending'?' · Confirmations '+Number(x.confirmations||0)+' / '+({BTC:2,ETH:12,LTC:6}[x.currency]||'?'):'')+(x.verification_error?' · '+esc(x.verification_error):'')
 const actions=x.status==='pending'&&actor.role==='owner'?`<p><button class="red" onclick="reviewPayment('${esc(x.id)}','paid')">Confirmer après vérification</button> <button onclick="reviewPayment('${esc(x.id)}','rejected')">Refuser</button></p>`:['rejected','expired'].includes(x.status)&&actor.role==='owner'?`<p><button class="red" onclick="reviewPayment('${esc(x.id)}','paid')">Confirmer après vérification</button></p>`:''
 return [personLink(x),when(x.created_at),status,esc(x.id),money(x.total_cents/100),'<details><summary>'+lines.length+(x.items?' article(s)':' fichier(s)')+'</summary>'+lines.join('<br>')+'<small>'+payment+'</small>'+actions+'</details>']
 }
 }else if(view==='carts'){
 cols=['Membre','Sélection','Articles','Total actuel']
 body=x=>{const keys=JSON.parse(x.items);return [personLink(x),keys.map(describe).join('<br>'),keys.length,money(keys.reduce((a,k)=>a+(find(k.split(':')[0])?.price||0),0))]}
 }else{
 cols=['Date','Compte','Événement','Détail']
 body=x=>[when(x.created_at),x.member_id?personLink(x):'Propriétaire',events[x.event]||esc(x.event),detail(x)]
 }
 return '<div class="sheet"><table><thead><tr>'+cols.map(c=>'<th>'+c+'</th>').join('')+'</tr></thead><tbody>'+rows.map(x=>'<tr>'+body(x).map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'
}
function overview(d){
 let cards=[['members','Utilisateurs',d.stats.members],['members','Avec session valide',d.stats.signed],['carts','Paniers actifs',d.stats.carts],['orders','Commandes archivées',d.stats.orders]]
 let bars=Array.from({length:7},(_,i)=>{let day=new Date(Date.now()-(6-i)*86400000).toISOString().slice(0,10);return [day.slice(8)+'/'+day.slice(5,7),d.days.find(x=>x.day===day)?.n||0]})
 const max=Math.max(1,...bars.map(x=>x[1]))
 return '<div class="stats">'+cards.map(([s,t,n])=>`<button onclick="navigate('${s}',null,'${t==='Avec session valide'?'connected':''}')">${t}<b>${n}</b></button>`).join('')+'</div><div class="box"><div class="row"><h2>Activité sur 7 jours</h2><small>ÉVÉNEMENTS · UTC</small></div><div class="chart">'+bars.map(([day,n])=>`<div class="bar">${n}<div style="height:${Math.max(2,n*92/max)}px"></div><small>${day}</small></div>`).join('')+'</div></div><div class="row"><h2>Derniers événements</h2><button onclick="navigate(\'activity\')">Tout voir →</button></div>'+table(d.rows.slice(0,8))
}
function profile(p){
 return `<div class="box"><div class="row"><h2>${esc(p.username)} · #${p.id}</h2>${badge(p)}<button onclick="navigate('members')">Tous les membres</button></div>
 <p>${roles[p.role]} · Inscrit le ${when(p.created_at)} · Sessions actives (${p.sessions}) · Panier (${p.cart}) · Commandes (${p.orders})</p>
 ${actor.role==='owner'&&actor.id!==p.id?`<div class="tools"><select id="newRole" aria-label="Rôle">${options({member:'Membre',support:'Support',manager:'Gestionnaire'},p.role)}</select><select id="newStatus" aria-label="Statut">${options({active:'Actif',suspended:'Suspendu'},p.suspended?'suspended':'active')}</select><button class="red" onclick="modify('access')">Enregistrer</button><button onclick="modify('revoke')">Fermer les sessions</button></div><small>Support · consultation des dossiers. Gestionnaire · consultation et modification des produits. Toute modification ferme les sessions.</small>`:''}</div>
 <div class="tabs">${['activity','carts','history','orders'].map(v=>`<button class="${view===v?'active':''}" onclick="navigate('${v}',${p.id})">${titles[v]}</button>`).join('')}</div>`
}
async function modify(operation){
 const id=selected, role=$('newRole').value,suspended=$('newStatus').value==='suspended'
 show('Confirmer',`<p>${operation==='access'?'Nouveau rôle pour le membre #'+id+' · '+roles[role]+' · '+(suspended?'Suspendu':'Actif')+'. ':''}Toutes les sessions du membre #${id} seront fermées.</p><button class="red" id="applyChange">Confirmer</button> <button onclick="modal.close()">Annuler</button>`)
 $('applyChange').onclick=async()=>{try{$('applyChange').disabled=true;await api('console',{id,operation,role,suspended});modal.close();await refreshPage('Modification enregistrée.')}catch(e){$('msg').textContent=e.message}}
}
function toolsBar(){
 const filter=view==='members'?{connected:'Avec session valide',owner:'Propriétaire',member:'Membres',support:'Support',manager:'Gestionnaires',suspended:'Suspendus'}:view==='activity'?events:view==='history'?{add:events.add,remove:events.remove,order:events.order}:null
 return `<form class="tools" id="filters">${selected?'':`<input type="search" maxlength="80" id="term" placeholder="Rechercher un pseudo" value="${esc(searchTerm)}">`}${filter?`<select id="kind" aria-label="Filtre"><option value="">Tous</option>${options(filter,kind)}</select>`:''}${!selected||filter?'<button>Filtrer</button>':''}</form>`
}
async function refreshPage(note=''){
 const seq=++generation
 try{
 const d=await api('console',{section:view,id:selected,page:pageNo,search:searchTerm,kind})
 if(seq!==generation)return
 actor=d.actor
 $('feedback').textContent=note
 $('identity').textContent=roles[actor.role].toUpperCase()+' / '+actor.username
 $('leave').hidden=$('refresh').hidden=false
 $('sections').innerHTML=Object.entries(titles).map(([key,title],i)=>key==='products'&&actor.role==='support'?'':`<a href="#${key}" class="${view===key?'active':''}" onclick="event.preventDefault();navigate('${key}')"><i>${icons[i]}</i>${title}</a>`).join('')
 $('pageTitle').textContent=selected?'Fiche utilisateur':titles[view]
 await load()
 if(seq!==generation)return
 if(view==='products'){
 $('content').innerHTML='<div class="row"><input type="search" placeholder="Rechercher un produit" oninput="listProducts(this.value)"><button class="red" onclick="edit()">+ Ajouter un produit</button></div><div class="sheet" id="listing"></div>'
 listProducts('');return
 }
 if(view==='home'){$('content').innerHTML=overview(d);return}
 const hint=view==='orders'?'Archives des commandes sans encaissement.':view==='activity'||view==='history'?'Journal sur 90 jours à partir de son activation. Les sorties comprennent les paniers vidés à la commande.':''
 $('content').innerHTML=(d.person?profile(d.person):'')+(hint?'<p>'+hint+'</p>':'')+toolsBar()+table(d.rows)+`<div class="pager"><button ${pageNo?'':'disabled'} onclick="stepPage(-1)">← Précédent</button><small>PAGE ${pageNo+1}</small><button ${d.more?'':'disabled'} onclick="stepPage(1)">Suivant →</button></div>`
 $('filters').onsubmit=e=>{e.preventDefault();searchTerm=$('term')?.value.trim()||'';kind=$('kind')?.value||'';pageNo=0;refreshPage()}
 }catch(e){if(seq!==generation)return;if(e.message.includes('Accès refusé'))login();else $('feedback').textContent=e.message}
}
function stepPage(step){pageNo+=step;refreshPage()}
window.openProducts=note=>refreshPage(note)
$('refresh').onclick=()=>refreshPage()
$('leave').onclick=async()=>{try{await memberCall('logout',{});generation++;login()}catch(e){$('feedback').textContent=e.message}}
const [initial,uid]=location.hash.slice(1).split('/')
if(Object.hasOwn(titles,initial))view=initial
if(['carts','history','activity','orders'].includes(view)&&/^\d+$/.test(uid))selected=Number(uid)
window.addEventListener('pageshow',e=>{if(e.persisted)refreshPage()})
refreshPage()
