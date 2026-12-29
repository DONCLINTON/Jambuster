import {useCallback,useEffect,useRef,useState} from 'react'
import {supabase} from './supabase'
export const SERVICES={boda:{title:'Boda ride',text:'A rider takes you to your destination.'},driver:{title:'Professional driver',text:'A driver takes your car there. You arrange your own transport.'},combined:{title:'Combined rescue',text:'A boda takes you while a driver brings your car.'}}
export const KIND={boda:'Boda rider',driver:'Professional driver'}
export const STATUS={open:'Looking for a provider',accepted:'On the way to pickup',arrived:'At pickup',in_progress:'Trip in progress',completed:'Completed',cancelled:'Cancelled'}
export const ACTIVE=['open','accepted','arrived','in_progress']
export const ugx=n=>'UGX '+Number(n).toLocaleString('en-UG')
export const one=v=>Array.isArray(v)?v[0]:v
export function distanceKm(a,b){const r=d=>d*Math.PI/180;const x=Math.sin(r(b[0]-a[0])/2)**2+Math.cos(r(a[0]))*Math.cos(r(b[0]))*Math.sin(r(b[1]-a[1])/2)**2;return Math.round(1.3*12742*Math.asin(Math.sqrt(x))*10)/10}
export const fareFor=(r,km)=>Math.max(r.minimum_ugx,Math.ceil((r.base_ugx+r.per_km_ugx*km)/500)*500)
export async function call(name,args){const {data,error}=await supabase.rpc(name,args);if(error)throw error;return data}
export async function unwrap(q){const {data,error}=await q;if(error)throw error;return data}
export function usePoll(load,ms=5000){const [data,setData]=useState(null),[error,setError]=useState(''),seq=useRef(0);const refresh=useCallback(async()=>{const n=++seq.current;try{const d=await load();if(n===seq.current){setData(d);setError('')}}catch(e){if(n===seq.current)setError(e.message||'Connection problem')}},[load]);useEffect(()=>{refresh();const t=setInterval(()=>{if(!document.hidden)refresh()},ms);return()=>{clearInterval(t);seq.current++}},[refresh,ms]);return {data,error,refresh}}
