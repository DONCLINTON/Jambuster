import {useEffect} from 'react'
import {MapContainer,Marker,TileLayer,Tooltip,useMap,useMapEvents} from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
const center=[0.3476,32.5825]
const make=(t,c)=>L.divIcon({className:'jb-pin-wrap',iconSize:[30,30],iconAnchor:[15,15],html:'<div class="jb-pin" style="background:'+c+'">'+t+'</div>'})
const icons={pickup:make('A','#111111'),dest:make('B','#9c8250'),boda:make('R','#3a3a3a'),driver:make('D','#6b5a37')}
function Clicks({onPick}){useMapEvents({click:e=>onPick([e.latlng.lat,e.latlng.lng])});return null}
function Fit({points}){const map=useMap();const key=points.map(p=>p.id).join('|');useEffect(()=>{if(points.length===1)map.setView(points[0].position,15);if(points.length>1)map.fitBounds(points.map(p=>p.position),{padding:[35,35]})},[key,map]);return null}
export default function TripMap({points=[],onPick}){return <div className="trip-map"><MapContainer center={center} zoom={13} scrollWheelZoom><TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"/>{points.map(p=><Marker key={p.id} position={p.position} icon={icons[p.type]||icons.pickup}><Tooltip>{p.label}</Tooltip></Marker>)}{onPick&&<Clicks onPick={onPick}/>}<Fit points={points}/></MapContainer></div>}
