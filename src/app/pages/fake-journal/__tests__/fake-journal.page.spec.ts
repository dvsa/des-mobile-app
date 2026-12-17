import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { Platform } from '@ionic/angular';
import { ActivatedRouteMock, PlatformMock, RouterMock } from '@mocks/index.mock';
import { MockComponent } from 'ng-mocks';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { Style } from '@capacitor/status-bar';
import { PracticeModeBanner } from '@components/common/practice-mode-banner/practice-mode-banner';
import { PracticeModeExitButton } from '@components/common/practice-mode-exit-button/practice-mode-exit-button';
import { PracticeModeOptionsBar } from '@components/common/practice-mode-options-bar/practice-mode-options-bar';
import { VehicleRecallsBanner } from '@components/common/vehicle-recall-banner/vehicle-recalls-banner';
import { LocationComponent } from '@components/test-slot/location/location';
import { TestSlotComponent } from '@components/test-slot/test-slot/test-slot';
import { Store } from '@ngrx/store';
import { provideMockStore } from '@ngrx/store/testing';
import { FakeJournalDidEnter } from '@pages/fake-journal/fake-journal.actions';
import { JournalNavigationComponent } from '@pages/journal/components/journal-navigation/journal-navigation';
import { AccessibilityServiceMock } from '@providers/accessibility/__mocks__/accessibility-service.mock';
import { AccessibilityService, ToolbarColourMode } from '@providers/accessibility/accessibility.service';
import { AuthenticationProviderMock } from '@providers/authentication/__mocks__/authentication.mock';
import { AuthenticationProvider } from '@providers/authentication/authentication';
import { DateTimeProviderMock } from '@providers/date-time/__mocks__/date-time.mock';
import { DateTimeProvider } from '@providers/date-time/date-time';
import { DeviceProviderMock } from '@providers/device/__mocks__/device.mock';
import { DeviceProvider } from '@providers/device/device';
import { LogHelperMock } from '@providers/logs/__mocks__/logs-helper.mock';
import { LogHelper } from '@providers/logs/logs-helper';
import { OrientationMonitorProviderMock } from '@providers/orientation-monitor/__mocks/orientation-monitor.provider.mock';
import { OrientationMonitorProvider } from '@providers/orientation-monitor/orientation-monitor.provider';
import { StoreModel } from '@shared/models/store.model';
import { BehaviorSubject } from 'rxjs';
import { FakeJournalPage } from '../fake-journal.page';

describe('FakeJournalPage', () => {
  let component: FakeJournalPage;
  let fixture: ComponentFixture<FakeJournalPage>;
  let store$: Store<StoreModel>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [
        FakeJournalPage,
        MockComponent(PracticeModeOptionsBar),
        MockComponent(VehicleRecallsBanner),
        MockComponent(LocationComponent),
        MockComponent(TestSlotComponent),
        MockComponent(PracticeModeBanner),
        MockComponent(JournalNavigationComponent),
        MockComponent(PracticeModeExitButton),
      ],
      providers: [
        {
          provide: OrientationMonitorProvider,
          useFactory: () => ({
            ...new OrientationMonitorProviderMock(),
            isPortraitMode$: new BehaviorSubject(false),
          }),
        },
        {
          provide: Platform,
          useClass: PlatformMock,
        },
        {
          provide: AuthenticationProvider,
          useClass: AuthenticationProviderMock,
        },
        {
          provide: DateTimeProvider,
          useClass: DateTimeProviderMock,
        },
        {
          provide: Router,
          useClass: RouterMock,
        },
        {
          provide: DeviceProvider,
          useClass: DeviceProviderMock,
        },
        {
          provide: LogHelper,
          useClass: LogHelperMock,
        },
        {
          provide: ActivatedRoute,
          useClass: ActivatedRouteMock,
        },
        {
          provide: AccessibilityService,
          useClass: AccessibilityServiceMock,
        },
        provideMockStore({ initialState: {} }),
      ],
    });

    fixture = TestBed.createComponent(FakeJournalPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
    store$ = TestBed.inject(Store);
    vi.spyOn(store$, 'dispatch').mockReturnValue(undefined);
  });

  it('should setup test', () => {
    expect(component).toBeTruthy();
  });

  describe('ionViewDidEnter', () => {
    it('should dispatch an action', () => {
      component.ionViewDidEnter();
      expect(store$.dispatch).toHaveBeenCalledWith(FakeJournalDidEnter());
    });
  });

  describe('ionViewWillLeave', () => {
    it('should call tearDownListener', () => {
      vi.spyOn(component.orientationMonitorProvider, 'tearDownListener');
      component.ionViewWillLeave();
      expect(component.orientationMonitorProvider.tearDownListener).toHaveBeenCalled();
    });
  });

  describe('ionViewWillEnter', () => {
    it('should call monitorOrientation and configureStatusBar', async () => {
      vi.spyOn(component.orientationMonitorProvider, 'monitorOrientation').mockResolvedValue(undefined);
      vi.spyOn(component.accessibilityService, 'configureStatusBar').mockResolvedValue(undefined);

      await component.ionViewWillEnter();

      expect(component.orientationMonitorProvider.monitorOrientation).toHaveBeenCalled();
      expect(component.accessibilityService.configureStatusBar).toHaveBeenCalledWith(
        Style.Light,
        ToolbarColourMode.PRACTICE
      );
    });
  });
});
