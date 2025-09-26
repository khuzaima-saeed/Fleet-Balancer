import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { MapPin, Target } from 'lucide-react';
import { toast } from '@/hooks/use-toast';

interface ConsolidationPoint {
  lat: number;
  lng: number;
  id: string;
}

interface ConsolidationPointInputProps {
  filename: string;
  onConsolidationPointSet: (point: ConsolidationPoint | null) => void;
  currentPoint: ConsolidationPoint | null;
}

export const ConsolidationPointInput: React.FC<ConsolidationPointInputProps> = ({
  filename,
  onConsolidationPointSet,
  currentPoint
}) => {
  const [lat, setLat] = useState(currentPoint?.lat?.toString() || '');
  const [lng, setLng] = useState(currentPoint?.lng?.toString() || '');

  const handleSetPoint = () => {
    const latitude = parseFloat(lat);
    const longitude = parseFloat(lng);

    if (isNaN(latitude) || isNaN(longitude)) {
      toast({
        title: "Invalid coordinates",
        description: "Please enter valid latitude and longitude values",
        variant: "destructive",
      });
      return;
    }

    if (latitude < -90 || latitude > 90) {
      toast({
        title: "Invalid latitude",
        description: "Latitude must be between -90 and 90",
        variant: "destructive",
      });
      return;
    }

    if (longitude < -180 || longitude > 180) {
      toast({
        title: "Invalid longitude",
        description: "Longitude must be between -180 and 180",
        variant: "destructive",
      });
      return;
    }

    const consolidationPoint: ConsolidationPoint = {
      lat: latitude,
      lng: longitude,
      id: 'custom-consolidation-point'
    };

    onConsolidationPointSet(consolidationPoint);
    
    toast({
      title: "Consolidation point set",
      description: `Custom depot location: ${latitude.toFixed(4)}, ${longitude.toFixed(4)}`,
    });
  };

  const handleUseAutomatic = () => {
    onConsolidationPointSet(null);
    setLat('');
    setLng('');
    
    toast({
      title: "Using automatic consolidation point",
      description: "The system will calculate the optimal depot location",
    });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Target className="h-5 w-5" />
          Consolidation Point Settings
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center gap-2 p-3 bg-primary/5 rounded-lg">
          <MapPin className="h-4 w-4 text-primary" />
          <span className="text-sm font-medium">Dataset: {filename}</span>
        </div>

        <div className="space-y-3">
          <div>
            <Label htmlFor="lat">Depot Latitude</Label>
            <Input
              id="lat"
              type="number"
              placeholder="e.g., 40.7128"
              value={lat}
              onChange={(e) => setLat(e.target.value)}
              step="any"
            />
          </div>

          <div>
            <Label htmlFor="lng">Depot Longitude</Label>
            <Input
              id="lng"
              type="number"
              placeholder="e.g., -74.0060"
              value={lng}
              onChange={(e) => setLng(e.target.value)}
              step="any"
            />
          </div>

          <div className="flex gap-2">
            <Button
              onClick={handleSetPoint}
              disabled={!lat || !lng}
              className="flex-1"
            >
              Set Custom Depot
            </Button>
            <Button
              onClick={handleUseAutomatic}
              variant="outline"
              className="flex-1"
            >
              Use Auto
            </Button>
          </div>

          {currentPoint && (
            <div className="p-3 bg-green-50 dark:bg-green-950 rounded-lg">
              <p className="text-sm text-green-800 dark:text-green-200">
                <strong>Current depot:</strong> {currentPoint.lat.toFixed(4)}, {currentPoint.lng.toFixed(4)}
              </p>
            </div>
          )}

          <div className="text-xs text-muted-foreground">
            <p>
              <strong>Custom depot:</strong> Enter specific coordinates for your consolidation point/depot.
            </p>
            <p className="mt-1">
              <strong>Auto depot:</strong> System calculates optimal location based on your data.
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};