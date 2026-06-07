import React, { useState, useEffect } from 'react';
import { ChevronLeft, Thermometer, Droplets, Battery, Activity, Clock, MapPin, CheckCircle, AlertTriangle, Sliders } from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { MapContainer, TileLayer, Marker, Popup, useMap, Circle, Polyline } from 'react-leaflet';
import L from 'leaflet';
import api from '../lib/api';

// Fix for default marker icon in Leaflet + React
import markerIcon from 'leaflet/dist/images/marker-icon.png';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';

let DefaultIcon = L.icon({
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
  iconSize: [25, 41],
  iconAnchor: [12, 41]
});
L.Marker.prototype.options.icon = DefaultIcon;

// Custom animated destination divIcon to avoid loading external assets
const destIcon = L.divIcon({
  html: `<div class="w-6 h-6 bg-red-500 border-2 border-white rounded-full flex items-center justify-center shadow-lg animate-pulse"><div class="w-2.5 h-2.5 bg-white rounded-full"></div></div>`,
  className: '',
  iconSize: [24, 24],
  iconAnchor: [12, 12]
});

// Component to handle map center updates
const ChangeView = ({ center }) => {
  const map = useMap();
  map.setView(center, 13);
  return null;
};

const ContainerDetails = ({ containerId, onBack }) => {
  const [container, setContainer] = useState(null);
  const [telemetry, setTelemetry] = useState([]);
  const [destination, setDestination] = useState(null);
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);

  // Edit limits states
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editMinTemp, setEditMinTemp] = useState('');
  const [editMaxTemp, setEditMaxTemp] = useState('');
  const [editMaxVibration, setEditMaxVibration] = useState('');

  const handleOpenEditLimits = () => {
    setEditMinTemp(container.minTemp !== null ? container.minTemp.toString() : '5');
    setEditMaxTemp(container.maxTemp !== null ? container.maxTemp.toString() : '25');
    setEditMaxVibration(container.maxVibration !== null ? container.maxVibration.toString() : '3.0');
    setIsEditModalOpen(true);
  };

  const handleSaveLimits = async (e) => {
    e.preventDefault();
    try {
      await api.put(`/containers/${containerId}/limits`, {
        minTemp: parseFloat(editMinTemp),
        maxTemp: parseFloat(editMaxTemp),
        maxVibration: parseFloat(editMaxVibration)
      });
      setIsEditModalOpen(false);
      fetchData();
    } catch (error) {
      alert(error.response?.data?.message || 'Failed to update thresholds');
    }
  };

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 5000); // Auto-refresh every 5s
    return () => clearInterval(interval);
  }, [containerId]);

  const fetchData = async () => {
    try {
      const [containerRes, telemetryRes, destRes, alertsRes] = await Promise.all([
        api.get(`/containers/${containerId}`),
        api.get(`/telemetry/container/${containerId}/history`),
        api.get(`/containers/${containerId}/destination`).catch(() => ({ data: null })),
        api.get('/alerts').catch(() => ({ data: [] }))
      ]);
      setContainer(containerRes.data);
      setTelemetry(telemetryRes.data);
      if (destRes && destRes.data) {
        setDestination(destRes.data);
      } else {
        setDestination(null);
      }
      setAlerts(alertsRes?.data || []);
    } catch (error) {
      console.error('Failed to fetch details', error);
    } finally {
      setLoading(false);
    }
  };

  const handleToggleStatus = async () => {
    try {
      if (container.status === 'ACTIVE') {
        await api.post(`/containers/${containerId}/deactivate`);
      } else {
        await api.post(`/containers/${containerId}/activate`);
      }
      fetchData();
    } catch (error) {
      alert('Failed to modify device status');
    }
  };

  // Haversine formula to compute geodesic distance between current coordinates and destination
  const getDistanceInKm = (lat1, lon1, lat2, lon2) => {
    const R = 6371; // Radius of the earth in km
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = 
      Math.sin(dLat/2) * Math.sin(dLat/2) +
      Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * 
      Math.sin(dLon/2) * Math.sin(dLon/2); 
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a)); 
    return R * c; // Distance in km
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-10 h-10 border-4 border-primary-100 border-t-primary-600 rounded-full animate-spin" />
      </div>
    );
  }

  if (!container) return <div className="p-12 text-center text-slate-500 font-bold">Device not found</div>;

  // Formatting data for charts
  const chartData = [...telemetry].reverse().map(t => ({
    time: new Date(t.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    temp: t.temperature,
    humidity: t.humidity
  }));

  const latest = telemetry[0] || { temperature: '--', humidity: '--', batteryLevel: '--', vibration: 0 };
  const distanceRemaining = (destination && latest.latitude && latest.longitude) 
    ? getDistanceInKm(latest.latitude, latest.longitude, destination.targetLatitude, destination.targetLongitude)
    : null;

  return (
    <div className="space-y-6">
      <button 
        onClick={onBack}
        className="flex items-center gap-2 text-slate-500 hover:text-primary-600 font-bold transition-all active:scale-95"
      >
        <ChevronLeft size={20} />
        Back to Dashboard
      </button>

      {/* Details Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <div className="flex items-center gap-3 mb-1">
            <h2 className="text-3xl font-extrabold text-slate-900 dark:text-white">{container.name}</h2>
            <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${
              container.status === 'ACTIVE' ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/30' : 'bg-slate-100 text-slate-500 dark:bg-slate-800'
            }`}>
              {container.status}
            </span>
            
            <button 
              onClick={handleToggleStatus}
              className={`px-3 py-1 rounded-xl text-xs font-bold border transition-all active:scale-95 ${
                container.status === 'ACTIVE' 
                  ? 'border-red-200 bg-red-50 text-red-600 hover:bg-red-100 dark:bg-red-950/20 dark:text-red-400 dark:border-red-900/30' 
                  : 'border-emerald-200 bg-emerald-50 text-emerald-600 hover:bg-emerald-100 dark:bg-emerald-950/20 dark:text-emerald-400 dark:border-emerald-900/30'
              }`}
            >
              {container.status === 'ACTIVE' ? 'Deactivate Device' : 'Activate Device'}
            </button>
          </div>
          <p className="text-xs text-slate-400">Device UUID: {container.id}</p>
        </div>
        <div className="flex gap-3">
          <button
            onClick={handleOpenEditLimits}
            className="flex items-center gap-2 px-4 py-2 bg-primary-600 text-white font-bold hover:bg-primary-700 rounded-xl transition-all shadow-sm text-xs active:scale-95"
          >
            <Sliders size={16} />
            Edit Limits
          </button>
          <div className="flex items-center gap-2 px-4 py-2 bg-white dark:bg-slate-800 rounded-xl border border-slate-100 dark:border-slate-700/60 shadow-sm">
            <Clock size={16} className="text-slate-400" />
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Last updated: {latest.timestamp ? new Date(latest.timestamp).toLocaleTimeString() : 'Never'}
            </span>
          </div>
        </div>
      </div>

      {/* Real-time Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="glass-card p-6 border-l-4 border-l-orange-500">
          <div className="flex items-center gap-4">
            <div className="p-3 rounded-xl bg-orange-50 dark:bg-orange-950/20 text-orange-600">
              <Thermometer size={24} />
            </div>
            <div>
              <p className="text-xs font-medium text-slate-400">Temperature</p>
              <p className="text-2xl font-bold" style={{ color: 'var(--text-data)' }}>{latest.temperature !== '--' ? `${latest.temperature.toFixed(1)}°C` : '--'}</p>
              {container.minTemp !== null && container.maxTemp !== null && (
                <p className="text-[10px] font-bold text-slate-400 mt-0.5">
                  Safe limits: {container.minTemp}°C - {container.maxTemp}°C
                </p>
              )}
            </div>
          </div>
        </div>
        <div className="glass-card p-6 border-l-4 border-l-blue-500">
          <div className="flex items-center gap-4">
            <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/20 text-blue-600">
              <Droplets size={24} />
            </div>
            <div>
              <p className="text-xs font-medium text-slate-400">Humidity</p>
              <p className="text-2xl font-bold" style={{ color: 'var(--text-data)' }}>{latest.humidity !== '--' ? `${latest.humidity.toFixed(1)}%` : '--'}</p>
            </div>
          </div>
        </div>
        <div className="glass-card p-6 border-l-4 border-l-emerald-500">
          <div className="flex items-center gap-4">
            <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/20 text-emerald-600">
              <Battery size={24} />
            </div>
            <div>
              <p className="text-xs font-medium text-slate-400">Battery Level</p>
              <p className="text-2xl font-bold" style={{ color: 'var(--text-data)' }}>{latest.batteryLevel !== '--' ? `${latest.batteryLevel.toFixed(1)}%` : '--'}</p>
            </div>
          </div>
        </div>
        <div className="glass-card p-6 border-l-4 border-l-red-500">
          <div className="flex items-center gap-4">
            <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/20 text-red-600">
              <Activity size={24} />
            </div>
            <div>
              <p className="text-xs font-medium text-slate-400">Vibration Intensity</p>
              <p className="text-2xl font-bold" style={{ color: 'var(--text-data)' }}>{latest.vibration !== '--' ? `${latest.vibration.toFixed(2)} g` : '0 g'}</p>
              {container.maxVibration !== null && (
                <p className="text-[10px] font-bold text-slate-400 mt-0.5">
                  Safe limit: &lt; {container.maxVibration} g
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Destination & Alerts Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {destination && (
          <div className="glass-card p-6 md:col-span-2 flex flex-col justify-between border border-slate-100 dark:border-slate-800">
            <div>
              <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-3">Delivery Cargo Destination</h4>
              <p className="text-2xl font-extrabold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                <MapPin size={22} className="text-red-500" />
                {destination.locationName}
              </p>
              <p className="text-xs text-slate-400 mt-2">
                Target Coordinates: {destination.targetLatitude.toFixed(4)}, {destination.targetLongitude.toFixed(4)}
              </p>
            </div>
            
            {distanceRemaining !== null && (
              <div className="mt-6 p-4 bg-slate-50 dark:bg-slate-900/60 rounded-2xl flex items-center justify-between border border-slate-100 dark:border-slate-800/80">
                <div>
                  <p className="text-xs font-semibold text-slate-450 dark:text-slate-400">Remaining Travel Distance</p>
                  <p className="text-xl font-bold text-slate-800 dark:text-slate-100">{distanceRemaining.toFixed(2)} km</p>
                </div>
                <div className="text-right">
                  <p className="text-xs font-semibold text-slate-450 dark:text-slate-400 mb-1">Status</p>
                  <span className={`px-3 py-1 rounded-full text-xs font-bold ${
                    distanceRemaining < 0.15 
                      ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/20' 
                      : 'bg-primary-50 text-primary-600 dark:bg-primary-950/20 dark:text-primary-400'
                  }`}>
                    {distanceRemaining < 0.15 ? 'Arrived' : 'In Transit'}
                  </span>
                </div>
              </div>
            )}
          </div>
        )}
        
        {/* Active Alerts for this Device */}
        <div className={`glass-card p-6 border border-slate-100 dark:border-slate-800 flex flex-col justify-between max-h-[220px] overflow-y-auto ${
          destination ? 'md:col-span-1' : 'md:col-span-3'
        }`}>
          <div>
            <h4 className="text-[10px] font-bold text-slate-450 dark:text-slate-455 uppercase tracking-widest mb-3">Device Notifications</h4>
            <div className="space-y-2.5">
              {alerts.filter(a => !a.resolved && a.container?.id === container.id).length === 0 ? (
                <p className="text-xs text-emerald-600 dark:text-emerald-500 font-semibold flex items-center gap-2">
                  <CheckCircle size={16} /> All parameters normal. No active alerts.
                </p>
              ) : (
                alerts.filter(a => !a.resolved && a.container?.id === container.id).map(a => (
                  <div key={a.id} className="p-3 bg-red-500/10 dark:bg-red-950/20 border-l-4 border-red-500 text-red-700 dark:text-red-400 rounded-xl text-xs flex flex-col gap-1">
                    <div className="flex gap-2">
                      <AlertTriangle size={16} className="text-red-500 flex-shrink-0" />
                      <span>{a.message}</span>
                    </div>
                    {a.latitude && a.longitude && (
                      <span className="text-[10px] text-slate-450 dark:text-slate-400 font-bold ml-6 mt-0.5 uppercase tracking-wider">
                        📍 Location: {a.latitude.toFixed(4)}, {a.longitude.toFixed(4)}
                      </span>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="glass-card p-6 border border-slate-100 dark:border-slate-800">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">Temperature Trend</h3>
            <Activity size={20} className="text-orange-500" />
          </div>
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData}>
                <defs>
                  <linearGradient id="colorTemp" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#f97316" stopOpacity={0.15}/>
                    <stop offset="95%" stopColor="#f97316" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="time" stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} unit="°C" />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#fff', borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                />
                <Area type="monotone" dataKey="temp" stroke="#f97316" strokeWidth={3} fillOpacity={1} fill="url(#colorTemp)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="glass-card p-6 border border-slate-100 dark:border-slate-800">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">Humidity Trend</h3>
            <Activity size={20} className="text-blue-500" />
          </div>
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData}>
                <defs>
                  <linearGradient id="colorHum" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.15}/>
                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="time" stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} unit="%" />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#fff', borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                />
                <Area type="monotone" dataKey="humidity" stroke="#3b82f6" strokeWidth={3} fillOpacity={1} fill="url(#colorHum)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Map Section */}
      <div className="glass-card p-6 border border-slate-100 dark:border-slate-800">
        <div className="flex items-center justify-between mb-6">
          <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">Real-time Location Path Tracking</h3>
          <div className="flex gap-4 text-xs font-semibold text-slate-550 dark:text-slate-400">
            <span>Lat: {latest.latitude?.toFixed(4) || '--'}</span>
            <span>Lng: {latest.longitude?.toFixed(4) || '--'}</span>
          </div>
        </div>
        <div className="h-[400px] w-full rounded-2xl overflow-hidden border border-slate-100 dark:border-slate-800 z-0">
          {latest.latitude ? (
            <MapContainer 
              center={[latest.latitude, latest.longitude]} 
              zoom={13} 
              style={{ height: '100%', width: '100%' }}
              scrollWheelZoom={false}
            >
              <ChangeView center={[latest.latitude, latest.longitude]} />
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              
              {/* Vibration Danger Zones (Red Dots) */}
              {telemetry.filter(t => t.vibration > 2).map((t, idx) => (
                <Circle 
                  key={`vibration-${idx}`}
                  center={[t.latitude, t.longitude]}
                  pathOptions={{ color: 'red', fillColor: 'red', fillOpacity: 0.4 }}
                  radius={50}
                >
                  <Popup>
                    <div className="text-xs">
                      <strong>Vibration Detected!</strong><br/>
                      Intensity: {t.vibration?.toFixed(2)}<br/>
                      Time: {new Date(t.timestamp).toLocaleTimeString()}
                    </div>
                  </Popup>
                </Circle>
              ))}

              {/* Destination Point & Polyline Connection */}
              {destination && (
                <>
                  <Marker position={[destination.targetLatitude, destination.targetLongitude]} icon={destIcon}>
                    <Popup>
                      <div className="text-center font-bold">
                        Destination: {destination.locationName}<br/>
                        <span className="text-xs font-normal text-slate-500">Target Delivery Point</span>
                      </div>
                    </Popup>
                  </Marker>
                  <Polyline 
                    positions={[
                      [latest.latitude, latest.longitude],
                      [destination.targetLatitude, destination.targetLongitude]
                    ]}
                    pathOptions={{ color: '#2563eb', dashArray: '8, 8', weight: 4 }}
                  />
                </>
              )}

              <Marker position={[latest.latitude, latest.longitude]}>
                <Popup>
                  <div className="text-center font-bold">
                    {container.name}<br/>
                    <span className="text-xs font-normal text-slate-500">Current Position</span>
                  </div>
                </Popup>
              </Marker>
            </MapContainer>
          ) : (
            <div className="h-full w-full bg-slate-50 dark:bg-slate-900/40 flex items-center justify-center text-slate-400">
              Waiting for live GPS coordinates... Please activate container to begin transmission simulation.
            </div>
          )}
        </div>
      </div>

      {/* Raw Data Table */}
      <div className="glass-card overflow-hidden border border-slate-100 dark:border-slate-800">
        <div className="p-6 border-b border-slate-50 dark:border-slate-800/40">
          <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">Recent Telemetry Logs</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-slate-50/50 dark:bg-slate-800/20 text-slate-500 dark:text-slate-400 text-xs font-bold uppercase tracking-wider">
                <th className="px-6 py-4">Timestamp</th>
                <th className="px-6 py-4">Temp</th>
                <th className="px-6 py-4">Humidity</th>
                <th className="px-6 py-4">Battery</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50 dark:divide-slate-800/40">
              {telemetry.slice(0, 10).map((t, i) => (
                <tr key={i} className="text-sm text-slate-600 dark:text-slate-300 hover:bg-slate-50/50 dark:hover:bg-slate-800/20 transition-colors">
                  <td className="px-6 py-4 font-medium">{new Date(t.timestamp).toLocaleString()}</td>
                  <td className="px-6 py-4">{t.temperature !== '--' ? `${t.temperature.toFixed(1)}°C` : '--'}</td>
                  <td className="px-6 py-4">{t.humidity !== '--' ? `${t.humidity.toFixed(1)}%` : '--'}</td>
                  <td className="px-6 py-4">{t.batteryLevel !== '--' ? `${t.batteryLevel.toFixed(1)}%` : '--'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Edit Threshold Limits Modal */}
      {isEditModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white dark:bg-slate-800 rounded-3xl w-full max-w-md p-8 shadow-2xl border border-slate-100 dark:border-slate-700 max-h-[90vh] overflow-y-auto">
            <h3 className="text-2xl font-bold mb-1" style={{ color: 'var(--text-primary)' }}>Edit Threshold Limits</h3>
            <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">Modify safety limits for container: <strong>{container.name}</strong></p>
            
            <form onSubmit={handleSaveLimits} className="space-y-5">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">Min Temp limit (°C)</label>
                  <input
                    type="number"
                    step="0.1"
                    required
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 dark:bg-slate-900 focus:ring-2 focus:ring-primary-500 focus:border-transparent outline-none text-slate-900 dark:text-slate-100"
                    value={editMinTemp}
                    onChange={(e) => setEditMinTemp(e.target.value)}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">Max Temp limit (°C)</label>
                  <input
                    type="number"
                    step="0.1"
                    required
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 dark:bg-slate-900 focus:ring-2 focus:ring-primary-500 focus:border-transparent outline-none text-slate-900 dark:text-slate-100"
                    value={editMaxTemp}
                    onChange={(e) => setEditMaxTemp(e.target.value)}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">Max Vibration Limit (G)</label>
                <input
                  type="number"
                  step="0.1"
                  required
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 dark:bg-slate-900 focus:ring-2 focus:ring-primary-500 focus:border-transparent outline-none text-slate-900 dark:text-slate-100"
                  value={editMaxVibration}
                  onChange={(e) => setEditMaxVibration(e.target.value)}
                />
              </div>

              <div className="flex gap-4 pt-4 border-t border-slate-50 dark:border-slate-800/40">
                <button 
                  type="button"
                  onClick={() => setIsEditModalOpen(false)}
                  className="flex-1 px-4 py-3 text-slate-500 dark:text-slate-400 font-bold hover:bg-slate-100 dark:hover:bg-slate-700 rounded-xl transition-all"
                >
                  Cancel
                </button>
                <button 
                  type="submit"
                  className="flex-1 btn-primary"
                >
                  Save Limits
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default ContainerDetails;
