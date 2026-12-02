import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { Router } from '@angular/router';
import { SlotDetail, TestSlot } from '@dvsa/mes-journal-schema';
import { TestCategory } from '@dvsa/mes-test-schema/category-definitions/common/test-category';
import { Store, StoreModule, select } from '@ngrx/store';
import { Subscription, firstValueFrom } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { MockAppComponent } from '@app/__mocks__/app.component.mock';
import { AppComponent } from '@app/app.component';
import { ModalController } from '@ionic/angular';
import { OverlayEventDetail } from '@ionic/core';
import { RouterMock } from '@mocks/angular-mocks/router-mock';
import { ModalControllerMock } from '@mocks/ionic-mocks/modal-controller.mock';
import { ModalEvent } from '@pages/journal/components/journal-rekey-modal/journal-rekey-modal.constants';
import { CAT_A_MOD1, CAT_A_MOD2, CAT_B, CAT_C, CAT_D, TestFlowPageNames } from '@pages/page-names.constants';
import { ContinueUnuploadedTest } from '@pages/unuploaded-tests/unuploaded-tests.actions';
import { AccessibilityServiceMock } from '@providers/accessibility/__mocks__/accessibility-service.mock';
import { AccessibilityService } from '@providers/accessibility/accessibility.service';
import { CategoryWhitelistProvider } from '@providers/category-whitelist/category-whitelist';
import { LogHelperMock } from '@providers/logs/__mocks__/logs-helper.mock';
import { LogHelper } from '@providers/logs/logs-helper';
import { RouteByCategoryProviderMock } from '@providers/route-by-category/__mocks__/route-by-category.mock';
import { RouteByCategoryProvider } from '@providers/route-by-category/route-by-category';
import { DateTime, Duration } from '@shared/helpers/date-time';
import { ActivityCodes } from '@shared/models/activity-codes';
import { StoreModel } from '@shared/models/store.model';
import { JournalModel } from '@store/journal/journal.model';
import { candidateMock } from '@store/tests/__mocks__/tests.mock';
import { SetActivityCode } from '@store/tests/activity-code/activity-code.actions';
import { SetExaminerBooked } from '@store/tests/examiner-booked/examiner-booked.actions';
import { SetExaminerConducted } from '@store/tests/examiner-conducted/examiner-conducted.actions';
import { PopulateCandidateDetails } from '@store/tests/journal-data/common/candidate/candidate.actions';
import { PopulateTestCentre } from '@store/tests/journal-data/common/test-centre/test-centre.actions';
import { PopulateTestSlotAttributes } from '@store/tests/journal-data/common/test-slot-attributes/test-slot-attributes.actions';
import { extractTestSlotAttributes } from '@store/tests/journal-data/common/test-slot-attributes/test-slot-attributes.selector';
import { TestStatus } from '@store/tests/test-status/test-status.model';
import { ActivateTest, LoadPersistedTestsSuccess, RemoveTestBySlotId, StartTest } from '@store/tests/tests.actions';
import { getTests, testsReducer } from '@store/tests/tests.reducer';

import { AutosaveStatusComponent } from '@components/test-slot/autosave-status/autosave-status';
import { IntegrityMarkerComponent } from '@components/test-slot/integrity-marker/integrity-marker';
import { AdditionalCandidateDetailsComponent } from '../../additional-candidate-details/additional-candidate-details';
import { CandidateLinkComponent } from '../../candidate-link/candidate-link';
import { DateComponent } from '../../date/date';
import { ExaminerNameComponent } from '../../examiner-name/examiner-name';
import { IndicatorsComponent } from '../../indicators/indicators';
import { LanguageComponent } from '../../language/language';
import { LocationComponent } from '../../location/location';
import { ProgressiveAccessComponent } from '../../progressive-access/progressive-access';
import { SubmissionStatusComponent } from '../../submission-status/submission-status';
import { TestCategoryComponent } from '../../test-category/test-category';
import { TestSlotComponent } from '../../test-slot/test-slot';
import { TimeComponent } from '../../time/time';
import { VehicleDetailsComponent } from '../../vehicle-details/vehicle-details';
import { TestOutcomeComponent } from '../test-outcome';

