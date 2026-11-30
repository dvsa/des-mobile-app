import { Injectable } from '@angular/core';
import { Capacitor } from '@capacitor/core';
import { StatusBar, Style } from '@capacitor/status-bar';
import { TextZoom } from '@capacitor/text-zoom';

export enum ToolbarColourMode {
  DARK = 'dark',
  PRACTICE = 'practice',
  TEAMS = 'teams',
}

@Injectable({
  providedIn: 'root',
})
export class AccessibilityService {
  textZoom = 100;

  private decimalToPercentage = (decimal: number) => decimal * 100;

  configureAccessibility = async (): Promise<void> => {
    const { value } = await TextZoom.getPreferred();
    this.getTextZoomCallback(this.decimalToPercentage(value));
  };

  afterAppResume = async (): Promise<void> => {
    const { value } = await TextZoom.getPreferred();
    this.getTextZoomCallback(this.decimalToPercentage(value));
  };

  configureStatusBar = async (
    style: Style,
    toolbarColourMode: ToolbarColourMode = ToolbarColourMode.DARK
  ): Promise<void> => {
    if (Capacitor.isPluginAvailable('StatusBar')) {
      let toolbarColor = '';
      switch (toolbarColourMode) {
        case ToolbarColourMode.PRACTICE:
          toolbarColor = getComputedStyle(document.body).getPropertyValue('--gds-yellow').trim();
          break;
        case ToolbarColourMode.DARK:
          toolbarColor = getComputedStyle(document.body).getPropertyValue('--mes-toolbar-background').trim();
          break;
        case ToolbarColourMode.TEAMS:
          toolbarColor = getComputedStyle(document.body).getPropertyValue('--escape-SAM-Purple').trim();
          break;
      }
      await StatusBar.setBackgroundColor({ color: toolbarColor });
      await StatusBar.setStyle({ style: style });
    }
  };

  getTextZoomCallback = (zoomLevel: number) => {
    // Default iOS zoom levels are: 88%, 94%, 100%, 106%, 119%, 131%, 144% - 106% is default / normal zoom for ipad
    this.textZoom = zoomLevel;
  };

  public getTextZoom(zoom: number): string {
    if (!zoom) return 'regular';
    if (zoom >= 131) return 'x-large';
    if (zoom >= 106) return 'large';
    return 'regular';
  }

  public getTextZoomClass(): string {
    return `text-zoom-${this.getTextZoom(this.textZoom)}`;
  }
}
