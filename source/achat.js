const tabs=[...document.querySelectorAll('[role=tab]')]
const panel=document.getElementById('details')
const photo=panel.querySelector('img')
const actions=document.getElementById('actions')
const statusText=document.getElementById('status')
const mobile=matchMedia('(max-width:740px)')
function orient(){
 document.querySelector('[role=tablist]').setAttribute('aria-orientation',mobile.matches?'horizontal':'vertical')
}
orient()
mobile.addEventListener('change',orient)
function selectServer(index){
 const tab=tabs[index]
 const invite=invitations[index]
 tabs.forEach(t=>{
  t.setAttribute('aria-selected',String(t===tab))
  t.tabIndex=t===tab?0:-1
 })
 panel.setAttribute('aria-labelledby',tab.id)
 const serverName=tab.querySelector('.serverName').textContent
 panel.querySelector('h2').textContent=serverName
 statusText.textContent=''
 photo.hidden=actions.hidden=!invite
 const placeholder=panel.querySelector('strong')
 placeholder.hidden=!!invite
 placeholder.textContent='0'+(index+1)
 const message=document.getElementById('message')
 const links=actions.querySelectorAll('a')
 if(invite){
  photo.src=invite.image
  photo.alt='QR code Discord du serveur '+serverName
  links.forEach(a=>a.href=invite.url)
  links[1].textContent=invite.url.slice(8)
  message.textContent='Scanne le QR code ou utilise le lien pour rejoindre le serveur '+serverName+'.'
 }else{
  photo.removeAttribute('src')
  photo.alt=''
  links.forEach(a=>a.removeAttribute('href'))
  links[1].textContent=''
  message.textContent='L’invitation du serveur '+serverName+' n’est pas encore disponible.'
 }
 if(!matchMedia('(prefers-reduced-motion: reduce)').matches)panel.animate([{opacity:.55,transform:'translateY(5px)'},{opacity:1,transform:'none'}],{duration:200})
}
tabs.forEach((tab,i)=>{
 tab.onclick=()=>selectServer(i)
 tab.onkeydown=e=>{
  const next={ArrowDown:(i+1)%3,ArrowUp:(i+2)%3,ArrowRight:(i+1)%3,ArrowLeft:(i+2)%3,Home:0,End:2}[e.key]
  if(next===undefined)return
  e.preventDefault()
  tabs[next].focus()
  selectServer(next)
 }
})
document.getElementById('copy').onclick=async()=>{
 const url=actions.querySelector('a').href
 try{
  await navigator.clipboard.writeText(url)
  if(actions.querySelector('a').href===url)statusText.textContent='Lien copié.'
 }catch{statusText.textContent='Sélectionne le lien pour le copier.'}
}
selectServer(0)