describe('TestOutcomeComponent', () => {
  let fixture: ComponentFixture<TestOutcomeComponent>;
  let component: TestOutcomeComponent;
  let routeByCategory: RouteByCategoryProvider;
  let router: Router;
  let store$: Store<StoreModel>;

  const testSlotDetail: SlotDetail = {
    duration: 57,
    slotId: 123,
    start: new DateTime().format('YYYY-MM-DDTHH:mm:ss'),
  };

  const journal: JournalModel = {
    recallAutoPopupLastDisplayedTime: null,
    isLoading: false,
    lastRefreshed: new Date(),
    slots: {},
    selectedDate: 'dummy',
    examiner: {
      staffNumber: '123',
      individualId: 456,
    },
    completedTests: [],
  };

  const categoryPages = [
    {
      category: TestCategory.B,
      pageConstant: CAT_B,
    },
    {
      category: TestCategory.C,
      pageConstant: CAT_C,
    },
    {
      category: TestCategory.CE,
      pageConstant: CAT_C,
    },
    {
      category: TestCategory.C1,
      pageConstant: CAT_C,
    },
    {
      category: TestCategory.C1E,
      pageConstant: CAT_C,
    },
    {
      category: TestCategory.D,
      pageConstant: CAT_D,
    },
    {
      category: TestCategory.DE,
      pageConstant: CAT_D,
    },
    {
      category: TestCategory.D1,
      pageConstant: CAT_D,
    },
    {
      category: TestCategory.D1E,
      pageConstant: CAT_D,
    },
    {
      category: TestCategory.EUAM1,
      pageConstant: CAT_A_MOD1,
    },
    {
      category: TestCategory.EUA2M1,
      pageConstant: CAT_A_MOD1,
    },
    {
      category: TestCategory.EUAM1,
      pageConstant: CAT_A_MOD1,
    },
    {
      category: TestCategory.EUAMM1,
      pageConstant: CAT_A_MOD1,
    },
    {
      category: TestCategory.EUAM2,
      pageConstant: CAT_A_MOD2,
    },
    {
      category: TestCategory.EUA2M2,
      pageConstant: CAT_A_MOD2,
    },
    {
      category: TestCategory.EUAM2,
      pageConstant: CAT_A_MOD2,
    },
    {
      category: TestCategory.EUAMM2,
      pageConstant: CAT_A_MOD2,
    },
    {
      category: TestCategory.EUA1M1,
      pageConstant: CAT_A_MOD1,
    },
    {
      category: TestCategory.EUA1M2,
      pageConstant: CAT_A_MOD2,
    },
  ];

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [
        StoreModule.forRoot({
          tests: () => ({
            currentTest: {},
            testStatus: {},
            startedTests: {
              1234: {
                category: 'B',
                activityCode: ActivityCodes.BAD_LIGHT,
                journalData: {},
                rekey: false,
              },
            },
          }),
          journal: () => journal,
          rekeySearch: () => ({ bookedTestSlot: {} }),
        }),
        AdditionalCandidateDetailsComponent,
        AutosaveStatusComponent,
        CandidateLinkComponent,
        IndicatorsComponent,
        LanguageComponent,
        ProgressiveAccessComponent,
        SubmissionStatusComponent,
        TestCategoryComponent,
        TestSlotComponent,
        TimeComponent,
        DateComponent,
        VehicleDetailsComponent,
        LocationComponent,
        ExaminerNameComponent,
        IntegrityMarkerComponent,
        TestOutcomeComponent,
      ],
      providers: [
        { provide: ModalController, useClass: ModalControllerMock },
        {
          provide: LogHelper,
          useClass: LogHelperMock,
        },
        {
          provide: Router,
          useClass: RouterMock,
        },
        {
          provide: RouteByCategoryProvider,
          useClass: RouteByCategoryProviderMock,
        },
        {
          provide: AppComponent,
          useClass: MockAppComponent,
        },
        {
          provide: AccessibilityService,
          useClass: AccessibilityServiceMock,
        },
        CategoryWhitelistProvider,
      ],
    });

    fixture = TestBed.createComponent(TestOutcomeComponent);
    component = fixture.componentInstance;
    store$ = TestBed.inject(Store);
    routeByCategory = TestBed.inject(RouteByCategoryProvider);
    router = TestBed.inject(Router);
    vi.spyOn(store$, 'dispatch').mockReturnValue(undefined);
    vi.spyOn(routeByCategory, 'navigateToPage').mockReturnValue(undefined);
    vi.spyOn(router, 'navigate');
  });

  describe('Class', () => {
    describe('startTest', () => {
      it('should dispatch a start test action with the slot - cat b', async () => {
        vi.spyOn(component, 'hasSlotChanged').mockResolvedValue(false);

        component.slotDetail = testSlotDetail;
        component.category = TestCategory.B;
        await component.startTest();

        expect(store$.dispatch).toHaveBeenCalledWith(StartTest(component.slotDetail.slotId, component.category));
      });
      it('should dispatch a start test action with the slot - cat c', async () => {
        vi.spyOn(component, 'hasSlotChanged').mockResolvedValue(false);

        component.slotDetail = testSlotDetail;
        component.category = TestCategory.C;
        await component.startTest();

        expect(store$.dispatch).toHaveBeenCalledWith(StartTest(component.slotDetail.slotId, component.category));
      });
    });

    describe('displayCategoryPreviewModeModal', () => {
      it('should create and present the modal', async () => {
        vi.spyOn(component.modalController, 'create').mockReturnValue(
          Promise.resolve({
            present: async () => {},
            onWillDismiss: () => ({ data: ModalEvent.CANCEL }) as OverlayEventDetail,
            onDidDismiss: () => ({ data: ModalEvent.CANCEL }) as OverlayEventDetail,
          } as HTMLIonModalElement)
        );

        await component.displayCategoryPreviewModeModal();

        expect(component.modalController.create).toHaveBeenCalled();
      });

      it('should call onModalDismiss with the modal data', async () => {
        const modalData = { data: ModalEvent.START };
        const modal = {
          present: vi.fn().mockReturnValue(Promise.resolve()),
          onDidDismiss: vi.fn().mockReturnValue(Promise.resolve(modalData)),
        };
        vi.spyOn(component.modalController, 'create').mockReturnValue(Promise.resolve(modal as any));
        vi.spyOn(component, 'onModalDismiss').mockReturnValue(undefined);
        await component.displayCategoryPreviewModeModal();
        expect(component.onModalDismiss).toHaveBeenCalledWith(modalData.data);
      });
    });

    describe('clickStartOrResumeTest', () => {
      it(
        'should display force check modal if special requirements ' +
          'or fit marker and hasSeenCandidateDetails is false',
        async () => {
          component.slotDetail = testSlotDetail;
          component.isPracticeMode = false;
          component.specialRequirements = true;
          component.hasSeenCandidateDetails = false;
          vi.spyOn(component, 'displayForceCheckModal').mockReturnValue(undefined);
          await component.clickStartOrResumeTest();
          expect(component.displayForceCheckModal).toHaveBeenCalled();
        }
      );

      it('should display rekey modal if rekey conditions are met and not in practice mode', async () => {
        component.slotDetail = testSlotDetail;
        component.isPracticeMode = false;
        vi.spyOn(component, 'shouldDisplayRekeyModal').mockReturnValue(true);
        vi.spyOn(component, 'displayRekeyModal').mockReturnValue(undefined);
        await component.clickStartOrResumeTest();
        expect(component.displayRekeyModal).toHaveBeenCalled();
      });

      it(
        'should display category preview mode modal if in ' + 'E2E practice mode and category not whitelisted',
        async () => {
          component.slotDetail = testSlotDetail;
          component.isPracticeMode = false;
          vi.spyOn(component, 'isE2EPracticeMode').mockReturnValue(true);
          vi.spyOn(component.categoryWhitelistProvider, 'isWhiteListed').mockReturnValue(false);
          vi.spyOn(component, 'displayCategoryPreviewModeModal').mockReturnValue(undefined);
          await component.clickStartOrResumeTest();
          expect(component.displayCategoryPreviewModeModal).toHaveBeenCalled();
        }
      );

      it('should display check start modal if check start conditions are met and not in practice mode', async () => {
        component.slotDetail = testSlotDetail;
        component.isPracticeMode = false;
        vi.spyOn(component, 'shouldDisplayCheckStartModal').mockReturnValue(true);
        vi.spyOn(component, 'displayCheckStartModal').mockReturnValue(undefined);
        await component.clickStartOrResumeTest();
        expect(component.displayCheckStartModal).toHaveBeenCalled();
      });

      it('should start or resume test if no other conditions are met', async () => {
        component.slotDetail = testSlotDetail;
        component.isPracticeMode = false;
        vi.spyOn(component, 'startOrResumeTestDependingOnStatus').mockReturnValue(undefined);
        await component.clickStartOrResumeTest();
        expect(component.startOrResumeTestDependingOnStatus).toHaveBeenCalled();
      });

      it('should start or resume test if in practice mode', async () => {
        component.slotDetail = testSlotDetail;
        component.isPracticeMode = true;
        vi.spyOn(component, 'startOrResumeTestDependingOnStatus').mockReturnValue(undefined);
        await component.clickStartOrResumeTest();
        expect(component.startOrResumeTestDependingOnStatus).toHaveBeenCalled();
      });
    });

    describe('writeUpTest', () => {
      beforeEach(() => {
        component.slotDetail = testSlotDetail;
        component.hasNavigatedFromUnsubmitted = false;
      });
      it('should dispatch the ContinueUnuploadedTest when hasNavigatedFromUnsubmitted is set to true', async () => {
        component.hasNavigatedFromUnsubmitted = true;
        await component.writeUpTest();
        expect(store$.dispatch).toHaveBeenCalledWith(ContinueUnuploadedTest(TestStatus.WriteUp));
      });
      categoryPages.forEach((cat) => {
        it(`should dispatch an ActivateTest action and navigate to the Office Cat ${cat.category} page`, async () => {
          component.category = cat.category;
          await component.writeUpTest();
          expect(store$.dispatch).toHaveBeenCalledWith(ActivateTest(component.slotDetail.slotId, cat.category));
          expect(routeByCategory.navigateToPage).toHaveBeenCalledWith(
            TestFlowPageNames.OFFICE_PAGE,
            component.category,
            { state: { hasNavigatedFromUnsubmitted: false } }
          );
        });
      });
      it('should use the stored test category when the journal category has changed', async () => {
        component.slotDetail = { ...testSlotDetail, slotId: 1234 };
        component.category = TestCategory.C;
        await component.writeUpTest();
        expect(store$.dispatch).toHaveBeenCalledWith(ActivateTest(1234, TestCategory.B));
        expect(routeByCategory.navigateToPage).toHaveBeenCalledWith(TestFlowPageNames.OFFICE_PAGE, TestCategory.B, {
          state: { hasNavigatedFromUnsubmitted: false },
        });
      });
    });

    describe('rekeyDelegatedTestStart', () => {
      it('should dispatch StartTest with correct parameters', async () => {
        component.slotDetail = testSlotDetail;
        await component.rekeyDelegatedTestStart();
        expect(store$.dispatch).toHaveBeenCalledWith(
          StartTest(component.slotDetail.slotId, component.category, true, true)
        );
      });

      it('should dispatch SetExaminerConducted with correct examinerId', async () => {
        component.slotDetail = testSlotDetail;
        await component.rekeyDelegatedTestStart();
        expect(store$.dispatch).toHaveBeenCalledWith(SetExaminerConducted(component.examinerId));
      });

      it('should dispatch SetExaminerBooked with correct examinerId', async () => {
        component.slotDetail = testSlotDetail;
        await component.rekeyDelegatedTestStart();
        expect(store$.dispatch).toHaveBeenCalledWith(SetExaminerBooked(component.examinerId));
      });

      it('should navigate to the Waiting Room to Car page', async () => {
        component.slotDetail = testSlotDetail;
        await component.rekeyDelegatedTestStart();
        expect(routeByCategory.navigateToPage).toHaveBeenCalledWith(
          TestFlowPageNames.WAITING_ROOM_TO_CAR_PAGE,
          component.category
        );
      });
    });

    describe('onModalDismiss', () => {
      it(
        'should set startTestAsRekey and isRekey to false and call' +
          ' startOrResumeTestDependingOnStatus when event is START',
        async () => {
          vi.spyOn(component, 'startOrResumeTestDependingOnStatus').mockReturnValue(undefined);
          await component.onModalDismiss(ModalEvent.START);
          expect(component.startTestAsRekey).toBe(false);
          expect(component.isRekey).toBe(false);
          expect(component.startOrResumeTestDependingOnStatus).toHaveBeenCalled();
        }
      );

      it(
        'should set startTestAsRekey to true and call ' + 'startOrResumeTestDependingOnStatus when event is REKEY',
        async () => {
          component.slotDetail = testSlotDetail;
          vi.spyOn(component, 'startTest').mockReturnValue(undefined);
          await component.onModalDismiss(ModalEvent.REKEY);
          expect(component.startTestAsRekey).toBe(true);
          expect(component.startTest).toHaveBeenCalled();
        }
      );

      it('should do nothing when event is not START or REKEY', async () => {
        vi.spyOn(component, 'startOrResumeTestDependingOnStatus').mockReturnValue(undefined);
        await component.onModalDismiss('UNKNOWN_EVENT' as ModalEvent);
        expect(component.startOrResumeTestDependingOnStatus).not.toHaveBeenCalled();
      });
    });

    describe('resumeTest', () => {
      beforeEach(() => {
        component.slotDetail = testSlotDetail;
        component.hasNavigatedFromUnsubmitted = false;
      });
      it(
        'should dispatch the ContinueUnuploadedTest when ' + 'hasNavigatedFromUnsubmitted is set to true',
        async () => {
          component.hasNavigatedFromUnsubmitted = true;
          await component.resumeTest();
          expect(store$.dispatch).toHaveBeenCalledWith(ContinueUnuploadedTest('Resume'));
        }
      );
      categoryPages.forEach((cat) => {
        if (cat.category !== TestCategory.SC) {
          it(`Cat ${cat.category} should dispatch an ActivateTest action
        and navigate to the Waiting Room page if the category is not Standards Checks`, async () => {
            vi.spyOn(component, 'hasSlotChanged').mockResolvedValue(false);
            component.testStatus = TestStatus.Started;
            component.category = cat.category;
            await component.resumeTest();
            expect(store$.dispatch).toHaveBeenCalledWith(ActivateTest(component.slotDetail.slotId, cat.category));
            expect(router.navigate).toHaveBeenCalledWith([TestFlowPageNames.WAITING_ROOM_PAGE]);
          });
        } else {
          it(`Cat ${cat.category} should dispatch an ActivateTest action
        and navigate to the Communication page`, async () => {
            vi.spyOn(component, 'hasSlotChanged').mockResolvedValue(false);
            component.testStatus = TestStatus.Started;
            component.category = cat.category;
            await component.resumeTest();
            expect(store$.dispatch).toHaveBeenCalledWith(ActivateTest(component.slotDetail.slotId, cat.category));
            expect(router.navigate).toHaveBeenCalledWith([TestFlowPageNames.COMMUNICATION_PAGE]);
          });
        }
        it(`Cat ${cat.category} should dispatch an ActivateTest action and
         navigate to the Pass Finalisation page`, async () => {
          vi.spyOn(component, 'hasSlotChanged').mockResolvedValue(false);
          component.testStatus = TestStatus.Decided;
          component.activityCode = ActivityCodes.PASS;
          component.category = cat.category;
          await component.resumeTest();
          expect(store$.dispatch).toHaveBeenCalledWith(ActivateTest(component.slotDetail.slotId, cat.category));
          expect(routeByCategory.navigateToPage).toHaveBeenCalledWith(
            TestFlowPageNames.PASS_FINALISATION_PAGE,
            component.category
          );
        });
        it(`Cat ${cat.category} should dispatch an ActivateTest action
        and navigate to the Non Pass Finalisation page`, async () => {
          vi.spyOn(component, 'hasSlotChanged').mockResolvedValue(false);
          component.testStatus = TestStatus.Decided;
          component.activityCode = ActivityCodes.FAIL;
          component.category = cat.category;
          await component.resumeTest();
          expect(store$.dispatch).toHaveBeenCalledWith(ActivateTest(component.slotDetail.slotId, cat.category));
          expect(routeByCategory.navigateToPage).toHaveBeenCalledWith(TestFlowPageNames.NON_PASS_FINALISATION_PAGE);
        });
      });
    });

    describe('showRekeyButton', () => {
      it('should return false for a completed test', () => {
        component.slotDetail = testSlotDetail;
        component.testStatus = TestStatus.Completed;

        component.showRekeyButton();

        expect(component.showRekeyButton()).toEqual(false);
      });
      it('should return true for a booked test on the rekey search page', () => {
        component.slotDetail = testSlotDetail;
        component.testStatus = TestStatus.Booked;
        component.isTestSlotOnRekeySearch = true;

        component.showRekeyButton();

        expect(component.showRekeyButton()).toEqual(true);
      });
      it('should return false for a completed test on the rekey search page', () => {
        component.slotDetail = testSlotDetail;
        component.testStatus = TestStatus.Completed;
        component.isTestSlotOnRekeySearch = true;

        component.showRekeyButton();

        expect(component.showRekeyButton()).toEqual(false);
      });
      it('should return true for a test that was started as a rekey and the date is in the past', () => {
        component.slotDetail = testSlotDetail;
        component.slotDetail.start = new DateTime().subtract(1, Duration.DAY).format('YYYY-MM-DDTHH:mm:ss');
        component.testStatus = TestStatus.Started;
        component.isRekey = true;

        component.showRekeyButton();

        expect(component.showRekeyButton()).toEqual(true);
      });
      it('should return false for test that was started as a rekey and the date is today', () => {
        component.slotDetail = testSlotDetail;
        component.slotDetail.start = new DateTime().format('YYYY-MM-DDTHH:mm:ss');
        component.testStatus = TestStatus.Started;
        component.isRekey = true;

        component.showRekeyButton();

        expect(component.showRekeyButton()).toEqual(false);
      });
      it('should return true for a new test if date is in past', () => {
        component.slotDetail = testSlotDetail;
        component.slotDetail.start = new DateTime().subtract(1, Duration.DAY).format('YYYY-MM-DDTHH:mm:ss');
        component.testStatus = null;

        component.showRekeyButton();

        expect(component.showRekeyButton()).toEqual(true);
      });
      it('should return true for a booked test if date is in past', () => {
        component.slotDetail = testSlotDetail;
        component.slotDetail.start = new DateTime().subtract(1, Duration.DAY).format('YYYY-MM-DDTHH:mm:ss');
        component.testStatus = TestStatus.Booked;

        component.showRekeyButton();

        expect(component.showRekeyButton()).toEqual(true);
      });
      it('should return false for a resumed test if date is in past', () => {
        component.slotDetail = testSlotDetail;
        component.slotDetail.start = new DateTime().subtract(1, Duration.DAY).format('YYYY-MM-DDTHH:mm:ss');
        component.testStatus = TestStatus.Started;

        component.showRekeyButton();

        expect(component.showRekeyButton()).toEqual(false);
      });
      it('should return true for a booked test if date is in the past', () => {
        component.slotDetail = testSlotDetail;
        component.slotDetail.start = new DateTime().subtract(1, Duration.DAY).format('YYYY-MM-DDTHH:mm:ss');
        component.testStatus = TestStatus.Booked;

        component.showRekeyButton();

        expect(component.showRekeyButton()).toEqual(true);
      });
      it('should return false for a booked test if date is today', () => {
        component.slotDetail = testSlotDetail;
        component.slotDetail.start = new DateTime().format('YYYY-MM-DDTHH:mm:ss');
        component.testStatus = TestStatus.Booked;

        component.showRekeyButton();

        expect(component.showRekeyButton()).toEqual(false);
      });
      it('should return false for a resumed test if date is today', () => {
        component.slotDetail = testSlotDetail;
        component.slotDetail.start = new DateTime().format('YYYY-MM-DDTHH:mm:ss');
        component.testStatus = TestStatus.Started;

        component.showRekeyButton();

        expect(component.showRekeyButton()).toEqual(false);
      });
    });

    describe('ionViewDidLeave', () => {
      it('should unsubscribe from the subscription if there is one', () => {
        component.subscription = new Subscription();
        vi.spyOn(component.subscription, 'unsubscribe').mockReturnValue(undefined);
        component.ionViewDidLeave();
        expect(component.subscription.unsubscribe).toHaveBeenCalled();
      });
    });

    describe('isCategoryEqual', () => {
      it('should return true for identical categories', () => {
        expect(component.isCategoryEqual(TestCategory.B, TestCategory.B)).toEqual(true);
        expect(component.isCategoryEqual(TestCategory.EUA1M1, TestCategory.EUA1M1)).toEqual(true);
        expect(component.isCategoryEqual(TestCategory.EUA1M2, TestCategory.EUAM2)).toEqual(true);
        expect(component.isCategoryEqual(TestCategory.EUAMM1, TestCategory.EUA1M1)).toEqual(true);
        expect(component.isCategoryEqual(TestCategory.EUA1M1, TestCategory.EUA2M1)).toEqual(true);
        expect(component.isCategoryEqual(TestCategory.EUA2M1, TestCategory.EUAM1)).toEqual(true);
        expect(component.isCategoryEqual(TestCategory.EUAMM1, TestCategory.EUAM1)).toEqual(true);
      });

      it('should return false for different categories', () => {
        expect(component.isCategoryEqual(TestCategory.C, TestCategory.B)).toEqual(false);
        expect(component.isCategoryEqual(TestCategory.EUA1M1, TestCategory.EUAM2)).toEqual(false);
      });

      it('should return false when category1 is undefined', () => {
        expect(component.isCategoryEqual(undefined, TestCategory.B)).toEqual(false);
      });

      it('should return false when category2 is undefined', () => {
        expect(component.isCategoryEqual(TestCategory.B, undefined)).toEqual(false);
      });

      it('should return false when both categories are undefined', () => {
        expect(component.isCategoryEqual(undefined, undefined)).toEqual(false);
      });

      it('should return false when category1 is null', () => {
        expect(component.isCategoryEqual(null, TestCategory.B)).toEqual(false);
      });

      it('should return false when category2 is null', () => {
        expect(component.isCategoryEqual(TestCategory.B, null)).toEqual(false);
      });
    });
  });

  describe('DOM', () => {
    describe('show start test button', () => {
      it('should show the start test button when the test status is Booked', () => {
        vi.spyOn(component, 'showRekeyButton').mockReturnValue(false);

        component.slotDetail = testSlotDetail;
        component.testStatus = TestStatus.Booked;
        component.isDelegatedTest = false;
        fixture.detectChanges();
        const startButton = fixture.debugElement.queryAll(By.css('.mes-primary-button'));
        expect(startButton.length).toBe(1);
      });

      it('should not show the start test button when the test has a status other than booked', () => {
        component.slotDetail = testSlotDetail;
        component.testStatus = TestStatus.Started;
        fixture.detectChanges();
        const startButton = fixture.debugElement.queryAll(By.css('.mes-primary-button'));
        expect(startButton.length).toBe(0);
      });
    });

    describe('start a test', () => {
      it('should call the startTest method when `Start test` is clicked', () => {
        vi.spyOn(component, 'showRekeyButton').mockReturnValue(false);

        component.slotDetail = testSlotDetail;
        component.testStatus = TestStatus.Booked;
        component.isDelegatedTest = false;
        fixture.detectChanges();
        vi.spyOn(component, 'startTest').mockReturnValue(undefined);

        const startButton = fixture.debugElement.query(By.css('.mes-primary-button'));
        startButton?.triggerEventHandler('click', null);

        expect(component.startTest).toHaveBeenCalled();
      });
    });

    describe('earlyStart', () => {
      it('should create and present the early start modal', () => {
        component.slotDetail = testSlotDetail;
        component.slotDetail.start = new DateTime().add(8, Duration.MINUTE).format('YYYY-MM-DDTHH:mm:ss');
        component.testStatus = TestStatus.Booked;
        vi.spyOn(component, 'displayCheckStartModal').mockReturnValue(undefined);
        fixture.detectChanges();
        const startButton = fixture.debugElement.query(By.css('.mes-primary-button'));
        startButton.triggerEventHandler('click', null);
        expect(component.displayCheckStartModal).toHaveBeenCalled();
      });
      it('should not create and present the early start modal', () => {
        component.slotDetail = testSlotDetail;
        component.slotDetail.start = new DateTime().add(2, Duration.MINUTE).format('YYYY-MM-DDTHH:mm:ss');
        component.testStatus = TestStatus.Booked;
        vi.spyOn(component, 'displayCheckStartModal').mockReturnValue(undefined);
        fixture.detectChanges();
        const startButton = fixture.debugElement.query(By.css('.mes-primary-button'));
        startButton.triggerEventHandler('click', null);
        expect(component.displayCheckStartModal).not.toHaveBeenCalled();
      });
    });

    describe('rekey a test', () => {
      beforeEach(() => {
        component.slotDetail = testSlotDetail;
        component.hasNavigatedFromUnsubmitted = false;
      });
      it('should dispatch the ContinueUnuploadedTest when hasNavigatedFromUnsubmitted is set to true', async () => {
        component.hasNavigatedFromUnsubmitted = true;
        await component.rekeyTest();
        expect(store$.dispatch).toHaveBeenCalledWith(ContinueUnuploadedTest('Rekey'));
      });
      it('should call the rekeyTest method when `Rekey` is clicked', () => {
        component.slotDetail = testSlotDetail;
        component.category = TestCategory.B;
        component.testStatus = TestStatus.Booked;
        component.slotDetail.start = new DateTime().subtract(1, Duration.DAY).format('YYYY-MM-DDTHH:mm:ss');
        fixture.detectChanges();
        vi.spyOn(component, 'rekeyTest').mockReturnValue(undefined);
        const rekeyButton = fixture.debugElement.query(By.css('.mes-rekey-button'));
        rekeyButton.triggerEventHandler('click', null);
        expect(component.rekeyTest).toHaveBeenCalled();
      });
      categoryPages.forEach((cat) => {
        it(`should navigate to cat ${cat.category} waiting room page when "Rekey" is clicked`, () => {
          component.slotDetail = testSlotDetail;
          component.category = cat.category;
          component.rekeyTest();
          expect(router.navigate).toHaveBeenCalledWith([TestFlowPageNames.WAITING_ROOM_PAGE]);
        });
      });
    });

    describe('rekeyDelegatedTest', () => {
      it('should call the rekeyDelegatedTest method when `Rekey` is clicked', () => {
        component.slotDetail = testSlotDetail;
        component.slotDetail.start = new DateTime().subtract(1, Duration.DAY).format('YYYY-MM-DDTHH:mm:ss');
        component.category = TestCategory.BE;
        component.isDelegatedTest = true;
        vi.spyOn(component, 'showDelegatedExaminerRekeyButton').mockReturnValue(true);
        vi.spyOn(component, 'rekeyDelegatedTest').mockReturnValue(undefined);
        fixture.detectChanges();
        const rekeyDelegatedButton = fixture.debugElement.query(By.css('.mes-rekey-button'));
        rekeyDelegatedButton.triggerEventHandler('click', null);
        expect(component.rekeyDelegatedTest).toHaveBeenCalled();
      });
    });

    describe('debrief a test', () => {
      it('should call the resumeTest method when `Resume` is clicked', () => {
        vi.spyOn(component, 'showResumeButton').mockReturnValue(true);
        component.slotDetail = testSlotDetail;
        component.testStatus = TestStatus.Started;
        fixture.detectChanges();
        vi.spyOn(component, 'resumeTest').mockReturnValue(undefined);
        const debriefButton = fixture.debugElement.query(By.css('.mes-secondary-button'));
        debriefButton.triggerEventHandler('click', null);

        expect(component.resumeTest).toHaveBeenCalled();
      });
    });

    describe('write up a test', () => {
      it('should call the writeUpTest method when `Write-up` is clicked', () => {
        component.testStatus = TestStatus.Autosaved;
        component.slotDetail = testSlotDetail;
        fixture.detectChanges();
        vi.spyOn(component, 'writeUpTest').mockReturnValue(undefined);

        const writeUpButton = fixture.debugElement.query(By.css('.mes-secondary-button'));
        writeUpButton.triggerEventHandler('click', null);

        expect(component.writeUpTest).toHaveBeenCalled();
      });
    });

    describe('resume a test', () => {
      it('should call the resumeTest method when `Resume` is clicked', () => {
        vi.spyOn(component, 'showResumeButton').mockReturnValue(true);
        component.slotDetail = testSlotDetail;
        component.applicationId = '1';
        component.testStatus = TestStatus.Started;
        fixture.detectChanges();
        vi.spyOn(component, 'resumeTest').mockReturnValue(undefined);

        const resumeButton = fixture.debugElement.query(By.css('#resume-button-1'));
        resumeButton.triggerEventHandler('click', null);

        expect(component.resumeTest).toHaveBeenCalled();
      });
    });

    describe('rekey button', () => {
      it('should show rekey button', () => {
        vi.spyOn(component, 'showRekeyButton').mockReturnValue(true);
        fixture.detectChanges();

        const rekeyButton = fixture.debugElement.query(By.css('.mes-rekey-button'));

        expect(rekeyButton).not.toBeNull();
      });
      it('should hide rekey button', () => {
        vi.spyOn(component, 'showRekeyButton').mockReturnValue(false);
        fixture.detectChanges();

        const rekeyButton = fixture.debugElement.query(By.css('.mes-rekey-button'));

        expect(rekeyButton).toBeNull();
      });
    });

    describe('rekey modal', () => {
      describe('showOutcome (DOM)', () => {
        it('should display the activity code if one is available', () => {
          component.slotDetail = testSlotDetail;
          component.testStatus = TestStatus.Submitted;
          fixture.detectChanges();
          const outcomeCode = fixture.debugElement.query(By.css('.outcome'));
          expect(outcomeCode).not.toBeNull();
        });
        it('should hide the activity code if none available', () => {
          component.slotDetail = testSlotDetail;
          component.slotDetail.slotId = null;
          fixture.detectChanges();
          const outcomeCode = fixture.debugElement.query(By.css('.outcome'));
          expect(outcomeCode).toBeNull();
        });
      });

      describe('show force detail check modal', () => {
        it('should display the force detail check modal', () => {
          vi.spyOn(component, 'showRekeyButton').mockReturnValue(false);

          component.specialRequirements = true;
          component.slotDetail = testSlotDetail;
          component.testStatus = TestStatus.Booked;
          component.hasSeenCandidateDetails = false;
          vi.spyOn(component, 'displayForceCheckModal').mockReturnValue(undefined);
          fixture.detectChanges();

          const startButton = fixture.debugElement.query(By.css('.mes-primary-button'));
          startButton?.triggerEventHandler('click', null);

          expect(component.displayForceCheckModal).toHaveBeenCalled();
        });
      });

      describe('candidate details seen, force detail check modal should not be seen', () => {
        it('should not display the force detail check modal', () => {
          vi.spyOn(component, 'showRekeyButton').mockReturnValue(false);

          component.specialRequirements = true;
          component.slotDetail = testSlotDetail;
          component.testStatus = TestStatus.Booked;
          component.slotDetail.slotId = 123456;
          component.hasSeenCandidateDetails = true;
          vi.spyOn(component, 'displayForceCheckModal').mockReturnValue(undefined);
          fixture.detectChanges();

          const startButton = fixture.debugElement.query(By.css('.mes-primary-button'));
          startButton?.triggerEventHandler('click', null);

          expect(component.displayForceCheckModal).toHaveBeenCalledTimes(0);
        });
      });
    });
  });

  describe('startOrResumeTestDependingOnStatus', () => {
    beforeEach(() => {
      component.slotDetail = testSlotDetail;
      component.hasNavigatedFromUnsubmitted = false;
    });
    it('should dispatch RemoveTestBySlotId and call startTest when testExistsAsRekey is true', async () => {
      component.testStatus = TestStatus.Booked;
      component.testExistsAsRekey = true;
      vi.spyOn(component.store$, 'dispatch').mockReturnValue(undefined);
      vi.spyOn(component, 'startTest').mockReturnValue(Promise.resolve());

      await component.startOrResumeTestDependingOnStatus();

      expect(component.store$.dispatch).toHaveBeenCalledWith(RemoveTestBySlotId(component.slotDetail.slotId));
      expect(component.startTest).toHaveBeenCalled();
    });

    it('should only call startTest when testStatus is Booked and testExistsAsRekey is false', async () => {
      component.testStatus = TestStatus.Booked;
      component.testExistsAsRekey = false;
      vi.spyOn(component.store$, 'dispatch').mockReturnValue(undefined);
      vi.spyOn(component, 'startTest').mockReturnValue(Promise.resolve());

      await component.startOrResumeTestDependingOnStatus();

      expect(component.store$.dispatch).not.toHaveBeenCalledWith(RemoveTestBySlotId(component.slotDetail.slotId));
      expect(component.startTest).toHaveBeenCalled();
    });

    it('should call resumeTest when testStatus is not Booked and testExistsAsRekey is false', async () => {
      component.testStatus = TestStatus.Started;
      component.testExistsAsRekey = false;
      vi.spyOn(component, 'resumeTest').mockReturnValue(Promise.resolve());

      await component.startOrResumeTestDependingOnStatus();

      expect(component.resumeTest).toHaveBeenCalled();
    });

    it('should dispatch RemoveTestBySlotId and call startTest when testExistsAsRekey is true and testStatus is not Booked', async () => {
      component.testStatus = TestStatus.Started;
      component.testExistsAsRekey = true;
      vi.spyOn(component.store$, 'dispatch').mockReturnValue(undefined);
      vi.spyOn(component, 'startTest').mockReturnValue(Promise.resolve());

      await component.startOrResumeTestDependingOnStatus();

      expect(component.store$.dispatch).toHaveBeenCalledWith(RemoveTestBySlotId(component.slotDetail.slotId));
      expect(component.startTest).toHaveBeenCalled();
    });
  });

  describe('ionViewDidLeave', () => {
    it('should unsubscribe from the subscription if there is one', () => {
      component.subscription = new Subscription();
      vi.spyOn(component.subscription, 'unsubscribe').mockReturnValue(undefined);
      component.ionViewDidLeave();
      expect(component.subscription.unsubscribe).toHaveBeenCalled();
    });
  });
});

