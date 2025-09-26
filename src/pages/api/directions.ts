// API endpoint to get directions from Google Maps
import { NextApiRequest, NextApiResponse } from 'next';

interface DirectionsRequest {
  origin: string;
  destination: string;
  waypoints?: string;
}

interface DirectionsResponse {
  distance: number;
  duration: number;
  status: string;
  error?: string;
}

export async function POST(
  req: NextApiRequest,
  res: NextApiResponse<DirectionsResponse>
) {
  if (req.method !== 'POST') {
    return res.status(405).json({
      distance: 0,
      duration: 0,
      status: 'ERROR',
      error: 'Method not allowed'
    });
  }

  console.log("i came here")

  try {
    const { origin, destination, waypoints }: DirectionsRequest = req.body;

    if (!origin || !destination) {
      return res.status(400).json({
        distance: 0,
        duration: 0,
        status: 'ERROR',
        error: 'Origin and destination are required'
      });
    }

    // Get Google Maps API key from environment variables
    const apiKey = process.env.GOOGLE_MAPS_API_KEY;
    if (!apiKey) {
      return res.status(500).json({
        distance: 0,
        duration: 0,
        status: 'ERROR',
        error: 'Google Maps API key not configured'
      });
    }

    // Build the Google Maps Directions API URL
    let url = `https://maps.googleapis.com/maps/api/directions/json?origin=${encodeURIComponent(origin)}&destination=${encodeURIComponent(destination)}&key=${apiKey}`;
    
    if (waypoints) {
      url += `&waypoints=optimize:true|${encodeURIComponent(waypoints)}`;
    }

    // Make request to Google Maps API
    const response = await fetch(url);
    const data = await response.json();

    if (data.status === 'OK' && data.routes && data.routes.length > 0) {
      const route = data.routes[0];
      const leg = route.legs[0];
      
      // Calculate total distance and duration for all legs
      let totalDistance = 0;
      let totalDuration = 0;
      
      route.legs.forEach((leg: any) => {
        totalDistance += leg.distance.value; // in meters
        totalDuration += leg.duration.value; // in seconds
      });

      // Convert to kilometers and minutes
      const distanceKm = totalDistance / 1000;
      const durationMinutes = totalDuration / 60;

      return res.status(200).json({
        distance: distanceKm,
        duration: durationMinutes,
        status: 'OK'
      });
    } else {
      return res.status(400).json({
        distance: 0,
        duration: 0,
        status: data.status || 'ERROR',
        error: data.error_message || 'Failed to get directions'
      });
    }
  } catch (error) {
    console.error('Directions API error:', error);
    return res.status(500).json({
      distance: 0,
      duration: 0,
      status: 'ERROR',
      error: 'Internal server error'
    });
  }
}