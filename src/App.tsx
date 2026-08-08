import React, { useEffect, useState } from 'react';
import { Palmtree, Wind, Droplets, CloudRain, Thermometer, Sun, Moon, CloudSun, CloudMoon, CloudLightning, Menu, X, Home, Clock, Calendar } from 'lucide-react';
import { PullToRefresh } from './components/PullToRefresh';

interface TomorrowData {
  current?: {
    windSpeed?: number;
    wind_speed?: number;
    [key: string]: any;
  };
  timelines: {
    hourly: {
      time: string;
      values: {
        temperature: number;
        temperatureApparent: number;
        humidity: number;
        windSpeed: number;
        windDirection: number;
        precipitationProbability: number;
        weatherCode: number;
      };
    }[];
    daily: {
      time: string;
      values: {
        temperatureMax: number;
        temperatureMin: number;
        precipitationProbability: number;
        windSpeedMax: number;
        windSpeedAvg: number;
        windDirectionAvg: number;
        weatherCodeMax: number;
        sunriseTime: string;
        sunsetTime: string;
      };
    }[];
  };
  location: {
    lat: number;
    lon: number;
    name?: string;
  };
}

const getCardinalDirection = (degrees: number | null | undefined): string => {
  if (degrees === null || degrees === undefined) return 'N/A';
  const directions = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const index = Math.round(((degrees %= 360) < 0 ? degrees + 360 : degrees) / 45) % 8;
  return directions[index];
};

const getWindData = (values: any, timeframe: 'hourly' | 'daily') => {
  // Use m/s directly from API, convert to km/h using consistent * 3.6
  let speedRaw, directionRaw;
  
  if (timeframe === 'hourly') {
    speedRaw = values.windSpeed;
    directionRaw = values.windDirection;
  } else {
    speedRaw = values.windSpeedAvg; 
    directionRaw = values.windDirectionAvg; 
  }

  if (speedRaw == null) {
    return { speedValue: 'N/A', speedKmH: 'N/A', direction: 'N/A' };
  }

  const speedKmH = Math.round(speedRaw * 3.6);
  const direction = getCardinalDirection(directionRaw);

  return {
    speedValue: speedKmH,
    speedKmH: `${speedKmH} km/h`,
    direction: direction
  };
};

const weatherCodeMap: Record<number, string> = {
  0: 'Unknown',
  1000: 'Clear',
  1100: 'Mostly Clear',
  1101: 'Partly Cloudy',
  1102: 'Mostly Cloudy',
  1001: 'Cloudy',
  2000: 'Fog',
  2100: 'Light Fog',
  4000: 'Drizzle',
  4001: 'Rain',
  4200: 'Light Rain',
  4201: 'Heavy Rain',
  5000: 'Snow',
  5001: 'Flurries',
  5100: 'Light Snow',
  5101: 'Heavy Snow',
  6000: 'Freezing Drizzle',
  6001: 'Freezing Rain',
  6200: 'Light Freezing Rain',
  6201: 'Heavy Freezing Rain',
  7000: 'Ice Pellets',
  7101: 'Heavy Ice Pellets',
  7102: 'Light Ice Pellets',
  8000: 'Thunderstorm'
};

