import { useEffect, useState } from 'react'
import { MapContainer, Marker, Popup, TileLayer, useMap } from 'react-leaflet'
import L from 'leaflet'
import { ArrowLeft, LocateFixed, MapPin, Radio, RadioTower } from 'lucide-react'
import 'leaflet/dist/leaflet.css'

const kampala = [-0.3136, 32.5811]
const userIcon = L.divIcon({
  className: 'gps-marker-wrap',
  html: '<div class="gps-marker"><span></span></div>',
  iconSize: [28, 28],
  iconAnchor: [14, 14]
})

function Recenter({ position }) {
  const map = useMap()
  useEffect(() => {
    if (position) map.flyTo(position, 16, { duration: 1 })
  }, [position, map])
  return null
}

export default function MapGpsTest() {
  const [position, setPosition] = useState(null)
  const [watching, setWatching] = useState(false)
  const [message, setMessage] = useState('Map ready. Allow location access to test your phone GPS.')
  const [accuracy, setAccuracy] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => {
    if (!watching) return
    if (!navigator.geolocation) {
      setError('This browser does not support GPS location.')
      setWatching(false)
      return
    }
    setMessage('Waiting for your phone GPS signal…')
    const id = navigator.geolocation.watchPosition(
      (p) => {
        const next = [p.coords.latitude, p.coords.longitude]
        setPosition(next)
        setAccuracy(Math.round(p.coords.accuracy))
        setMessage('GPS is active. Your position is updating on the map.')
        setError('')
      },
      (e) => {
        setError(e.code === 1 ? 'Location permission was denied. Allow location access in your browser settings.' : e.code === 2 ? 'Your current location could not be determined. Check that device location is enabled.' : 'GPS request timed out. Try again in an area with a clearer signal.')
        setWatching(false)
      },
      { enableHighAccuracy: true, maximumAge: 3000, timeout: 20000 }
    )
    return () => navigator.geolocation.clearWatch(id)
  }, [watching])
  function toggleGps() {
    if (watching) {
      setWatching(false)
      setMessage('Live GPS sharing stopped.')
    } else {
      setError('')
      if (!window.isSecureContext) {
        setError('GPS requires a secure HTTPS connection. Open JAM BUSTER using its Netlify HTTPS address.')
        return
      }
      setWatching(true)
    }
  }
  return <main className="gps-page">
    <div className="gps-heading">
      <a className="gps-back" href="/"><ArrowLeft size={17}/> Back to JAM BUSTER</a>
      <div className="eyebrow">JAM BUSTER MAP SYSTEM</div>
      <h1>Map and GPS test</h1>
      <p>Test the live map and your phone's location before we connect rider and car driver tracking.</p>
    </div>
    <div className="gps-panel">
      <div className="gps-map-wrap">
        <MapContainer center={kampala} zoom={13} scrollWheelZoom={true}>
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>'
            url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          {position && <Marker position={position} icon={userIcon}><Popup>Your current phone location</Popup></Marker>}
          <Recenter position={position}/>
        </MapContainer>
        <div className="gps-map-label"><MapPin size={14}/> Kampala map</div>
      </div>
      <div className="gps-controls">
        <div className="gps-status"><span className={watching && position ? 'gps-status-dot active' : 'gps-status-dot'}></span><div><strong>{watching && position ? 'GPS connected' : watching ? 'Waiting for GPS' : 'GPS not sharing'}</strong><small>{message}</small></div></div>
        {error && <div className="gps-error">{error}</div>}
        <button className={watching ? 'button gps-stop' : 'button'} onClick={toggleGps}>{watching ? <Radio size={17}/> : <LocateFixed size={17}/>} {watching ? 'Stop live GPS' : 'Start live GPS test'}</button>
        <div className="gps-details">
          <div><span>Latitude</span><strong>{position ? position[0].toFixed(6) : 'Not available'}</strong></div>
          <div><span>Longitude</span><strong>{position ? position[1].toFixed(6) : 'Not available'}</strong></div>
          <div><span>GPS accuracy</span><strong>{accuracy !== null ? `±${accuracy} metres` : 'Not available'}</strong></div>
        </div>
        <div className="gps-notice"><RadioTower size={17}/><span>This test only displays your location in this browser. It does not yet send GPS data to another user or store it in Supabase.</span></div>
      </div>
    </div>
    <p className="gps-footnote">Map data © OpenStreetMap contributors. GPS works when location permission is allowed and the page remains open.</p>
  </main>
}
