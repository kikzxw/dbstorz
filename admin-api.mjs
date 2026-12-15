const logEntry=(db,id,event,detail='')=>query(db,'INSERT INTO activity(member_id,event,detail) VALUES(?,?,?)',id,event,detail)
async function consoleApi(req,db,actor,products){
 if(!actor)return error('Connexion requise.',403)
 const {section='home',id=null,page=0,search='',kind='',operation,role,suspended}=await req.json()
 if(!Number.isSafeInteger(page)||page<0||page>100000||typeof search!=='string'||search.length>80||typeof kind!=='string'||(id!==null&&(!Number.isSafeInteger(id)||id<1)))return error('Filtre incorrect.')
 const owner=actor.role==='owner'
 const profile=async()=>query(db,`SELECT m.id,m.username,m.created_at,CASE WHEN m.id=(SELECT member_id FROM store_owner WHERE singleton=1) THEN 'owner' ELSE coalesce(a.role,'member') END role,coalesce(a.suspended,0) suspended,
 (SELECT count(*) FROM sessions WHERE member_id=m.id AND expires_at>unixepoch()) sessions,
 (SELECT count(*) FROM demo_orders WHERE member_id=m.id) orders,
 (SELECT count(*) FROM cart_items WHERE member_id=m.id) cart
 FROM members m LEFT JOIN member_access a ON a.member_id=m.id WHERE m.id=?`,id).first()
 if(operation){
 if(!owner)return error('Accès propriétaire requis.',403)
 if(id===actor.id)return error('Le compte propriétaire est protégé.',403)
 const target=await profile()
 if(!target)return error('Membre introuvable.',404)
 const batch=[]
 if(operation==='access'){
 if(!['member','support','manager'].includes(role)||typeof suspended!=='boolean')return error('Rôle ou statut invalide.')
 batch.push(query(db,'INSERT INTO member_access VALUES(?,?,?) ON CONFLICT(member_id) DO UPDATE SET role=excluded.role,suspended=excluded.suspended',id,role,Number(suspended)))
 batch.push(logEntry(db,id,'access',role+(suspended?' · suspendu':' · actif')))
 }else if(operation!=='revoke')return error('Action inconnue.')
 batch.push(query(db,'DELETE FROM sessions WHERE member_id=?',id),logEntry(db,id,'revoke'))
 await db.batch(batch)
 return json({ok:true})
 }
 const result={actor,rows:[],page,more:false}
 if(id!==null){
 result.person=await profile()
 if(!result.person)return error('Membre introuvable.',404)
 }
 const args=[id,id,search,kind,kind,21,20*page]
 const filter="WHERE (? IS NULL OR m.id=?) AND instr(lower(m.username),lower(?))>0 "
 const options=" LIMIT ? OFFSET ?"
 let stmt
 if(section==='home'){
 result.stats=await db.prepare(`SELECT (SELECT count(*) FROM members) members,(SELECT count(DISTINCT member_id) FROM cart_items) carts,(SELECT count(*) FROM demo_orders) orders,(SELECT count(DISTINCT member_id) FROM sessions WHERE expires_at>unixepoch()) signed`).first()
 result.days=(await db.prepare("SELECT substr(created_at,1,10) day,count(*) n FROM activity WHERE created_at>=date('now','-6 day') GROUP BY 1 ORDER BY 1").all()).results
 }
 if(section==='members'){
 stmt=query(db,`SELECT m.id,m.username,m.created_at,CASE WHEN m.id=(SELECT member_id FROM store_owner WHERE singleton=1) THEN 'owner' ELSE coalesce(a.role,'member') END role,coalesce(a.suspended,0) suspended,
 (SELECT max(created_at) FROM activity WHERE member_id=m.id AND event IN ('login','register')) last_login,
 (SELECT count(*) FROM demo_orders WHERE member_id=m.id) orders,
 (SELECT count(*) FROM cart_items WHERE member_id=m.id) cart
 FROM members m LEFT JOIN member_access a ON a.member_id=m.id `+filter+"AND (?='' OR CASE WHEN m.id=(SELECT member_id FROM store_owner WHERE singleton=1) THEN 'owner' ELSE coalesce(a.role,'member') END=? OR (?='suspended' AND a.suspended=1) OR (?='connected' AND EXISTS (SELECT 1 FROM sessions WHERE member_id=m.id AND expires_at>unixepoch()))) ORDER BY m.id DESC"+options,...args.slice(0,5),kind,kind,21,page*20)
 }else if(section==='orders'){
 stmt=query(db,`SELECT o.id,o.member_id,m.username,o.created_at,o.total_cents,o.files,l.items FROM demo_orders o JOIN members m ON m.id=o.member_id LEFT JOIN order_lines l ON o.id=l.order_id `+filter+"ORDER BY o.rowid DESC"+options,id,id,search,21,page*20)
 }else if(section==='carts'){
 stmt=query(db,'SELECT m.id member_id,m.username,json_group_array(c.item) items FROM cart_items c JOIN members m ON m.id=c.member_id '+filter+'GROUP BY m.id ORDER BY max(c.rowid) DESC'+options,id,id,search,21,page*20)
 }else if(['activity','history','home'].includes(section)){
 stmt=query(db,`SELECT a.id,a.created_at,a.member_id,a.event,a.detail,coalesce(m.username,'Administration') username FROM activity a LEFT JOIN members m ON m.id=a.member_id
 WHERE a.created_at>=datetime('now','-90 days') AND (? IS NULL OR m.id=?) AND instr(lower(coalesce(m.username,'Administration')),lower(?))>0 AND (?='' OR a.event=?) `+(section==='history'?"AND a.event IN ('add','remove','order') ":'')+'ORDER BY a.id DESC'+options,...args)
 }else if(section!=='products'||actor.role==='support')return error('Accès refusé.',403)
 if(stmt){
 const rows=(await stmt.all()).results
 result.more=rows.length>20
 result.rows=rows.slice(0,20)
 }
 return json(result)
}
