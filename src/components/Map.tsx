import React, { useEffect, useRef } from 'react';
import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import { Button } from './ui/button';
import { Download, ZoomIn } from 'lucide-react';

interface Location {
  lat: number;
  lng: number;
  id: string;
}

interface ConsolidationPoint {
  lat: number;
  lng: number;
  id: string;
}

interface MapProps {
  locations: Location[];
  routes?: any[];
  consolidationPoint?: ConsolidationPoint;
  filename?: string;
}

const Map: React.FC<MapProps> = ({ locations, routes, consolidationPoint, filename }) => {
  const mapContainer = useRef<HTMLDivElement>(null);
  const map = useRef<mapboxgl.Map | null>(null);
  const markersRef = useRef<mapboxgl.Marker[]>([]);

  const initializeMap = async () => {
    if (!mapContainer.current) return;

    // Clear existing markers
    markersRef.current.forEach(marker => marker.remove());
    markersRef.current = [];

    // Get Mapbox token from Supabase secrets
    try {
      const response = await fetch('https://klbuwgppvzgmxgcxykgg.supabase.co/functions/v1/get-mapbox-token', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImtsYnV3Z3BwdnpnbXhnY3h5a2dnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTg3Mjc3NDgsImV4cCI6MjA3NDMwMzc0OH0.n9BR4b8U9PKkldn5_DYdXVD_GSZu-aT2J2Ilzzo1yUU`,
        }
      });

      if (!response.ok) {
        throw new Error('Failed to get Mapbox token');
      }

      const { token } = await response.json();
      mapboxgl.accessToken = token;
    } catch (error) {
      console.error('Error getting Mapbox token:', error);
      // Fallback to the provided token
      mapboxgl.accessToken = 'pk.eyJ1Ijoia2h1emFpbWFzYWVlZCIsImEiOiJjbWYycmc1aHIwZTRhMmxzYnBxYmMzZWM2In0.4VNkSjQyo8nYj067GHz0tw';
    }
    
    if (map.current) {
      map.current.remove();
    }
    
    map.current = new mapboxgl.Map({
      container: mapContainer.current,
      style: 'mapbox://styles/mapbox/streets-v11',
      center: locations.length > 0 ? [locations[0].lng, locations[0].lat] : [0, 0],
      zoom: locations.length > 0 ? 8 : 2,
    });

    // Add navigation controls
    map.current.addControl(new mapboxgl.NavigationControl(), 'top-right');

    // Add consolidation point marker (depot)
    if (consolidationPoint) {
      const consolidationMarker = new mapboxgl.Marker({
        color: '#ef4444',
        scale: 1.2
      })
        .setLngLat([consolidationPoint.lng, consolidationPoint.lat])
        .addTo(map.current!);
      
      markersRef.current.push(consolidationMarker);
      
      // Add popup for consolidation point with smaller text
      const popup = new mapboxgl.Popup({ offset: 25, className: 'custom-popup' })
        .setHTML(`
          <div style="padding: 8px; font-size: 11px;">
            <strong style="color: #ef4444; font-size: 12px;">Depot</strong><br/>
            <small style="font-size: 10px;">Lat: ${consolidationPoint.lat.toFixed(4)}</small><br/>
            <small style="font-size: 10px;">Lng: ${consolidationPoint.lng.toFixed(4)}</small>
          </div>
        `);
      consolidationMarker.setPopup(popup);
    }

    // Add location markers
    locations.forEach((location, index) => {
      const marker = new mapboxgl.Marker({
        color: '#3b82f6',
        scale: 0.8
      })
        .setLngLat([location.lng, location.lat])
        .addTo(map.current!);

      markersRef.current.push(marker);

      // Add popup with smaller text
      const popup = new mapboxgl.Popup({ offset: 25, className: 'custom-popup' })
        .setHTML(`
          <div style="padding: 6px; font-size: 10px;">
            <strong style="font-size: 11px;">Stop ${index + 1}</strong><br/>
            <small style="font-size: 9px;">${location.id}</small><br/>
            <small style="font-size: 9px;">Lat: ${location.lat.toFixed(4)}</small><br/>
            <small style="font-size: 9px;">Lng: ${location.lng.toFixed(4)}</small>
          </div>
        `);
      marker.setPopup(popup);
    });

    // Fit map to show all locations including consolidation point
    if (locations.length > 0) {
      const bounds = new mapboxgl.LngLatBounds();
      locations.forEach(location => {
        bounds.extend([location.lng, location.lat]);
      });
      if (consolidationPoint) {
        bounds.extend([consolidationPoint.lng, consolidationPoint.lat]);
      }
      map.current.fitBounds(bounds, { padding: 60 });
    }
  };

  const handleDownloadMap = () => {
    if (!map.current) return;
    
    const canvas = map.current.getCanvas();
    const link = document.createElement('a');
    link.download = `${filename || 'map'}-visualization.png`;
    link.href = canvas.toDataURL();
    link.click();
  };

  const handleZoomToFit = () => {
    if (!map.current || locations.length === 0) return;
    
    const bounds = new mapboxgl.LngLatBounds();
    locations.forEach(location => {
      bounds.extend([location.lng, location.lat]);
    });
    if (consolidationPoint) {
      bounds.extend([consolidationPoint.lng, consolidationPoint.lat]);
    }
    map.current.fitBounds(bounds, { padding: 60 });
  };

  useEffect(() => {
    if (locations.length > 0) {
      initializeMap();
    }

    return () => {
      map.current?.remove();
    };
  }, [locations, consolidationPoint]);

  return (
    <div className="relative w-full">
      <div className="flex items-center justify-between mb-4">
        {filename && (
          <h3 className="text-lg font-semibold">Dataset: {filename}</h3>
        )}
        <div className="flex gap-2">
          <Button
            onClick={handleZoomToFit}
            variant="outline"
            size="sm"
            disabled={locations.length === 0}
          >
            <ZoomIn className="h-4 w-4 mr-1" />
            Fit All
          </Button>
          <Button
            onClick={handleDownloadMap}
            variant="outline"
            size="sm"
            disabled={locations.length === 0}
          >
            <Download className="h-4 w-4 mr-1" />
            Download
          </Button>
        </div>
      </div>
      <div className="relative w-full h-[600px] rounded-lg overflow-hidden shadow-card">
        <div ref={mapContainer} className="absolute inset-0" />
      </div>
      <style dangerouslySetInnerHTML={{
        __html: `
          .custom-popup .mapboxgl-popup-content {
            padding: 0 !important;
            font-size: 10px !important;
          }
          .custom-popup .mapboxgl-popup-tip {
            border-top-color: white !important;
          }
        `
      }} />
    </div>
  );
};

export default Map;