export default function App() {
  const [data, setData] = useState<TomorrowData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [currentView, setCurrentView] = useState<'home' | 'summary' | 'weekly' | 'sun_times' | 'daily_detail'>('home');
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [currentDate, setCurrentDate] = useState(new Date().toLocaleDateString('en-US'));
  const isFetchingRef = React.useRef(false);
  const hasDataRef = React.useRef(false);

  const load = async () => {
    if (isFetchingRef.current) return;
    isFetchingRef.current = true;
    try {
      console.log("Fetching weather data from Tomorrow.io...");
      const res = await fetch('/api/weather');
      const text = await res.text();
      
      let json;
      try {
        json = JSON.parse(text);
      } catch (parseErr) {
        console.error("Failed to parse JSON response:", text);
        throw new Error(`Invalid response from server: ${res.status} ${res.statusText}`);
      }
      
      if (!res.ok) {
        if (res.status === 429 && hasDataRef.current) {
           console.warn("API rate limited. Using cached data.");
           return;
        }
        throw new Error(json.error || `Failed to fetch weather data: ${res.status} ${res.statusText}`);
      }
      
      if (!json.timelines || !json.timelines.hourly || !json.timelines.daily) {
        throw new Error("Invalid format from Tomorrow.io API");
      }
      
      hasDataRef.current = true;
      setData(json);
      setError(null);
    } catch (err: any) {
      console.error(err);
      if (!hasDataRef.current) {
        setError(err.message);
      }
    } finally {
      isFetchingRef.current = false;
    }
  };

  useEffect(() => {
    load();
    
    // Auto-refresh every 15 minutes
    const intervalId = setInterval(load, 15 * 60 * 1000);
    
    // Midnight rollover check (every 1 minute)
    const rolloverId = setInterval(() => {
      setCurrentDate(prev => {
        const nowStr = new Date().toLocaleDateString('en-US');
        if (prev !== nowStr) {
          load();
          return nowStr;
        }
        return prev;
      });
    }, 60 * 1000);
    
    return () => {
      clearInterval(intervalId);
      clearInterval(rolloverId);
    };
  }, []);

  if (error) {
    return (
      <PullToRefresh onRefresh={load}>
        <div className="min-h-screen bg-black text-white flex items-center justify-center font-sans">
          <div className="text-red-500 flex flex-col items-center gap-4">
            <Palmtree className="w-16 h-16 opacity-50" />
            <p className="tracking-widest uppercase text-sm">Error loading Bahria Weather</p>
            <p className="text-xs opacity-70 max-w-sm text-center">{error}</p>
          </div>
        </div>
      </PullToRefresh>
    );
  }

  if (!data) {
    return (
      <div className="min-h-screen bg-black text-white flex items-center justify-center font-sans">
        <div className="animate-pulse flex flex-col items-center gap-4">
          <Palmtree className="w-16 h-16 text-orange-500" />
          <p className="tracking-widest uppercase text-sm text-gray-500">Syncing with sky...</p>
        </div>
      </div>
    );
  }

  // Determine current weather based on the first hourly entry
  const current = data.timelines.hourly[0];
  
  const currentWindRaw = data.current?.wind_speed ?? data.current?.windSpeed;
  const currentWindDisplay = currentWindRaw != null ? Math.round(currentWindRaw * 3.6) : 'N/A';
  console.log("Current wind debug:", { raw: currentWindRaw, parsed: currentWindDisplay });
  
  // Find the actual today from timings
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const todayTimestamp = todayStart.getTime();

  const validDailyForecasts = data.timelines.daily
    .filter(day => {
      const d = new Date(day.time);
      d.setHours(0, 0, 0, 0);
      return d.getTime() >= todayTimestamp;
    })
    .sort((a, b) => new Date(a.time).getTime() - new Date(b.time).getTime());

  if (validDailyForecasts.length === 0) {
    console.warn("No upcoming valid daily forecasts found, falling back to raw daily array.");
    validDailyForecasts.push(...data.timelines.daily);
  }

  const todayDaily = validDailyForecasts[0];
  const todayIndex = 0;
  
  const getDailyForecast = (dateStr: string) => {
    const targetDateStr = new Date(dateStr).toDateString();
    
    // Find daily entry
    const dailyEntry = validDailyForecasts.find(d => new Date(d.time).toDateString() === targetDateStr) || null;
    
    // Find hourly entries
    const hourlyEntries = data.timelines.hourly.filter(h => new Date(h.time).toDateString() === targetDateStr);
    
    return {
      dailyEntry,
      hourlyEntries
    };
  };

  const getMaxWindForDay = (dateStr: string): number | string => {
    const { hourlyEntries, dailyEntry } = getDailyForecast(dateStr);
    
    if (hourlyEntries && hourlyEntries.length > 0) {
       const speeds = hourlyEntries.map(h => h.values.windSpeed).filter(v => v != null);
       if (speeds.length > 0) {
         const maxMs = Math.max(...speeds);
         return Math.round(maxMs * 3.6);
       }
    }
    
    if (dailyEntry && dailyEntry.values.windSpeedMax != null) {
       return Math.round(dailyEntry.values.windSpeedMax * 3.6);
    }
    
    return 'N/A';
  };

  // Is Day Time check (rough estimate from 6 AM to 6 PM if API doesn't provide it)
  const isDayFn = (dateStr: string) => {
    const hour = new Date(dateStr).getHours();
    return hour >= 6 && hour < 18;
  };

  const getWeatherIcon = (code: number, isDay: boolean, className: string = "w-8 h-8") => {
    const text = (weatherCodeMap[code] || '').toLowerCase();
    
    if (text.includes('rain') || text.includes('drizzle') || text.includes('thunder') || text.includes('shower') || text.includes('ice') || text.includes('snow') || text.includes('pellet') || text.includes('sleet')) {
      return <CloudLightning className={`${className} text-red-500`} />;
    }
    if (text.includes('cloud') || text.includes('overcast') || text.includes('fog') || text.includes('mist')) {
      return isDay ? <CloudSun className={`${className} text-white`} /> : <CloudMoon className={`${className} text-gray-400`} />;
    }
    return isDay ? <Sun className={`${className} text-orange-500`} /> : <Moon className={`${className} text-white`} />;
  };

  const upcomingHours = data.timelines.hourly.slice(0, 24).map((hourData, idx) => {
    const date = new Date(hourData.time);
    const timeDisplay = idx === 0 ? 'NOW' : date.toLocaleTimeString('en-US', { hour: 'numeric', hour12: true });
    
    return {
      time: timeDisplay,
      temp: Math.round(hourData.values.temperature),
      conditionCode: hourData.values.weatherCode,
      isDay: isDayFn(hourData.time),
    };
  });

  const conditionText = weatherCodeMap[current.values.weatherCode] || 'Unknown';
  const isCurrentDay = isDayFn(current.time);

  return (
    <PullToRefresh onRefresh={load}>
      <div className="min-h-screen bg-black text-white font-sans overflow-x-hidden selection:bg-orange-500 selection:text-black">
        
        {/* Sidebar Overlay */}
      <div 
        className={`fixed inset-0 bg-black/60 backdrop-blur-sm z-40 transition-opacity duration-300 ${isSidebarOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'}`} 
        onClick={() => setIsSidebarOpen(false)}
      ></div>
      
      {/* Sidebar Panel */}
      <div className={`fixed top-0 h-full w-64 md:w-80 bg-[#0a0a0a] border-l border-white/5 z-40 p-8 pt-24 md:pt-32 transition-all duration-300 ease-in-out ${isSidebarOpen ? 'right-0 open' : '-right-[100%] closed'}`}>
        <nav className="flex flex-col gap-4">
          <p className="text-xs tracking-widest text-gray-500 font-bold uppercase mb-4 ml-3">Menu</p>
          <button 
            onClick={() => { setCurrentView('home'); setIsSidebarOpen(false); }}
            className={`flex items-center gap-4 text-left p-4 rounded-xl transition-all duration-200 ${currentView === 'home' ? 'bg-orange-500/10 text-orange-500 font-semibold' : 'text-gray-400 hover:bg-white/5 hover:text-white'}`}
          >
            <Home className="w-5 h-5" />
            <span className="tracking-wide">Homepage</span>
          </button>
          <button 
            onClick={() => { setCurrentView('summary'); setIsSidebarOpen(false); }}
            className={`flex items-center gap-4 text-left p-4 rounded-xl transition-all duration-200 ${currentView === 'summary' ? 'bg-orange-500/10 text-orange-500 font-semibold' : 'text-gray-400 hover:bg-white/5 hover:text-white'}`}
          >
            <Clock className="w-5 h-5 flex-shrink-0" />
            <span className="tracking-wide">Today's Summary</span>
          </button>
          <button 
            onClick={() => { setCurrentView('weekly'); setIsSidebarOpen(false); }}
            className={`flex items-center gap-4 text-left p-4 rounded-xl transition-all duration-200 ${currentView === 'weekly' ? 'bg-orange-500/10 text-orange-500 font-semibold' : 'text-gray-400 hover:bg-white/5 hover:text-white'}`}
          >
            <Calendar className="w-5 h-5 flex-shrink-0" />
            <span className="tracking-wide">Weekly Forecast</span>
          </button>
          <button 
            onClick={() => { setCurrentView('sun_times'); setIsSidebarOpen(false); }}
            className={`flex items-center gap-4 text-left p-4 rounded-xl transition-all duration-200 ${currentView === 'sun_times' ? 'bg-orange-500/10 text-orange-500 font-semibold' : 'text-gray-400 hover:bg-white/5 hover:text-white'}`}
          >
            <Sun className="w-5 h-5 flex-shrink-0" />
            <span className="tracking-wide">Sunrise & Sunset</span>
          </button>
        </nav>
      </div>

      {/* Hamburger Icon */}
      <button 
        className={`fixed top-8 right-8 md:top-12 md:right-12 z-50 text-white hover:text-orange-500 transition-colors p-2 -mr-2 bg-black/50 backdrop-blur-md rounded-full border border-white/10`} 
        onClick={() => setIsSidebarOpen(!isSidebarOpen)}
        aria-label="Toggle Navigation"
      >
        {isSidebarOpen ? <X className="w-6 h-6" strokeWidth={1.5} /> : <Menu className="w-6 h-6" strokeWidth={1.5} />}
      </button>

      {/* Header */}
      <header className="p-8 md:p-12 flex items-center justify-between mx-auto max-w-7xl relative z-30">
        <div className="flex items-center gap-4">
          <Palmtree className="text-orange-500 w-10 h-10" strokeWidth={1.5} />
          <div className="flex flex-col">
            <h1 className="text-xl md:text-2xl font-bold tracking-tight uppercase leading-none">Bahria Weather</h1>
            <span className="text-xs tracking-widest text-red-500 font-medium mt-1">KARACHI STATION</span>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-8 md:px-12 pb-24">
        {currentView === 'home' && (
          <div className="animate-in fade-in slide-in-from-bottom-4 duration-700">
            {/* Main Current Weather */}
            <div className="flex flex-col items-center justify-center mt-6 md:mt-16 mb-24 relative">
              
              <div className="flex items-center gap-6 mb-8">
                <div className="p-4 bg-white/5 rounded-full backdrop-blur-md">
                  {getWeatherIcon(current.values.weatherCode, isCurrentDay, "w-12 h-12")}
                </div>
                <div className="text-2xl md:text-3xl text-gray-300 font-medium tracking-wide">
                   {conditionText}
                </div>
              </div>

              <div className="relative cursor-default">
                <div className="text-[10rem] md:text-[14rem] leading-[0.8] font-bold text-white tracking-tighter mix-blend-difference z-10">
                  {Math.round(current.values.temperature)}°
                </div>
              </div>

              <div className="mt-8 text-white/40 text-sm font-light tracking-widest uppercase">
                LOWEST TODAY <span className="font-medium text-white/70">{Math.round(todayDaily.values.temperatureMin)}°</span>
              </div>
            </div>

            {/* Stats Grid */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-8 gap-y-16 w-full max-w-5xl mx-auto border-t border-white/5 pt-16 pb-24">
              <div className="flex flex-col gap-3">
                <span className="text-gray-500 text-xs md:text-sm uppercase tracking-widest flex items-center gap-3 font-medium">
                  <span className="w-8 h-[1px] bg-red-500/50"></span>
                  Feels Like
                </span>
                <div className="flex items-baseline gap-2">
                  <Thermometer className="w-5 h-5 md:w-6 md:h-6 text-orange-500 opacity-60" />
                  <span className="text-3xl md:text-5xl font-semibold tracking-tighter">{Math.round(current.values.temperatureApparent)}°</span>
                </div>
              </div>
              
              <div className="flex flex-col gap-3">
                <span className="text-gray-500 text-xs md:text-sm uppercase tracking-widest flex items-center gap-3 font-medium">
                  <span className="w-8 h-[1px] bg-red-500/50"></span>
                  Wind
                </span>
                <div className="flex items-baseline gap-2">
                  <Wind className="w-5 h-5 md:w-6 md:h-6 text-orange-500 opacity-60" />
                  <span className="text-3xl md:text-5xl font-semibold tracking-tighter">{currentWindDisplay} <span className="text-lg md:text-xl text-gray-500 font-normal">km/h</span></span>
                </div>
              </div>
              
              <div className="flex flex-col gap-3">
                <span className="text-gray-500 text-xs md:text-sm uppercase tracking-widest flex items-center gap-3 font-medium">
                  <span className="w-8 h-[1px] bg-red-500/50"></span>
                  Humidity
                </span>
                <div className="flex items-baseline gap-2">
                  <Droplets className="w-5 h-5 md:w-6 md:h-6 text-orange-500 opacity-60" />
                  <span className="text-3xl md:text-5xl font-semibold tracking-tighter">{Math.round(current.values.humidity)}%</span>
                </div>
              </div>
              
              <div className="flex flex-col gap-3">
                <span className="text-gray-500 text-xs md:text-sm uppercase tracking-widest flex items-center gap-3 font-medium">
                  <span className="w-8 h-[1px] bg-red-500/50"></span>
                  Precip Prob
                </span>
                <div className="flex items-baseline gap-2">
                  <CloudRain className="w-5 h-5 md:w-6 md:h-6 text-orange-500 opacity-60" />
                  <span className="text-3xl md:text-5xl font-semibold tracking-tighter">{(current.values.precipitationProbability !== null && current.values.precipitationProbability !== undefined) ? current.values.precipitationProbability : 0} <span className="text-lg md:text-xl text-gray-500 font-normal">%</span></span>
                </div>
              </div>
            </div>

            {/* Hourly Forecast */}
            <div className="w-full max-w-5xl mx-auto">
              <div className="flex items-center gap-4 mb-10">
                 <div className="w-2 h-2 rounded-full bg-orange-500 animate-pulse"></div>
                 <h2 className="text-sm text-gray-400 uppercase tracking-widest font-medium">24-Hour Forecast</h2>
              </div>
              
              <div className="w-full relative pb-4">
                {/* Scroll Area */}
                <div className="flex overflow-x-auto pb-8 gap-4 md:gap-8 snap-x snap-mandatory hide-scrollbar" style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}>
                  {upcomingHours.map((hour, i) => (
                    <div 
                      key={i} 
                      className={`flex flex-col items-center justify-between min-w-[5rem] min-h-[9rem] rounded-[2rem] p-5 snap-start transition-all duration-300 ${i === 0 ? 'bg-white text-black shadow-[0_0_20px_rgba(255,255,255,0.1)]' : 'bg-[#111] border border-white/5'}`}
                    >
                      <span className={`text-xs font-bold tracking-widest ${i === 0 ? 'text-black' : 'text-gray-500'}`}>{hour.time}</span>
                      
                      <div className="my-3">
                        {React.cloneElement(getWeatherIcon(hour.conditionCode, hour.isDay, "w-8 h-8"), {
                          className: `w-8 h-8 ${i === 0 ? 'text-orange-600' : ''}` 
                        })}
                      </div>
                      
                      <span className="text-xl font-semibold">{hour.temp}°</span>
                    </div>
                  ))}
                </div>
                
                {/* Fade Edges for Scroll */}
                <div className="absolute top-0 right-0 h-full w-12 md:w-24 bg-gradient-to-l from-black to-transparent pointer-events-none"></div>
              </div>
            </div>
          </div>
        )}

        {currentView === 'summary' && (
          <div className="animate-in fade-in slide-in-from-left-8 duration-500 w-full max-w-4xl mx-auto mt-8 md:mt-16">
            <div className="flex items-center gap-4 mb-12">
               <div className="w-2 h-2 rounded-full bg-orange-500"></div>
               <h2 className="text-sm text-gray-400 uppercase tracking-widest font-medium">Today's Summary</h2>
            </div>

            <div className="grid gap-12 md:gap-16">
              
              {/* Insight Line */}
              <div className="text-2xl md:text-4xl leading-tight font-medium text-gray-200">
                Today is expected to reach a high of <span className="text-white font-bold">{Math.round(todayDaily.values.temperatureMax)}°</span> and a low of <span className="text-white font-bold">{Math.round(todayDaily.values.temperatureMin)}°</span>, with up to a {(todayDaily.values.precipitationProbability !== null && todayDaily.values.precipitationProbability !== undefined) ? todayDaily.values.precipitationProbability : 0}% chance of rain and wind speeds up to <span className="text-orange-500">{getMaxWindForDay(todayDaily.time)} km/h</span>.
              </div>

              {/* Data Cards for Summary */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
                <div className="bg-[#111] border border-white/5 p-6 rounded-3xl flex flex-col justify-between aspect-square">
                  <span className="text-gray-500 text-xs font-bold uppercase tracking-widest">High</span>
                  <div className="flex items-end justify-between">
                    <span className="text-4xl md:text-5xl font-bold tracking-tighter">{Math.round(todayDaily.values.temperatureMax)}°</span>
                    <Thermometer className="w-6 h-6 text-red-500 opacity-60 mb-2" />
                  </div>
                </div>

                <div className="bg-[#111] border border-white/5 p-6 rounded-3xl flex flex-col justify-between aspect-square">
                  <span className="text-gray-500 text-xs font-bold uppercase tracking-widest">Low</span>
                  <div className="flex items-end justify-between">
                    <span className="text-4xl md:text-5xl font-bold tracking-tighter text-gray-300">{Math.round(todayDaily.values.temperatureMin)}°</span>
                    <Thermometer className="w-6 h-6 text-blue-500 opacity-60 mb-2" />
                  </div>
                </div>

                <div className="bg-[#111] border border-white/5 p-6 rounded-3xl flex flex-col justify-between aspect-square">
                  <span className="text-gray-500 text-xs font-bold uppercase tracking-widest">Rain Prob</span>
                  <div className="flex items-end justify-between">
                    <span className="text-4xl md:text-5xl font-bold tracking-tighter">{(todayDaily.values.precipitationProbability !== null && todayDaily.values.precipitationProbability !== undefined) ? todayDaily.values.precipitationProbability : 0}%</span>
                    <CloudRain className="w-6 h-6 text-orange-500 opacity-60 mb-2" />
                  </div>
                </div>

                <div className="bg-[#111] border border-white/5 p-6 rounded-3xl flex flex-col justify-between aspect-square">
                  <span className="text-gray-500 text-xs font-bold uppercase tracking-widest">Max Wind</span>
                  <div className="flex items-end justify-between gap-2">
                    <span className="text-4xl md:text-5xl font-bold tracking-tighter">{getMaxWindForDay(todayDaily.time)}</span>
                    <Wind className="w-6 h-6 text-orange-500 opacity-60 mb-2" />
                  </div>
                </div>
              </div>

            </div>
          </div>
        )}

        {currentView === 'weekly' && (
          <div className="animate-in fade-in slide-in-from-right-8 duration-500 w-full max-w-4xl mx-auto mt-8 md:mt-16">
            <div className="flex items-center gap-4 mb-12">
               <div className="w-2 h-2 rounded-full bg-orange-500"></div>
               <h2 className="text-sm text-gray-400 uppercase tracking-widest font-medium">Weekly Forecast</h2>
            </div>
            
            <div className="grid gap-4">
              {validDailyForecasts.map((day, idx) => {
                const isToday = idx === todayIndex;

                return (
                  <div 
                    key={day.time}
                    onClick={() => {
                        setSelectedDate(day.time);
                        setCurrentView('daily_detail');
                    }}
                    className={`cursor-pointer bg-[#111] border ${isToday ? 'border-orange-500/50 shadow-[0_0_15px_rgba(249,115,22,0.1)]' : 'border-white/5'} p-6 rounded-3xl flex flex-col sm:flex-row items-center justify-between gap-6 group hover:border-orange-500/30 transition-all`}
                  >
                    {/* Left: Date info */}
                    <div className="flex items-center gap-6 w-full sm:w-auto">
                      <div className="p-3 bg-white/5 rounded-2xl">
                        {getWeatherIcon(day.values.weatherCodeMax, true, "w-8 h-8")}
                      </div>
                      <div>
                        <div className="font-semibold text-xl">
                          {isToday ? 'Today' : new Date(day.time).toLocaleDateString('en-US', { weekday: 'short' })}
                        </div>
                        <div className="text-gray-400 text-sm">
                          {new Date(day.time).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                        </div>
                      </div>
                    </div>
                    
                    {/* Middle: Condition text */}
                    <div className="hidden md:block flex-1 text-center text-gray-400 font-medium whitespace-nowrap overflow-hidden text-ellipsis px-4">
                      {weatherCodeMap[day.values.weatherCodeMax] || 'Unknown'}
                    </div>

                    {/* Right: Temp, wind, rain */}
                    <div className="flex items-center gap-6 md:gap-8 w-full sm:w-auto justify-between sm:justify-end">
                      <div className="flex gap-4">
                        <div className="text-right">
                          <div className="text-2xl font-bold">{day.values.temperatureMax != null ? Math.round(day.values.temperatureMax) : '--'}°</div>
                          <div className="text-gray-500 text-xs font-medium uppercase tracking-wider">Max</div>
                        </div>
                        <div className="text-right">
                          <div className="text-2xl font-medium text-gray-400">{day.values.temperatureMin != null ? Math.round(day.values.temperatureMin) : '--'}°</div>
                          <div className="text-gray-500 text-xs font-medium uppercase tracking-wider">Min</div>
                        </div>
                      </div>
                      
                      <div className="flex gap-4 min-w-[90px] justify-end border-l border-white/10 pl-4 md:pl-6">
                         <div className="flex flex-col items-center">
                            <CloudRain className="w-4 h-4 text-orange-500 opacity-60 mb-1" />
                            <span className="text-xs text-gray-400 font-medium">{day.values.precipitationProbability != null ? `${day.values.precipitationProbability}%` : '--'}</span>
                         </div>
                         <div className="flex flex-col items-center">
                            <Wind className="w-4 h-4 text-orange-500 opacity-60 mb-1" />
                            <span className="text-xs text-gray-400 font-medium">{getMaxWindForDay(day.time) !== 'N/A' ? `${getMaxWindForDay(day.time)} km/h` : '--'}</span>
                         </div>
                       </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {currentView === 'sun_times' && (
          <div className="animate-in fade-in slide-in-from-right-8 duration-500 w-full max-w-3xl mx-auto mt-8 md:mt-16">
            <div className="flex items-center gap-4 mb-12">
               <div className="w-2 h-2 rounded-full bg-orange-500"></div>
               <h2 className="text-sm text-gray-400 uppercase tracking-widest font-medium">Sunrise and Sunset Today</h2>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 relative overflow-hidden">
              <div className="absolute inset-0 bg-gradient-to-t from-orange-500/5 to-transparent blur-3xl pointer-events-none rounded-3xl -z-10" />

              <div className="bg-[#111] border border-white/5 p-8 md:p-12 rounded-[2rem] flex flex-col items-center justify-center gap-4">
                <div className="p-4 bg-orange-500/10 rounded-full mb-2">
                  <Sun className="w-8 h-8 text-orange-500" />
                </div>
                <span className="text-gray-500 text-sm font-bold uppercase tracking-widest">Sunrise</span>
                <span className="text-4xl md:text-5xl font-bold tracking-tight text-white mt-2">
                  {new Date(todayDaily.values.sunriseTime).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true })}
                </span>
              </div>

              <div className="bg-[#111] border border-white/5 p-8 md:p-12 rounded-[2rem] flex flex-col items-center justify-center gap-4">
                <div className="p-4 bg-orange-500/10 rounded-full mb-2">
                  <Moon className="w-8 h-8 text-orange-500" />
                </div>
                <span className="text-gray-500 text-sm font-bold uppercase tracking-widest">Sunset</span>
                <span className="text-4xl md:text-5xl font-bold tracking-tight text-white mt-2">
                  {new Date(todayDaily.values.sunsetTime).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true })}
                </span>
              </div>
            </div>
          </div>
        )}
        {currentView === 'daily_detail' && selectedDate && (
          <div className="animate-in fade-in slide-in-from-right-8 duration-500 w-full max-w-5xl mx-auto">
            {/* Secondary Navigation Header */}
            <div className="pt-6 pb-12 md:pt-10 md:pb-16 flex items-center">
              <button 
                onClick={() => setCurrentView('weekly')}
                className="flex items-center gap-3 text-gray-400 hover:text-white transition-colors uppercase tracking-widest text-base font-bold group"
              >
                <span className="text-xl group-hover:-translate-x-1 transition-transform">←</span>
                Back to Weekly
              </button>
            </div>
            
            {(() => {
              const { dailyEntry, hourlyEntries } = getDailyForecast(selectedDate);
              
              if (!dailyEntry) {
                 return <div className="text-gray-400">No data available for this date.</div>;
              }

              const dDate = new Date(dailyEntry.time);
              const isTodayStr = dDate.toDateString() === new Date().toDateString();

              return (
                <div className="flex flex-col gap-12">
                  {/* Header / Date Info */}
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-8">
                     <div>
                       <h3 className="text-4xl md:text-5xl font-bold tracking-tight text-white mb-2">
                         {isTodayStr ? 'Today' : dDate.toLocaleDateString('en-US', { weekday: 'long' })}
                       </h3>
                       <p className="text-xl text-gray-400">{dDate.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}</p>
                     </div>
                     <div className="flex items-center gap-6">
                        <div className="p-4 bg-white/5 rounded-3xl">
                          {getWeatherIcon(dailyEntry.values.weatherCodeMax, true, "w-12 h-12")}
                        </div>
                        <div className="text-3xl font-medium tracking-wide text-gray-300">
                          {weatherCodeMap[dailyEntry.values.weatherCodeMax] || 'Unknown'}
                        </div>
                     </div>
                  </div>

                  {/* Summary text */}
                  <div className="text-2xl md:text-3xl leading-tight font-medium text-gray-200">
                     Expect a high of <span className="text-white font-bold">{Math.round(dailyEntry.values.temperatureMax)}°</span> and a low of <span className="text-white font-bold">{Math.round(dailyEntry.values.temperatureMin)}°</span>, with up to a {(dailyEntry.values.precipitationProbability !== null && dailyEntry.values.precipitationProbability !== undefined) ? dailyEntry.values.precipitationProbability : 0}% chance of rain. Wind speeds up to <span className="text-orange-500">{getMaxWindForDay(dailyEntry.time)} km/h</span>.
                  </div>

                  {/* Stats Grid */}
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
                    <div className="bg-[#111] border border-white/5 p-6 rounded-3xl flex flex-col justify-between aspect-square">
                      <span className="text-gray-500 text-xs font-bold uppercase tracking-widest">High</span>
                      <div className="flex items-end justify-between">
                        <span className="text-4xl md:text-5xl font-bold tracking-tighter">{Math.round(dailyEntry.values.temperatureMax)}°</span>
                        <Thermometer className="w-6 h-6 text-red-500 opacity-60 mb-2" />
                      </div>
                    </div>

                    <div className="bg-[#111] border border-white/5 p-6 rounded-3xl flex flex-col justify-between aspect-square">
                      <span className="text-gray-500 text-xs font-bold uppercase tracking-widest">Low</span>
                      <div className="flex items-end justify-between">
                        <span className="text-4xl md:text-5xl font-bold tracking-tighter text-gray-300">{Math.round(dailyEntry.values.temperatureMin)}°</span>
                        <Thermometer className="w-6 h-6 text-blue-500 opacity-60 mb-2" />
                      </div>
                    </div>

                    <div className="bg-[#111] border border-white/5 p-6 rounded-3xl flex flex-col justify-between aspect-square">
                      <span className="text-gray-500 text-xs font-bold uppercase tracking-widest">Rain Prob</span>
                      <div className="flex items-end justify-between">
                        <span className="text-4xl md:text-5xl font-bold tracking-tighter">{(dailyEntry.values.precipitationProbability !== null && dailyEntry.values.precipitationProbability !== undefined) ? dailyEntry.values.precipitationProbability : 0}%</span>
                        <CloudRain className="w-6 h-6 text-orange-500 opacity-60 mb-2" />
                      </div>
                    </div>

                    <div className="bg-[#111] border border-white/5 p-6 rounded-3xl flex flex-col justify-between aspect-square">
                      <span className="text-gray-500 text-xs font-bold uppercase tracking-widest">Max Wind</span>
                      <div className="flex items-end justify-between gap-2">
                        <span className="text-4xl md:text-5xl font-bold tracking-tighter">{getMaxWindForDay(dailyEntry.time)}</span>
                        <Wind className="w-6 h-6 text-orange-500 opacity-60 mb-2" />
                      </div>
                    </div>
                  </div>

                  {/* Hourly Breakdown */}
                  {hourlyEntries.length > 0 && (
                    <div className="w-full mt-4">
                      <div className="flex items-center gap-4 mb-10">
                         <div className="w-2 h-2 rounded-full bg-orange-500 animate-pulse"></div>
                         <h2 className="text-sm text-gray-400 uppercase tracking-widest font-medium">Hourly Breakdown</h2>
                      </div>
                      
                      <div className="w-full relative pb-4">
                        <div className="flex overflow-x-auto pb-8 gap-4 md:gap-8 snap-x snap-mandatory hide-scrollbar" style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}>
                          {hourlyEntries.map((hour, i) => {
                            const date = new Date(hour.time);
                            const nowHour = new Date();
                            const isNow = isTodayStr && date.getHours() === nowHour.getHours() && date.getDate() === nowHour.getDate();
                            const timeDisplay = isNow ? 'NOW' : date.toLocaleTimeString('en-US', { hour: 'numeric', hour12: true });

                            return (
                              <div 
                                key={hour.time} 
                                className={`flex flex-col items-center justify-between min-w-[5rem] min-h-[9rem] rounded-[2rem] p-5 snap-start transition-all duration-300 ${isNow ? 'bg-white text-black shadow-[0_0_20px_rgba(255,255,255,0.1)]' : 'bg-[#111] border border-white/5'}`}
                              >
                                <span className={`text-xs font-bold tracking-widest ${isNow ? 'text-black' : 'text-gray-500'}`}>{timeDisplay}</span>
                                
                                <div className="my-3">
                                  {React.cloneElement(getWeatherIcon(hour.values.weatherCode, isDayFn(hour.time), "w-8 h-8"), {
                                    className: `w-8 h-8 ${isNow ? 'text-orange-600' : ''}` 
                                  })}
                                </div>
                                
                                <span className="text-xl font-semibold">{Math.round(hour.values.temperature)}°</span>
                                <div className="flex flex-col items-center gap-1 mt-3">
                                   <div className="flex items-center gap-1 text-[10px] uppercase font-bold tracking-wider text-orange-500">
                                      <Wind className="w-3 h-3" /> {getWindData(hour.values, 'hourly').speedValue}
                                   </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                        
                        <div className="absolute top-0 right-0 h-full w-12 md:w-24 bg-gradient-to-l from-black to-transparent pointer-events-none"></div>
                      </div>
                    </div>
                  )}

                </div>
              );
            })()}
          </div>
        )}
      </main>

    </div>
    </PullToRefresh>
  );
}
