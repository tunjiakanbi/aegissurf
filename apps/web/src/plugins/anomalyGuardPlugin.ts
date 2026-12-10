import type { AegisPlugin, AegisPluginContext } from '@aegissurf/sdk';

/**
 * Second 3rd-party SDK plugin demonstrating live telemetry subscription via @aegissurf/sdk.
 */
export const anomalyGuardPlugin: AegisPlugin = {
  manifest: {
    id: '@aegissurf/anomaly-guard',
    name: '@aegissurf/anomaly-guard',
    version: '0.9.4',
    description: 'Evaluates streaming ECharts thermal, RPM, and latency threshold rules in real time.',
    permissions: ['READ_TELEMETRY'],
  },

  activate(ctx: AegisPluginContext) {
    let lastPush = 0;

    ctx.updatePanelState({
      pluginId: this.manifest.id,
      title: this.manifest.name,
      badge: 'ON',
      metrics: [
        { label: 'RULES', value: '3 Active', tone: 'emerald' },
        { label: 'BUDGET', value: '0.3 ms/tick', tone: 'cyan' },
      ],
      rows: [
        { label: 'Coil-B Temp > 85°C', value: 'TRIGGERED', tone: 'rose' },
        { label: 'Cooling Pump < 600 RPM', value: 'TRIGGERED', tone: 'amber' },
        { label: 'Edge P95 Latency > 10ms', value: 'NOMINAL', tone: 'emerald' },
      ],
    });

    ctx.subscribeToNode('MSP-SUB-04', (pt) => {
      const now = performance.now();
      if (now - lastPush < 600) return;
      lastPush = now;

      ctx.updatePanelState({
        pluginId: this.manifest.id,
        title: this.manifest.name,
        badge: 'ON',
        metrics: [
          { label: 'RULES', value: '3 Active', tone: 'emerald' },
          { label: 'TEMP', value: `${pt.tempC.toFixed(1)}°C`, tone: pt.tempC >= 85 ? 'rose' : 'emerald' },
        ],
        rows: [
          { label: 'Coil-B Temp > 85°C', value: pt.tempC >= 85 ? `${pt.tempC}°C TRIP` : 'OK', tone: pt.tempC >= 85 ? 'rose' : 'emerald' },
          {
            label: 'Cooling Pump < 600 RPM',
            value: pt.coolingRpm < 600 ? `${pt.coolingRpm} RPM` : 'OK',
            tone: pt.coolingRpm < 600 ? 'amber' : 'emerald',
          },
          {
            label: 'Edge Latency > 8ms',
            value: pt.latencyMs > 8 ? `${pt.latencyMs}ms` : 'OK',
            tone: pt.latencyMs > 8 ? 'amber' : 'emerald',
          },
        ],
      });
    });
  },
};
