import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import { Settings } from 'lucide-react';

export interface OptimizationConfig {
  maxDailyKm: number;
  maxStopsPerDay: number;
  waitTimePerStopMinutes: number;
  maxDays: number;
  avgSpeedKmH: number;
}

interface OptimizationSettingsProps {
  config: OptimizationConfig;
  onConfigChange: (config: OptimizationConfig) => void;
}

export const OptimizationSettings: React.FC<OptimizationSettingsProps> = ({
  config,
  onConfigChange
}) => {
  const updateConfig = (key: keyof OptimizationConfig, value: number) => {
    onConfigChange({ ...config, [key]: value });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Settings className="h-5 w-5" />
          Optimization Settings
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="space-y-3">
          <div className="flex justify-between items-center">
            <Label htmlFor="maxDailyKm">Maximum Daily Distance (km)</Label>
            <span className="text-sm font-medium text-muted-foreground">{config.maxDailyKm} km</span>
          </div>
          <Slider
            id="maxDailyKm"
            min={100}
            max={500}
            step={25}
            value={[config.maxDailyKm]}
            onValueChange={(value) => updateConfig('maxDailyKm', value[0])}
            className="w-full"
          />
          <p className="text-xs text-muted-foreground">
            Total distance including return trip to consolidation point
          </p>
        </div>

        <div className="space-y-3">
          <div className="flex justify-between items-center">
            <Label htmlFor="maxStopsPerDay">Maximum Stops Per Day</Label>
            <span className="text-sm font-medium text-muted-foreground">{config.maxStopsPerDay} stops</span>
          </div>
          <Slider
            id="maxStopsPerDay"
            min={5}
            max={20}
            step={1}
            value={[config.maxStopsPerDay]}
            onValueChange={(value) => updateConfig('maxStopsPerDay', value[0])}
            className="w-full"
          />
        </div>

        <div className="space-y-3">
          <div className="flex justify-between items-center">
            <Label htmlFor="waitTimePerStop">Wait Time Per Stop (minutes)</Label>
            <span className="text-sm font-medium text-muted-foreground">{config.waitTimePerStopMinutes} min</span>
          </div>
          <Slider
            id="waitTimePerStop"
            min={15}
            max={60}
            step={5}
            value={[config.waitTimePerStopMinutes]}
            onValueChange={(value) => updateConfig('waitTimePerStopMinutes', value[0])}
            className="w-full"
          />
        </div>

        <div className="space-y-3">
          <div className="flex justify-between items-center">
            <Label htmlFor="maxDays">Maximum Days Per Vehicle</Label>
            <span className="text-sm font-medium text-muted-foreground">{config.maxDays} days</span>
          </div>
          <Slider
            id="maxDays"
            min={5}
            max={30}
            step={1}
            value={[config.maxDays]}
            onValueChange={(value) => updateConfig('maxDays', value[0])}
            className="w-full"
          />
        </div>

        <div className="space-y-3">
          <div className="flex justify-between items-center">
            <Label htmlFor="avgSpeed">Average Speed (km/h)</Label>
            <span className="text-sm font-medium text-muted-foreground">{config.avgSpeedKmH} km/h</span>
          </div>
          <Slider
            id="avgSpeed"
            min={30}
            max={80}
            step={5}
            value={[config.avgSpeedKmH]}
            onValueChange={(value) => updateConfig('avgSpeedKmH', value[0])}
            className="w-full"
          />
          <p className="text-xs text-muted-foreground">
            Average speed including stops and traffic conditions
          </p>
        </div>

        <div className="mt-6 p-4 bg-muted/50 rounded-lg">
          <h4 className="font-medium mb-2">Estimated Daily Work Time</h4>
          <p className="text-sm text-muted-foreground">
            With current settings: ~{Math.round((config.maxDailyKm / config.avgSpeedKmH) + (config.maxStopsPerDay * config.waitTimePerStopMinutes / 60))} hours per day
          </p>
        </div>
      </CardContent>
    </Card>
  );
};