import { TestBed } from '@angular/core/testing';
import { Capacitor } from '@capacitor/core';
import { StatusBar, Style } from '@capacitor/status-bar';
import { AccessibilityService, ToolbarColourMode } from '@providers/accessibility/accessibility.service';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

describe('AccessibilityService', () => {
  let accessibilityService: AccessibilityService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [AccessibilityService],
    });

    accessibilityService = TestBed.inject(AccessibilityService);
  });

  describe('getTextZoom', () => {
    it('should return regular when not zoom', () => {
      expect(accessibilityService.getTextZoom(null)).toEqual('regular');
    });
    it('should return regular when zoom is less than 106', () => {
      expect(accessibilityService.getTextZoom(100)).toEqual('regular');
    });
    it('should return x-large when zoom is 131 or above', () => {
      expect(accessibilityService.getTextZoom(132)).toEqual('x-large');
    });
    it('should return large when zoom is 106 or above', () => {
      expect(accessibilityService.getTextZoom(107)).toEqual('large');
    });
  });

  describe('getTextZoomClass', () => {
    it('should concatenate the value from getTextZoom to a text-zoom string', () => {
      vi.spyOn(accessibilityService, 'getTextZoom').mockReturnValue('regular');
      expect(accessibilityService.getTextZoomClass()).toEqual('text-zoom-regular');
    });
  });

  describe('configureAccessibility', () => {
    it('should call updateTextZoom and call getTextZoomCallback with the value of getTextZoom', async () => {
      vi.spyOn(accessibilityService, 'getTextZoomCallback').mockReturnValue(undefined);
      await accessibilityService.configureAccessibility();

      expect(accessibilityService.getTextZoomCallback).toHaveBeenCalledWith(150);
    });
  });
  describe('afterAppResume', () => {
    it(
      'should call usePreferredTextZoom with true and' + ' call getTextZoomCallback with the value of getTextZoom',
      async () => {
        vi.spyOn(accessibilityService, 'getTextZoomCallback').mockReturnValue(undefined);

        await accessibilityService.afterAppResume();

        expect(accessibilityService.getTextZoomCallback).toHaveBeenCalledWith(150);
      }
    );
  });

  describe('configureStatusBar', () => {
    beforeEach(() => {
      document.body.style.setProperty('--mes-toolbar-background', '#212121');
      document.body.style.setProperty('--gds-yellow', '#ffdd00');
      vi.spyOn(StatusBar, 'setBackgroundColor').mockResolvedValue(undefined);
      vi.spyOn(StatusBar, 'setStyle').mockResolvedValue(undefined);
    });

    afterEach(() => {
      document.body.style.removeProperty('--mes-toolbar-background');
      document.body.style.removeProperty('--gds-yellow');
      vi.restoreAllMocks();
    });

    it('sets the toolbar color and style by default', async () => {
      vi.spyOn(Capacitor, 'isPluginAvailable').mockReturnValue(true);

      await accessibilityService.configureStatusBar(Style.Dark);

      expect(Capacitor.isPluginAvailable).toHaveBeenCalledWith('StatusBar');
      expect(StatusBar.setBackgroundColor).toHaveBeenCalledWith({ color: '#212121' });
      expect(StatusBar.setStyle).toHaveBeenCalledWith({ style: Style.Dark });
    });

    it('sets the practice color and requested style in practice mode', async () => {
      vi.spyOn(Capacitor, 'isPluginAvailable').mockReturnValue(true);

      await accessibilityService.configureStatusBar(Style.Light, ToolbarColourMode.PRACTICE);

      expect(StatusBar.setBackgroundColor).toHaveBeenCalledWith({ color: '#ffdd00' });
      expect(StatusBar.setStyle).toHaveBeenCalledWith({ style: Style.Light });
    });

    it('does not call the plugin when it is unavailable', async () => {
      vi.spyOn(Capacitor, 'isPluginAvailable').mockReturnValue(false);

      await accessibilityService.configureStatusBar(Style.Dark, ToolbarColourMode.PRACTICE);

      expect(StatusBar.setBackgroundColor).not.toHaveBeenCalled();
      expect(StatusBar.setStyle).not.toHaveBeenCalled();
    });

    it('propagates background color errors without setting the style', async () => {
      vi.spyOn(Capacitor, 'isPluginAvailable').mockReturnValue(true);
      const error = new Error('Unable to set background color');
      vi.mocked(StatusBar.setBackgroundColor).mockRejectedValue(error);

      await expect(accessibilityService.configureStatusBar(Style.Dark)).rejects.toThrow(error);
      expect(StatusBar.setStyle).not.toHaveBeenCalled();
    });
  });

  describe('getTextZoomCallback', () => {
    it('should set textZoom to the passed parameter', () => {
      accessibilityService.getTextZoomCallback(1);
      expect(accessibilityService.textZoom).toEqual(1);
    });
  });
});
