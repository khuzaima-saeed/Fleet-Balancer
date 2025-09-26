import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { corsHeaders } from '../_shared/cors.ts'

interface Location {
  lat: number;
  lng: number;
  id: string;
}

interface DistanceMatrixRequest {
  origins: Location[];
  destinations: Location[];
}

interface DistanceMatrixResponse {
  distances: number[][]; // distances[i][j] = distance from origins[i] to destinations[j] in km
  durations: number[][]; // durations[i][j] = duration from origins[i] to destinations[j] in minutes
}

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const { origins, destinations }: DistanceMatrixRequest = await req.json()
    
    if (!origins || !destinations || origins.length === 0 || destinations.length === 0) {
      throw new Error('Origins and destinations are required')
    }

    const apiKey = Deno.env.get('GOOGLE_MAPS_API_KEY')
    if (!apiKey) {
      throw new Error('Google Maps API key not configured')
    }

    // Format origins and destinations for Google Maps API
    const originsStr = origins.map(loc => `${loc.lat},${loc.lng}`).join('|')
    const destinationsStr = destinations.map(loc => `${loc.lat},${loc.lng}`).join('|')

    // Call Google Maps Distance Matrix API
    const url = `https://maps.googleapis.com/maps/api/distancematrix/json?origins=${originsStr}&destinations=${destinationsStr}&units=metric&mode=driving&key=${apiKey}`
    
    const response = await fetch(url)
    const data = await response.json()

    if (data.status !== 'OK') {
      throw new Error(`Google Maps API error: ${data.status}`)
    }

    // Parse the response into a more usable format
    const distances: number[][] = []
    const durations: number[][] = []

    data.rows.forEach((row: any, i: number) => {
      distances[i] = []
      durations[i] = []
      
      row.elements.forEach((element: any, j: number) => {
        if (element.status === 'OK') {
          // Convert meters to kilometers
          distances[i][j] = element.distance.value / 1000
          // Convert seconds to minutes
          durations[i][j] = element.duration.value / 60
        } else {
          // Fallback to a large number if route not found
          distances[i][j] = 999999
          durations[i][j] = 999999
        }
      })
    })

    const result: DistanceMatrixResponse = {
      distances,
      durations
    }

    return new Response(JSON.stringify(result), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })

  } catch (error) {
    console.error('Error calculating route distances:', error)
    return new Response(
      JSON.stringify({ 
        error: error instanceof Error ? error.message : 'Failed to calculate route distances',
        distances: [],
        durations: []
      }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    )
  }
})