describe('resuming a saved Category B test', () => {
  it('keeps test data when the resume button activates an unchanged slot', async () => {
    TestBed.configureTestingModule({
      imports: [StoreModule.forRoot({ tests: testsReducer }), TestOutcomeComponent],
      providers: [
        { provide: Router, useClass: RouterMock },
        { provide: RouteByCategoryProvider, useClass: RouteByCategoryProviderMock },
        { provide: ModalController, useClass: ModalControllerMock },
        { provide: AccessibilityService, useClass: AccessibilityServiceMock },
        CategoryWhitelistProvider,
      ],
    });

    vi.spyOn(console, 'log').mockImplementation(() => {});
    const store = TestBed.inject(Store);
    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const component = TestBed.createComponent(TestOutcomeComponent).componentInstance;
    const centre = { centreId: 1, costCode: 'TEST' };
    const slot: TestSlot = {
      slotDetail: { slotId: 123, start: '2026-01-01T10:00:00Z', duration: 57 },
      booking: { candidate: candidateMock, application: { testCategory: TestCategory.B } },
      testCentre: centre,
    };

    store.dispatch(StartTest(123, TestCategory.B));
    store.dispatch(PopulateCandidateDetails(slot.booking.candidate));
    store.dispatch(PopulateTestCentre(centre));
    store.dispatch(PopulateTestSlotAttributes(extractTestSlotAttributes(slot)));
    store.dispatch(SetActivityCode('1'));
    const persisted = await firstValueFrom(store.pipe(select(getTests)));
    store.dispatch(LoadPersistedTestsSuccess(JSON.parse(JSON.stringify(persisted))));
    const dispatch = vi.spyOn(store, 'dispatch');
    component.slot = slot;
    component.slotDetail = slot.slotDetail;
    component.category = TestCategory.B;
    component.testStatus = TestStatus.Started;

    await component.resumeTest();

    const state = await firstValueFrom(store.pipe(select(getTests)));
    expect(dispatch).toHaveBeenCalledWith(ActivateTest(123, TestCategory.B));
    expect(dispatch).not.toHaveBeenCalledWith(RemoveTestBySlotId(123));
    expect(state.currentTest.slotId).toBe('123');
    expect(state.startedTests['123'].journalData.candidate.candidateName).toEqual(candidateMock.candidateName);
    expect(state.startedTests['123'].activityCode).toBe('1');
    expect(TestBed.inject(Router).navigate).toHaveBeenCalledWith([TestFlowPageNames.WAITING_ROOM_PAGE]);
  });
});
