// The only file with Firebase code. The game loads it when a player signs in or opens the family table.
import { initializeApp } from 'firebase/app'
import { initializeAuth, indexedDBLocalPersistence, browserPopupRedirectResolver, connectAuthEmulator, getRedirectResult, GoogleAuthProvider, signInWithRedirect, signInWithCredential, signOut } from 'firebase/auth'
import { addDoc, collection, connectFirestoreEmulator, doc, getDoc, getDocs, getFirestore, limit, query, serverTimestamp, setDoc, where, writeBatch } from 'firebase/firestore/lite'

let auth,db
// Firebase Hosting supplies the public settings. Keep a copy for a start without a network.
async function settings() {
  if(LOCAL) return {apiKey:'local',projectId:'demo-cold-signal'}
  const key='cold-signal:firebase'
  try {
    const reply=await fetch('/__/firebase/init.json')
    if(!reply.ok) throw new Error('No Firebase settings')
    const text=await reply.text(),config=JSON.parse(text)
    localStorage.setItem(key,text)
    return config
  } catch(error) {
    const text=localStorage.getItem(key)
    if(!text) throw error
    return JSON.parse(text)
  }
}
export async function open(returning) {
  const app=initializeApp(await settings())
  auth=initializeAuth(app,{persistence:indexedDBLocalPersistence})
  db=getFirestore(app)
  if(LOCAL) {
    connectAuthEmulator(auth,'http://127.0.0.1:9099',{disableWarnings:true})
    connectFirestoreEmulator(db,'127.0.0.1',8080)
  }
  await auth.authStateReady()
  if(returning) await getRedirectResult(auth,browserPopupRedirectResolver)
}
export const account=()=>auth.currentUser && {id:auth.currentUser.uid,name:auth.currentUser.displayName??''}
// The login page has the same address as the game, so Safari keeps the result.
export function enter(email) {
  if(LOCAL) return signInWithCredential(auth,GoogleAuthProvider.credential(JSON.stringify({sub:email,email,email_verified:true,name:email.split('@')[0]})))
  const google=new GoogleAuthProvider()
  google.setCustomParameters({prompt:'select_account'})
  return signInWithRedirect(auth,google,browserPopupRedirectResolver)
}
export const leave=()=>signOut(auth)

const place=folder=>doc(db,folder,auth.currentUser.email.toLowerCase())
export async function role() {
  const player=(await getDoc(place('family'))).data()
  if(player) return player.role==='owner'?'owner':'player'
  return (await getDoc(place('requests'))).exists()?'waiting':'guest'
}
export const ask=name=>setDoc(place('requests'),{name,at:serverTimestamp()})
export const requests=async()=>(await getDocs(query(collection(db,'requests'),limit(20)))).docs.map(d=>({email:d.id,name:d.data().name}))
export function decide(email,approve) {
  const batch=writeBatch(db)
  if(approve) batch.set(doc(db,'family',email),{})
  return batch.delete(doc(db,'requests',email)).commit()
}

export async function pull() {
  const found=await getDoc(doc(db,'users',account().id))
  return found.data() ?? {}
}
export const push=data=>setDoc(doc(db,'users',account().id),data,{merge:true})
const results=async rule=>(await getDocs(query(collection(db,'scores'),rule,limit(50)))).docs.map(d=>d.data())
export const table=chapter=>results(where('chapter','==',chapter))
export const mine=()=>results(where('uid','==',account().id))
export function submit(chapter,name,{time,alarms,kills}) {
  const uid=account().id
  return setDoc(doc(db,'scores',chapter+'_'+uid),{uid,name,chapter,time,alarms,kills})
}
export const report=data=>addDoc(collection(db,'reports'),{...data,uid:account().id,at:serverTimestamp()})
